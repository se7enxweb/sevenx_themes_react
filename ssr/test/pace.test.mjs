// The pace of the warm-up (dist/pace.js), with a clock of its own and a stand-in API that answers 120 requests a minute.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WarmPace, warmRequests } from '../dist/pace.js';

/** A clock that jumps to the next sleeper once everything else has run. */
function clock() {
  let t = 1_000_000;
  const sleepers = [];
  const sleep = (ms) => new Promise((wake) => sleepers.push({ at: t + ms, wake }));
  const run = async (until) => {
    let done = false;
    until.then(() => (done = true), () => (done = true));
    for (;;) {
      for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
      if (done) return until;
      sleepers.sort((a, b) => a.at - b.at);
      const next = sleepers.shift();
      if (!next) throw new Error('nothing left to wait for');
      t = Math.max(t, next.at);
      next.wake();
    }
  };
  return { now: () => t, sleep, run };
}

/** The API's limit: a window of a minute that starts with the first request. */
function limitedApi(now, limit = 120) {
  const api = { asked: 0, refused: 0, times: [], start: -Infinity, n: 0 };
  api.fetch = async () => {
    if (now() - api.start >= 60_000) { api.start = now(); api.n = 0; }
    api.asked++;
    api.times.push(now());
    if (++api.n > limit) { api.refused++; return new Response('{}', { status: 429, headers: { 'Retry-After': String(Math.ceil((api.start + 60_000 - now()) / 1000)) } }); }
    return new Response('{}');
  };
  return api;
}
const mostInAMinute = (times) => Math.max(...times.map((t, i) => times.slice(i).filter((u) => u - t < 60_000).length));

async function warm(pace, ask, pages, each) {
  const queue = Array.from({ length: pages }, (_, i) => `p${i}`);
  const worker = async () => { for (let a = queue.shift(); a !== undefined; a = queue.shift()) await pace.draw(a, async () => { for (let i = 0; i < each; i++) { const r = await ask('', {}); if (r.status === 429) throw new Error('refused'); } }); };
  await Promise.all([worker(), worker()]);
}

test('a warm-up over many pages stays under the limit and draws every page', async () => {
  const c = clock();
  const api = limitedApi(c.now);
  const pace = new WarmPace(60, c.now, c.sleep);
  await c.run(warm(pace, pace.counted(api.fetch), 130, 5));
  assert.equal(api.refused, 0);
  assert.equal(api.asked, 650);
  assert.ok(mostInAMinute(api.times) <= 60, String(mostInAMinute(api.times)));
});

test('pages that ask for more than expected still stay under the limit', async () => {
  const c = clock();
  const api = limitedApi(c.now);
  const pace = new WarmPace(60, c.now, c.sleep);
  await c.run(warm(pace, pace.counted(api.fetch), 20, 30));
  assert.equal(api.refused, 0);
  assert.equal(api.asked, 600);
});

test('a visitor\'s requests never wait, and the warm-up makes room for them', async () => {
  const c = clock();
  const api = limitedApi(c.now);
  const pace = new WarmPace(60, c.now, c.sleep);
  const ask = pace.counted(api.fetch);
  let visits = 0;
  let over = false;
  const visitors = async () => { while (!over) { const t = c.now(); for (let i = 0; i < 10; i++) assert.equal((await ask('', {})).status, 200); assert.equal(c.now(), t); visits++; await c.sleep(20_000); } };
  await c.run(Promise.all([visitors(), warm(pace, ask, 40, 5).then(() => (over = true))]));
  assert.ok(visits > 5);
  assert.equal(api.refused, 0);
  assert.ok(mostInAMinute(api.times) <= 90, String(mostInAMinute(api.times)));
});

test('after a refusal: nothing until Retry-After is over, then the page once more', async () => {
  const c = clock();
  const pace = new WarmPace(60, c.now, c.sleep);
  const start = c.now();
  const asked = [];
  const answers = [new Response('{}', { status: 429, headers: { 'Retry-After': '42' } }), new Response('{}'), new Response('{}')];
  const ask = pace.counted(async () => { asked.push(c.now() - start); return answers.shift(); });
  const page = (a) => pace.draw(a, async () => { const r = await ask('', {}); if (!r.ok) throw new Error('refused'); return a; });
  assert.equal(await c.run(page('a')), 'a');
  assert.equal(await c.run(page('b')), 'b');
  assert.deepEqual(asked, [0, 42_000, 42_000]);
});

test('a pause is five minutes at most, and ten seconds when the refusal does not say', async () => {
  for (const [after, ms] of [['86400', 300_000], ['300', 300_000], ['0', 0], ['-5', 10_000], ['soon', 10_000], [null, 10_000]]) {
    const c = clock();
    const pace = new WarmPace(60, c.now, c.sleep);
    const start = c.now();
    await pace.counted(async () => new Response('{}', { status: 429, headers: after === null ? {} : { 'Retry-After': after } }))('', {});
    assert.equal(pace.paused, ms > 0, String(after));
    await c.run(pace.draw('a', async () => undefined));
    assert.equal(c.now() - start, ms, String(after));
  }
});

test('a page that fails for another reason, or is refused twice, is not drawn again', async () => {
  const c = clock();
  const pace = new WarmPace(60, c.now, c.sleep);
  let n = 0;
  await assert.rejects(c.run(pace.draw('a', async () => { n++; throw new Error('broken'); })), /broken/);
  assert.equal(n, 1);
  const ask = pace.counted(async () => new Response('{}', { status: 429 }));
  n = 0;
  await assert.rejects(c.run(pace.draw('b', async () => { n++; await ask('', {}); throw new Error('refused'); })), /refused/);
  assert.equal(n, 2);
});

test('EXP_SSR_WARM_REQUESTS: 60 without a key, 600 with one, 0 for no limit, anything else is the default', () => {
  assert.equal(warmRequests(undefined, false), 60);
  assert.equal(warmRequests('', false), 60);
  assert.equal(warmRequests(undefined, true), 600);
  assert.equal(warmRequests('90', true), 90);
  assert.equal(warmRequests('0', false), 0);
  assert.equal(warmRequests('many', false), 60);
  assert.equal(warmRequests('-5', false), 60);
});
