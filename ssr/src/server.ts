/**
 * The SSR service of react_media: renders the pages it has components for, and declines every other page
 * (`X-Exp-SSR: pass`), so the front serves it with the PHP media design. Listens on 127.0.0.1 only.
 *
 * Environment: EXP_SSR_LISTEN (127.0.0.1:7390), EXP_SSR_SITE_URL (origin of the site), EXP_SSR_API_URL (default the
 * site), EXP_SSR_SITEACCESS (react), EXP_SSR_PATH_PREFIX (/react), EXP_SSR_LOG (file; default stdout).
 */

import { createReadStream, createWriteStream, existsSync, readFileSync, type WriteStream } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { loadPage, makeClient, NotMine } from './data.js';
import { Document } from './Document.js';
import { parseRequestPath, readConfig } from './lib.js';
import { themeAssets } from './theme.js';
import type { DocumentData } from './types.js';

const VERSION = '0.0.1.0';
const here = dirname(fileURLToPath(import.meta.url));
const config = readConfig(process.env);
const client = makeClient(config);
const log: WriteStream | NodeJS.WriteStream = config.logFile ? createWriteStream(config.logFile, { flags: 'a' }) : process.stdout;
const stats = { started: new Date().toISOString(), rendered: 0, passed: 0, errors: 0 };

function line(fields: Record<string, unknown>): void {
  log.write(`${JSON.stringify({ time: new Date().toISOString(), ...fields })}\n`);
}

/** The browser bundle's entry, from Vite's manifest. */
function clientEntry(): string | null {
  const file = join(here, 'client', '.vite', 'manifest.json');
  if (!existsSync(file)) return null;
  const manifest = JSON.parse(readFileSync(file, 'utf8')) as Record<string, { file: string; isEntry?: boolean }>;
  const entry = Object.values(manifest).find((e) => e.isEntry);
  return entry ? entry.file : null;
}
const CLIENT = clientEntry();
const ASSET_ROOT = join(here, 'client');
const ASSET_PREFIX = `${config.prefix}/_ssr/`;

/** These pages are the PHP design's: forms, modules, anything with a query string or a session. */
function declineReason(req: IncomingMessage, url: URL): string | null {
  if (req.method !== 'GET' && req.method !== 'HEAD') return 'method';
  if ((req.headers['x-exp-ssr'] ?? '') === 'off') return 'off';
  if (url.search !== '') return 'query';
  return null;
}

function pass(res: ServerResponse, rid: string, reason: string, path: string): void {
  stats.passed++;
  res.writeHead(501, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Exp-SSR': 'pass', 'X-Accel-Redirect': '@exp_ssr_php', 'X-Exp-SSR-Reason': reason, 'X-Request-Id': rid, 'Cache-Control': 'no-store' });
  res.end(`pass: ${reason}\n`);
  line({ rid, path, status: 501, pass: reason });
}

const TYPES: Record<string, string> = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.map': 'application/json' };

function serveAsset(res: ServerResponse, pathname: string): void {
  const rel = normalize(pathname.slice(ASSET_PREFIX.length)).replace(/^(\.\.[/\\])+/, '');
  const file = join(ASSET_ROOT, rel);
  if (!file.startsWith(`${ASSET_ROOT}/`) || !rel.startsWith('assets/') || !existsSync(file)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('not found\n');
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'public, max-age=31536000, immutable' });
  createReadStream(file).pipe(res);
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const rid = (typeof req.headers['x-request-id'] === 'string' && req.headers['x-request-id']) || randomBytes(8).toString('hex');
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname === '/_ssr/health' || url.pathname === `${config.prefix}/_ssr/health`) {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ status: 'ok', version: VERSION, siteaccess: config.siteaccess, prefix: config.prefix, client: CLIENT !== null, ...stats }));
    return;
  }
  if (url.pathname.startsWith(ASSET_PREFIX)) {
    serveAsset(res, url.pathname);
    return;
  }
  const reason = declineReason(req, url);
  if (reason) return pass(res, rid, reason, url.pathname);
  const parsed = parseRequestPath(url.pathname, config.prefix);
  if (!parsed) return pass(res, rid, 'outside prefix', url.pathname);
  if (Object.keys(parsed.viewParameters).length > 0) return pass(res, rid, 'view parameters', url.pathname);
  // The front page and the classes of FULL_VIEWS; loadPage declines every other page (NotMine).
  const t0 = performance.now();
  try {
    const [{ page, cacheTags }, theme] = await Promise.all([loadPage(client, config, parsed.alias), themeAssets(config.siteUrl, config.prefix, null)]);
    const doc: DocumentData = {
      title: parsed.alias === '' ? page.node.name : `${page.node.name} - ${page.siteName}`,
      description: 'An Exponential multisite installation',
      // media's canonical address: the page in the main siteaccess, without this siteaccess's prefix
      canonical: `${config.siteUrl}/${parsed.alias}`,
      siteUrl: config.siteUrl,
      stylesheets: theme.stylesheets,
      headScripts: theme.headScripts,
      clientScript: CLIENT ? `${ASSET_PREFIX}${CLIENT}` : null,
    };
    const html = `<!DOCTYPE html>${renderToString(createElement(Document, { doc, page }))}`;
    stats.rendered++;
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Exp-Render': 'react-ssr',
      'X-Request-Id': rid,
      'X-Exponential-Cache-Tags': cacheTags.join(' '),
      // a signed-in visitor's page is never shared by a cache
      'Cache-Control': /(?:^|;\s*)(eZSESSID[^=]*|is_logged_in)=/.test(req.headers.cookie ?? '') ? 'private, no-store' : 'public, max-age=300',
      'Content-Language': page.language,
    });
    res.end(req.method === 'HEAD' ? undefined : html);
    line({ rid, path: url.pathname, status: 200, ms: Math.round(performance.now() - t0), bytes: html.length });
  } catch (e) {
    if (e instanceof NotMine) return pass(res, rid, e.message, url.pathname);
    stats.errors++;
    line({ rid, path: url.pathname, status: 503, error: e instanceof Error ? e.message : String(e) });
    // Any failure: the front serves media's PHP page instead.
    res.writeHead(503, { 'Content-Type': 'text/plain', 'X-Exp-SSR': 'pass', 'X-Accel-Redirect': '@exp_ssr_php', 'X-Exp-SSR-Reason': 'error', 'X-Request-Id': rid, 'Cache-Control': 'no-store' });
    res.end('error\n');
  }
}

const server = createServer((req, res) => {
  handle(req, res).catch((e: unknown) => {
    stats.errors++;
    line({ status: 500, error: String(e) });
    if (!res.headersSent) res.writeHead(503, { 'X-Exp-SSR': 'pass', 'X-Accel-Redirect': '@exp_ssr_php' });
    res.end();
  });
});
server.keepAliveTimeout = 65_000;
server.listen(config.port, config.host, () => {
  line({ event: 'listening', version: VERSION, host: config.host, port: config.port, siteaccess: config.siteaccess, prefix: config.prefix, site: config.siteUrl, client: CLIENT });
});
for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sig, () => {
    line({ event: 'stopping', signal: sig });
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
