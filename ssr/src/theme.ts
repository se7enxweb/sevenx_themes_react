/**
 * The stylesheets of the media design, as the PHP media design links them (the ezjscore packer's bundle). P0 reads
 * them from media's own page head (the same siteaccess rendered by PHP, `X-Exp-SSR: off`) and keeps them five
 * minutes, so react_media links exactly the files media links, unchanged. P1 replaces this with an API operation.
 */

import { stripOrigin } from './lib.js';

export interface ThemeAssets {
  stylesheets: string[];
  headScripts: string[];
}

let cached: { at: number; assets: ThemeAssets } | null = null;
const TTL_MS = 5 * 60 * 1000;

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

export async function themeAssets(siteUrl: string, prefix: string, siteaccessHost: string | null, fetchImpl: typeof fetch = fetch, sign?: (url: string, method: string) => string | null): Promise<ThemeAssets> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.assets;
  const headers: Record<string, string> = { 'X-Exp-SSR': 'off', 'User-Agent': 'exp-react-ssr' };
  if (siteaccessHost) headers['Host'] = siteaccessHost;
  // the service's own request: signed (server.ts hands in the signer; this module also runs in the browser bundle,
  // so it imports nothing of Node), so the request shield's checks for visitors leave it alone
  const sig = sign ? sign(`${siteUrl}${prefix}/`, 'GET') : null;
  if (sig) headers['X-Exp-Self'] = sig;
  const res = await fetchImpl(`${siteUrl}${prefix}/`, { headers, signal: AbortSignal.timeout(8000) });
  const assets = extractThemeAssets(await res.text(), siteUrl);
  if (assets.stylesheets.length === 0) throw new Error('media page head has no stylesheet');
  cached = { at: Date.now(), assets };
  return assets;
}
