import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractThemeAssets } from '../dist/lib.js';

test('extractThemeAssets: media\'s stylesheets and its first head script, print sheets left out', () => {
  const html = `<html><head><script src="/var/x/guard.js"></script><link rel="stylesheet" href="https://site.test/var/a_all.css">
    <link rel="stylesheet" type="text/css" href="/p.css" media="print"><script src="/var/x/big.js"></script></head><body><link rel="stylesheet" href="/body.css"></body></html>`;
  assert.deepEqual(extractThemeAssets(html, 'https://site.test'), { stylesheets: ['/var/a_all.css'], headScripts: ['/var/x/guard.js'] });
});
