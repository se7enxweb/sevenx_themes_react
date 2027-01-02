// The warm-up against an API that answers 120 requests a minute and refuses the rest (dist/server.js, as it runs): it
// stays under that limit, and a visitor's page is drawn at once while it waits.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const LIMIT = 120;
const PAGES = 150;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const listen = (s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(s.address().port)));

test('the warm-up is never refused and leaves room for a visitor', async () => {
  const api = { asked: 0, refused: 0 };
  const site = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const asked = `${decodeURIComponent(req.url)} ${body}`;
      if (!asked.includes('ReactMedia')) { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<html><head><link rel="stylesheet" type="text/css" href="/var/cache/public/stylesheets/a.css" /></head><body></body></html>'); }
      const json = (status, data, headers = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', ...headers }); res.end(JSON.stringify(data)); };
      if (++api.asked > LIMIT) { api.refused++; return json(429, { errors: [{ message: 'Rate limited', extensions: { code: 'RATE_LIMITED' } }] }, { 'Retry-After': '60' }); }
      if (asked.includes('ReactMediaNodeView')) return json(200, { data: { view: { id: 5, name: 'Folder', classIdentifier: 'folder', urlAlias: 'folder', location: { id: 90, parentId: 89, pathString: '/1/89/90/' } } } });
      if (asked.includes('ReactMediaSitemap')) return json(200, { data: { view: { children: { totalCount: 0, edges: [] } } } });
      return json(200, { data: {} });
    });
  });
  const sitePort = await listen(site);
  const probe = createServer();
  const port = await listen(probe);
  await new Promise((r) => probe.close(r));
  // copies of an earlier run, all out of date: the warm-up draws every one of them again
  const dir = mkdtempSync(join(tmpdir(), 'ssr-warmup-'));
  for (let i = 0; i < PAGES; i++) writeFileSync(join(dir, `${i}.json`), JSON.stringify({ alias: `page-${i}`, at: 1, status: 200, html: '<html><body>old</body></html>' }));
  const proc = spawn(process.execPath, [new URL('../dist/server.js', import.meta.url).pathname], {
    env: { ...process.env, EXP_SSR_LISTEN: `127.0.0.1:${port}`, EXP_SSR_SITE_URL: `http://127.0.0.1:${sitePort}`, EXP_SSR_PATH_PREFIX: '/react', EXP_SSR_CACHE_DIR: dir, EXP_SSR_VALKEY_URL: '', EXP_SSR_API_KEY: '', EXP_SSR_WARM_REQUESTS: '', EXP_SSR_WARM: 'on' },
    stdio: 'ignore',
  });
  try {
    for (let i = 0; i < 100; i++) {
      if (await fetch(`http://127.0.0.1:${port}/_ssr/health`).then((r) => r.ok, () => false)) break;
      await wait(100);
    }
    // the warm-up has come to its rest when the API hears nothing more for a while
    for (let last = -1, i = 0; last !== api.asked && i < 30; i++) { last = api.asked; await wait(2000); }
    assert.ok(api.asked >= 30, `the warm-up runs (${api.asked} requests)`);
    assert.equal(api.refused, 0, `${api.refused} of ${api.asked} requests refused`);
    assert.ok(api.asked <= 90, `room is left for visitors (${api.asked} of ${LIMIT})`);
    const t = Date.now();
    const r = await fetch(`http://127.0.0.1:${port}/react/content/view/sitemap/90`);
    assert.equal(r.status, 200);
    assert.ok(Date.now() - t < 3000, `${Date.now() - t} ms`);
    assert.equal(api.refused, 0);
  } finally {
    proc.kill();
    site.closeAllConnections();
    site.close();
  }
});
