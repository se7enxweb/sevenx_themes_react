/**
 * The pace of the warm-up. The API answers a set number of questions per minute and address (RateLimitAnonymous of
 * graphql.ini, 120 as shipped) and refuses the rest (429), so pages drawn ahead of visitors must leave room for the
 * pages visitors ask for. Every request to the API is counted here; only a page of the warm-up waits for its turn. A
 * visitor's page never waits, and its requests are counted too, so the warm-up slows down when visitors are there.
 */
import { AsyncLocalStorage } from 'node:async_hooks';

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

/** The API's limit without a key is 120: half of it is left to visitors. With a read key the limit is 3000. */
export const WARM_REQUESTS = 60;
export const WARM_REQUESTS_WITH_KEY = 600;
const WINDOW_MS = 60_000;
/** The requests of a page that was not drawn yet. */
const PAGE_GUESS = 10;
/** The pause after a refusal that does not say when to ask again. */
const REFUSED_MS = 10_000;
/** The longest pause, whatever Retry-After says: a wrong value must not stop the warm-up for hours. */
const MAX_PAUSE_MS = 300_000;

interface Running {
  expected: number;
  asked: number;
}

/** EXP_SSR_WARM_REQUESTS: the requests per minute up to which the warm-up draws pages; 0: no limit. */
export function warmRequests(value: string | undefined, hasKey: boolean): number {
  const n = Number((value ?? '').trim() === '' ? Number.NaN : value);
  if (Number.isFinite(n) && n >= 0) return Math.floor(n);
  return hasKey ? WARM_REQUESTS_WITH_KEY : WARM_REQUESTS;
}

export class WarmPace {
  /** When each request of the last minute was sent. */
  private sent: number[] = [];
  private pausedUntil = 0;
  private readonly running = new Set<Running>();
  private readonly costs = new Map<string, number>();
  private readonly page = new AsyncLocalStorage<Running>();

  constructor(
    readonly perMinute: number,
    private readonly now: () => number = Date.now,
    private readonly sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => void setTimeout(r, ms).unref()),
  ) {}

  /** A fetch that counts its requests and hears a refusal. */
  counted(inner: FetchLike): FetchLike {
    return async (input, init) => {
      this.sent.push(this.now());
      const page = this.page.getStore();
      if (page) page.asked++;
      const response = await inner(input, init);
      if (response.status === 429) {
        const after = Number(response.headers.get('Retry-After') ?? Number.NaN);
        this.pausedUntil = Math.max(this.pausedUntil, this.now() + (after >= 0 ? Math.min(after * 1000, MAX_PAUSE_MS) : REFUSED_MS));
      }
      return response;
    };
  }

  /** Whether the API refused and its pause is not over. */
  get paused(): boolean {
    return this.now() < this.pausedUntil;
  }

  /** How long a page with so many requests has to wait; 0: now. */
  private waitFor(expected: number): number {
    const now = this.now();
    while (this.sent.length > 0 && now - (this.sent[0] as number) >= WINDOW_MS) this.sent.shift();
    if (now < this.pausedUntil) return this.pausedUntil - now;
    if (this.perMinute === 0) return 0;
    let open = 0;
    for (const r of this.running) open += Math.max(0, r.expected - r.asked);
    // a page with more requests than the whole pace is drawn when nothing else was asked
    const over = this.sent.length + open + Math.min(expected, this.perMinute) - this.perMinute;
    if (over <= 0) return 0;
    const leaves = this.sent[Math.min(over, this.sent.length) - 1];
    return leaves === undefined ? 250 : Math.max(50, leaves + WINDOW_MS - now);
  }

  /**
   * Draws a page of the warm-up when it has room. A page that failed while the API refused is drawn once more, after
   * the pause the API asked for.
   */
  async draw<T>(alias: string, work: () => Promise<T>): Promise<T> {
    for (let again = false; ; again = true) {
      const expected = this.costs.get(alias) ?? PAGE_GUESS;
      for (let ms = this.waitFor(expected); ms > 0; ms = this.waitFor(expected)) await this.sleep(ms);
      const mine: Running = { expected, asked: 0 };
      this.running.add(mine);
      try {
        return await this.page.run(mine, work);
      } catch (e) {
        if (again || !this.paused) throw e;
      } finally {
        this.running.delete(mine);
        // answers from the cache cost nothing this time, but may be gone the next: the most a page asked so far
        if (this.costs.size > 5000) this.costs.clear();
        if (mine.asked > 0) this.costs.set(alias, Math.max(mine.asked, this.costs.get(alias) ?? 0));
      }
    }
  }
}
