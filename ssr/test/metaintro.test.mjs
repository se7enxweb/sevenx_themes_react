// The description of a node's view (site map, tag cloud) is asked next to the page's other questions. One that fails or
// comes too late leaves the page without it; it never ends the service (dist/server.js against a stand-in site and API).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DESCRIPTION = 'What this folder is about';

/** state.intro: 'ok', 'failed' or 'late' (no answer); the page's own questions are answered after state.pageMs. */
async function site(state) {
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', async () => {
      const json = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
      const asked = `${decodeURIComponent(req.url)} ${body}`;
      if (!asked.includes('ReactMedia')) { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<html><head><link rel="stylesheet" type="text/css" href="/var/cache/public/stylesheets/a.css" /></head><body></body></html>'); }
      if (asked.includes('ReactMediaNodeView')) return json(200, { data: { view: { id: 5, name: 'Folder', classIdentifier: 'folder', urlAlias: 'folder', location: { id: 90, parentId: 89, pathString: '/1/89/90/' } } } });
      if (asked.includes('ReactMediaMetaIntro')) {
        state.asked = (state.asked ?? 0) + 1;
        if (state.intro === 'late') return undefined;
        if (state.intro === 'failed') return json(200, { errors: [{ message: 'The answer failed', extensions: { code: 'INTERNAL' } }] });
        return json(200, { data: { node: { field: { html: `<p>${DESCRIPTION}</p>` } } } });
      }
      await wait(state.pageMs);
      if (asked.includes('ReactMediaTagCloud') && state.cloud === 'late') return undefined;
      if (asked.includes('ReactMediaTagCloud')) return state.cloud === 'failed' ? json(200, { errors: [{ message: 'The answer failed', extensions: { code: 'INTERNAL' } }] }) : json(200, { data: { cloud: [{ count: 1, fontSize: 100, tag: { keyword: 'apple', url: '/tags/view/apple' } }] } });
      if (asked.includes('ReactMediaSitemap')) return json(200, { data: { view: { children: { totalCount: 0, edges: [] } } } });
      return json(200, { data: {} });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, url: `http://127.0.0.1:${server.address().port}` };
}

async function withService(state, fn) {
  const s = await site(state);
  const probe = createServer();
  await new Promise((r) => probe.listen(0, '127.0.0.1', r));
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  const dir = mkdtempSync(join(tmpdir(), 'ssr-metaintro-'));
  const proc = spawn(process.execPath, [new URL('../dist/server.js', import.meta.url).pathname], {
    env: { ...process.env, EXP_SSR_LISTEN: `127.0.0.1:${port}`, EXP_SSR_SITE_URL: s.url, EXP_SSR_PATH_PREFIX: '/react', EXP_SSR_API_CACHE: 'off', EXP_SSR_WARM: 'off', EXP_SSR_REWARM_SECONDS: '3600', EXP_SSR_CACHE_DIR: dir, EXP_SSR_LOG: join(dir, 'ssr.log'), EXP_SSR_API_TIMEOUT_MS: '1000', EXP_SSR_RENDER_WAIT_MS: '15000', EXP_SSR_CACHE_TTL: '0' },
    stdio: 'ignore',
  });
  const ended = new Promise((r) => proc.once('exit', (code) => r(code)));
  try {
    const base = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 100; i++) {
      if (await fetch(`${base}/_ssr/health`).then((r) => r.ok, () => false)) break;
      await wait(100);
    }
    await fn(base, () => Promise.race([ended.then((code) => `ended with ${code}`), wait(300).then(() => 'runs')]));
  } finally {
    proc.kill();
    s.server.closeAllConnections();
    s.server.close();
  }
}

const page = (base, path) => fetch(`${base}/react/${path}`).then(async (r) => ({ status: r.status, reason: r.headers.get('x-exp-ssr-reason'), cache: r.headers.get('x-exp-ssr-cache'), html: await r.text() }), (e) => ({ status: 0, reason: String(e.cause?.code ?? e), html: '' }));

for (const [intro, pageMs] of [['failed', 800], ['late', 0]]) {
  for (const view of ['tagcloud', 'sitemap']) {
    test(`${view}: a description that ${intro === 'late' ? 'comes too late' : 'fails while the page is still read'} leaves the page without it`, async () => {
      await withService({ intro, pageMs }, async (base, process) => {
        const r = await page(base, `content/view/${view}/90`);
        assert.equal(await process(), 'runs');
        assert.equal(r.status, 200, r.reason ?? '');
        assert.match(r.html, /<title>Folder - /);
        assert.ok(!r.html.includes(DESCRIPTION));
      });
    });
  }
}

for (const cloud of ['failed', 'late']) test(`no description in time and the page's own question ${cloud}: PHP answers, the service runs on`, async () => {
  await withService({ intro: 'late', pageMs: 0, cloud }, async (base, process) => {
    assert.equal((await page(base, 'content/view/tagcloud/90')).status, 503);
    await wait(5000);
    assert.equal(await process(), 'runs');
  });
});

test('a whole copy is not replaced by one without the description; the next whole one is taken', async () => {
  const state = { intro: 'ok', pageMs: 0 };
  await withService(state, async (base) => {
    const path = 'content/view/tagcloud/90';
    assert.ok((await page(base, path)).html.includes(DESCRIPTION));
    state.intro = 'failed';
    const before = state.asked;
    for (let i = 0; i < 3; i++) {
      assert.ok((await page(base, path)).html.includes(DESCRIPTION), `request ${i}`);
      await wait(1500);
    }
    assert.ok(state.asked > before, 'asked again meanwhile');
  });
});
