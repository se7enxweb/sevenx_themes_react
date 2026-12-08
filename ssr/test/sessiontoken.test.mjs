// A signed-in session's page: the session's form token from the kernel's graphql/token, sent to graphql/query as
// X-CSRF-Token (ezformtoken refuses a signed-in POST without it) (dist/lib.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formTokenHeader, isSignedIn } from '../dist/lib.js';

test('formTokenHeader: the token of graphql/token as X-CSRF-Token', () => {
  assert.deepEqual(formTokenHeader({ token: '0123456789abcdef0123456789abcdef01234567', field: 'ezxform_token' }), { 'X-CSRF-Token': '0123456789abcdef0123456789abcdef01234567' });
});

test('formTokenHeader: no header for no token, a broken answer or a value that is not a token', () => {
  for (const answer of [null, undefined, [], 'abc', { token: null, field: 'ezxform_token' }, { token: '' }, { token: 12345678 }, { token: 'abc' }, { token: 'abc def ghi jkl' }, { token: 'x\r\nSet-Cookie: a=b' }, { error: 'The GraphQL API is switched off in this siteaccess.' }]) {
    assert.equal(formTokenHeader(answer), null, JSON.stringify(answer));
  }
});

test('only a signed-in session reads the token first', () => {
  assert.equal(isSignedIn('eZSESSID=abc'), false);
  assert.equal(isSignedIn('eZSESSID=abc; is_logged_in=true'), true);
});
