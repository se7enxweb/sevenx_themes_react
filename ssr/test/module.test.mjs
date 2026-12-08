// The module pages the service renders itself, and the visitors it leaves them to PHP for (dist/lib.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasSession, moduleRoute, parseRequestPath } from '../dist/lib.js';

const ON = ['user/forgotpassword'];

test('moduleRoute: the forgotten password form; nothing else outside MODULE_PAGES', () => {
  assert.deepEqual(moduleRoute('user/forgotpassword', ON), { kind: 'forgotpassword', title: 'Forgot password' });
  assert.equal(moduleRoute(parseRequestPath('/react/user/forgotpassword/', '/react').alias, ON)?.kind, 'forgotpassword');
  // a session, a challenge, ids the API does not give: PHP
  for (const a of ['user/login', 'user/register', 'content/search', 'shop/basket/x', 'shop/orderview', 'contact', 'user/forgotpassword/x', 'User/ForgotPassword', '', 'constructor', '__proto__', 'toString']) {
    assert.equal(moduleRoute(a, [...ON, a]), null, a);
  }
});

test('moduleRoute: the answers of the form (view parameters) are not this route', () => {
  const p = parseRequestPath('/react/user/forgotpassword/abc123', '/react');
  assert.equal(moduleRoute(p.alias, ON), null);
  const v = parseRequestPath('/react/user/forgotpassword/(x)/1', '/react');
  assert.equal(Object.keys(v.viewParameters).length, 1);
});

test('hasSession: the kernel session cookie or the signed-in marker', () => {
  assert.equal(hasSession(''), false);
  assert.equal(hasSession('exp_cc=1; theme=dark'), false);
  assert.equal(hasSession('eZSESSID=abc'), true);
  assert.equal(hasSession('a=1; eZSESSIDreact=abc'), true);
  assert.equal(hasSession('is_logged_in=true'), true);
  assert.equal(hasSession('xis_logged_in=true'), false);
});
