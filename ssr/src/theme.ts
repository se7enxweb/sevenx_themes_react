/**
 * The stylesheets of the media design, as the PHP media design links them (the ezjscore packer's bundle). P0 reads
 * them from media's own page head (the same siteaccess rendered by PHP, `X-Exp-SSR: off`) and reads them again after
 * five minutes (the old ones serve while it does), so react_media links exactly the files media links, unchanged. P1
 * replaces this with an API operation.
 */

import { stripOrigin } from './lib.js';

export interface ThemeAssets {
  stylesheets: string[];
  headScripts: string[];
}

let cached: { at: number; assets: ThemeAssets } | null = null;
let inflight: Promise<ThemeAssets> | null = null;
const TTL_MS = 5 * 60 * 1000;
/** How long one fetch of media's head may take by default (EXP_SSR_HEAD_TIMEOUT_MS): a visitor's page waits for it, so it is short. */
export const HEAD_TIMEOUT_MS = 3000;

/** media's head could not be read and no earlier copy is kept: the page goes to PHP at once. */
export class ThemeUnavailable extends Error {}

/** The stylesheet links and the first head script (the color mode guard that runs before paint) of a media page. */
export function extractThemeAssets(html: string, origin: string): ThemeAssets {
  const head = html.slice(0, Math.max(0, html.indexOf('<body')) || html.length);
  const stylesheets: string[] = [];
  for (const m of head.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/\brel=["']?stylesheet/i.test(tag)) continue;
    const href = /\bhref=["']?([^"' >]+)/i.exec(tag)?.[1];
    if (href && !/media=["']?print/i.test(tag)) stylesheets.push(stripOrigin(href, origin));
  }
  const headScripts: string[] = [];
  const first = /<script\b[^>]*\bsrc=["']?([^"' >]+)[^>]*><\/script>/i.exec(head);
  if (first?.[1]) headScripts.push(stripOrigin(first[1], origin));
  return { stylesheets, headScripts };
}

export async function themeAssets(siteUrl: string, prefix: string, siteaccessHost: string | null, fetchImpl: typeof fetch = fetch, sign?: (url: string, method: string) => string | null, timeoutMs: number = HEAD_TIMEOUT_MS): Promise<ThemeAssets> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.assets;
  // one fetch at a time: every page that needs the head while it is read waits for the same answer
  if (!inflight) {
    inflight = fetchThemeAssets(siteUrl, prefix, siteaccessHost, fetchImpl, sign, timeoutMs)
      .then((assets) => { cached = { at: Date.now(), assets }; return assets; })
      .finally(() => { inflight = null; });
    inflight.catch(() => undefined);
  }
  // an older head is used at once while the new one is read (it is media's PHP page: 1-3 s, which no page waits for
  // once a head is known); a failed read keeps the old one and is tried again by the next page
  if (cached) return cached.assets;
  try {
    return await inflight;
  } catch (e) {
    // the last good head is still media's head: keep using it until a fetch succeeds again
    if (cached) return cached.assets;
    throw new ThemeUnavailable(e instanceof Error ? e.message : String(e));
  }
}

async function fetchThemeAssets(siteUrl: string, prefix: string, siteaccessHost: string | null, fetchImpl: typeof fetch, sign: ((url: string, method: string) => string | null) | undefined, timeoutMs: number): Promise<ThemeAssets> {
  const headers: Record<string, string> = { 'X-Exp-SSR': 'off', 'User-Agent': 'exp-react-ssr' };
  if (siteaccessHost) headers['Host'] = siteaccessHost;
  // the service's own request: signed (server.ts hands in the signer; this module also runs in the browser bundle,
  // so it imports nothing of Node), so the request shield's checks for visitors leave it alone
  const sig = sign ? sign(`${siteUrl}${prefix}/`, 'GET') : null;
  if (sig) headers['X-Exp-Self'] = sig;
  const res = await fetchImpl(`${siteUrl}${prefix}/`, { headers, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`media page head answered ${res.status}`);
  const assets = extractThemeAssets(await res.text(), siteUrl);
  if (assets.stylesheets.length === 0) throw new Error('media page head has no stylesheet');
  return assets;
}

/** For tests: forget the kept head. */
export function resetThemeCache(): void {
  cached = null;
  inflight = null;
}

/** For tests: make the kept head older by `ms`. */
export function ageThemeCache(ms: number): void {
  if (cached) cached = { at: cached.at - ms, assets: cached.assets };
}
