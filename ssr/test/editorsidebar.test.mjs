// A signed-in user with the editor sidebar (extension expwt, expwt/use) gets media's PHP pages: React does not draw the
// sidebar yet. The service asks the session end point once a minute per session (dist/lib.js, dist/server.js against a
// stand-in site and API).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ExpiringMap, getsEditorSidebar, sessionCookieKey } from '../dist/lib.js';

test('getsEditorSidebar: the admin sign-in stands for expwt/use; a kernel flag wins; a broken answer counts as yes', () => {
  assert.equal(getsEditorSidebar({ id: 1, menu: { adminSiteAccess: 'admin' } }), true);
  assert.equal(getsEditorSidebar({ id: 1, menu: { adminSiteAccess: null } }), false);
  assert.equal(getsEditorSidebar({ id: 1, sidebar: false, menu: { adminSiteAccess: 'admin' } }), false);
  assert.equal(getsEditorSidebar({ id: 1, sidebar: true, menu: { adminSiteAccess: null } }), true);
  for (const broken of [null, undefined, [], 'x', { id: 1 }, { id: 1, menu: null }]) assert.equal(getsEditorSidebar(broken), true, JSON.stringify(broken));
});

test('sessionCookieKey: the session cookie only', () => {
  assert.equal(sessionCookieKey('a=1; eZSESSID=abc; is_logged_in=true'), 'eZSESSID=abc');
  assert.equal(sessionCookieKey('eZSESSID21232f2=xyz'), 'eZSESSID21232f2=xyz');
  assert.equal(sessionCookieKey('is_logged_in=true'), null);
  assert.equal(sessionCookieKey('eZSESSID='), null);
});

test('ExpiringMap: entries expire, the oldest go first when full', () => {
  const m = new ExpiringMap(1000, 2);
  m.set('a', true, 0); m.set('b', false, 10);
  assert.equal(m.get('a', 500), true);
  assert.equal(m.get('a', 1000), undefined);
  m.set('c', true, 20); m.set('d', true, 30);
  assert.equal(m.size, 2);
  assert.equal(m.get('b', 40), undefined);
  assert.equal(m.get('d', 40), true);
});

async function site(admin, tokenStatus = 200) {
  const seen = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, csrf: req.headers['x-csrf-token'] ?? null, body });
      const json = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
      if (req.method === 'GET' && req.url === '/react/graphql/token') return tokenStatus === 200 ? json(200, { token: '0123456789abcdef0123456789abcdef01234567', field: 'ezxform_token' }) : json(tokenStatus, {});
      if (req.method === 'GET') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<html><head></head><body></body></html>'); }
      if (body.includes('ReactMediaEditorSidebar')) return json(200, { data: { accountForms: { profile: { id: 62063, menu: { adminSiteAccess: admin } } } } });
      return json(200, { data: {} });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, seen, url: `http://127.0.0.1:${server.address().port}` };
}

async function withService(s, fn) {
  const probe = createServer();
  await new Promise((r) => probe.listen(0, '127.0.0.1', r));
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  const dir = mkdtempSync(join(tmpdir(), 'ssr-sidebar-'));
  const proc = spawn(process.execPath, [new URL('../dist/server.js', import.meta.url).pathname], {
    env: { ...process.env, EXP_SSR_LISTEN: `127.0.0.1:${port}`, EXP_SSR_SITE_URL: s.url, EXP_SSR_PATH_PREFIX: '/react', EXP_SSR_API_CACHE: 'off', EXP_SSR_WARM: 'off', EXP_SSR_CACHE_DIR: dir, EXP_SSR_LOG: join(dir, 'ssr.log') },
    stdio: 'ignore',
  });
  try {
    const base = `http://127.0.0.1:${port}`;
    for (let i = 0; i < 100; i++) {
      if (await fetch(`${base}/_ssr/health`).then((r) => r.ok, () => false)) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    await fn(base);
  } finally {
    proc.kill();
    s.server.close();
  }
}

const reason = async (base, path, cookie) => {
  const res = await fetch(`${base}${path}`, { headers: cookie ? { Cookie: cookie } : {}, redirect: 'manual' });
  await res.text();
  return res.headers.get('x-exp-ssr-reason');
};

test('an editor (admin sign-in) gets PHP for every page, asked once per session and minute, with the form token', async () => {
  const s = await site('admin');
  await withService(s, async (base) => {
    const cookie = 'eZSESSID=editor1; is_logged_in=true';
    assert.equal(await reason(base, '/react/fitness', cookie), 'editor sidebar');
    assert.equal(await reason(base, '/react/user/edit', cookie), 'editor sidebar');
    assert.equal(await reason(base, '/react/shop/basket', cookie), 'editor sidebar');
    const queries = s.seen.filter((x) => x.body.includes('ReactMediaEditorSidebar'));
    assert.equal(queries.length, 1, 'asked once for the session');
    assert.equal(queries[0].csrf, '0123456789abcdef0123456789abcdef01234567');
    assert.ok(s.seen.findIndex((x) => x.url === '/react/graphql/token') < s.seen.indexOf(queries[0]));
  });
});

test('a member without admin sign-in is drawn as before; a visitor without a session is never asked', async () => {
  const s = await site(null);
  await withService(s, async (base) => {
    assert.notEqual(await reason(base, '/react/fitness/(offset)/2', 'eZSESSID=member1; is_logged_in=true'), 'editor sidebar');
    assert.equal(s.seen.filter((x) => x.body.includes('ReactMediaEditorSidebar')).length, 1);
    s.seen.length = 0;
    assert.notEqual(await reason(base, '/react/fitness/(offset)/2', ''), 'editor sidebar');
    assert.notEqual(await reason(base, '/react/fitness/(offset)/2', 'eZSESSID=anon'), 'editor sidebar');
    assert.equal(s.seen.filter((x) => x.body.includes('ReactMediaEditorSidebar') || x.url === '/react/graphql/token').length, 0);
  });
});

test('the API cannot tell (no form token): PHP, never React', async () => {
  const s = await site(null, 403);
  await withService(s, async (base) => {
    assert.equal(await reason(base, '/react/fitness', 'eZSESSID=x; is_logged_in=true'), 'editor sidebar: unknown');
    assert.equal(await reason(base, '/react/fitness', 'is_logged_in=true'), 'editor sidebar: unknown');
  });
});
