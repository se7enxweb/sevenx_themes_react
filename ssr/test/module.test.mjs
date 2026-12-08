// The module pages the service renders itself, and the visitors it leaves them to PHP for (dist/lib.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasSession, moduleRoute, parseRequestPath } from '../dist/lib.js';

test('moduleRoute: the forgotten password form and the basket', () => {
  assert.deepEqual(moduleRoute('user/forgotpassword'), { kind: 'forgotpassword', title: 'Forgot password' });
  assert.deepEqual(moduleRoute('shop/basket'), { kind: 'basket', title: 'Cart' });
  assert.deepEqual(moduleRoute('shop/wishlist'), { kind: 'wishlist', title: 'Wishlist', personal: true }, 'a signed-in page');
  assert.equal(moduleRoute('user/forgotpassword').personal, undefined);
  assert.equal(moduleRoute(parseRequestPath('/react/user/forgotpassword/', '/react').alias)?.kind, 'forgotpassword');
  // a session, a challenge, ids the API does not give: PHP
  for (const a of ['user/login', 'user/register', 'content/search', 'shop/basket/x', 'shop/wishlist/x', 'contact', 'user/forgotpassword/x', 'User/ForgotPassword', '', 'constructor', '__proto__', 'toString']) {
    assert.equal(moduleRoute(a), null, a);
  }
});

test('moduleRoute: the answers of the form (view parameters) are not this route', () => {
  const p = parseRequestPath('/react/user/forgotpassword/abc123', '/react');
  assert.equal(moduleRoute(p.alias), null);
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
