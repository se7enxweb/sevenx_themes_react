// Tests of the pure helpers, run against the build (dist/lib.js): node --test test/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aliasHref, blockClassName, formatDate, jsonForScript, layoutTypeClass, normalizePrefix, parseRequestPath, readConfig, siteHref } from '../dist/lib.js';

test('readConfig: loopback only, origin required', () => {
  const c = readConfig({ EXP_SSR_SITE_URL: 'https://www.example.com/', EXP_SSR_PATH_PREFIX: 'react/' });
  assert.equal(c.host, '127.0.0.1');
  assert.equal(c.port, 7390);
  assert.equal(c.siteUrl, 'https://www.example.com');
  assert.equal(c.prefix, '/react');
  assert.equal(c.siteaccess, 'react');
  assert.throws(() => readConfig({ EXP_SSR_SITE_URL: 'https://x.test', EXP_SSR_LISTEN: '0.0.0.0:7390' }), /loopback/);
  assert.throws(() => readConfig({ EXP_SSR_SITE_URL: 'https://x.test/path' }), /origin/);
  assert.throws(() => readConfig({ EXP_SSR_SITE_URL: 'https://x.test', EXP_SSR_SITEACCESS: 'a;b' }), /siteaccess/);
  assert.equal(readConfig({ EXP_SSR_SITE_URL: 'https://x.test', EXP_SSR_LISTEN: '[::1]:8000' }).host, '::1');
});

test('normalizePrefix', () => {
  assert.equal(normalizePrefix(''), '');
  assert.equal(normalizePrefix('/react/'), '/react');
  assert.equal(normalizePrefix('react'), '/react');
});

test('parseRequestPath: alias and view parameters inside the prefix', () => {
  assert.deepEqual(parseRequestPath('/react/', '/react'), { alias: '', viewParameters: {} });
  assert.deepEqual(parseRequestPath('/react', '/react'), { alias: '', viewParameters: {} });
  assert.deepEqual(parseRequestPath('/react/fitness/(offset)/10', '/react'), { alias: 'fitness', viewParameters: { offset: '10' } });
  assert.deepEqual(parseRequestPath('/react/a/b/(offset)/2/(limit)/5', '/react'), { alias: 'a/b', viewParameters: { offset: '2', limit: '5' } });
  assert.equal(parseRequestPath('/reactive/x', '/react'), null);
  assert.equal(parseRequestPath('/other', '/react'), null);
  assert.deepEqual(parseRequestPath('/caf%C3%A9', ''), { alias: 'café', viewParameters: {} });
});

test('aliasHref and siteHref write media\'s addresses', () => {
  assert.equal(aliasHref('/react', ''), '/react');
  assert.equal(aliasHref('', ''), '/');
  assert.equal(aliasHref('/react', 'fitness/x'), '/react/fitness/x');
  assert.equal(siteHref('/react', '/user/login'), '/react/user/login');
  assert.equal(siteHref('/react', 'https://exponential.earth'), 'https://exponential.earth');
});

test('formatDate: the date as media prints it', () => {
  assert.deepEqual(formatDate('2018-08-22T01:49:00-07:00'), { iso: '2018-08-22', text: '22 Aug 2018' });
  assert.deepEqual(formatDate('2020-01-05'), { iso: '2020-01-05', text: '5 Jan 2020' });
  assert.equal(formatDate(null), null);
  assert.equal(formatDate('nonsense'), null);
});

test('blockClassName: the classes of media\'s block.tpl', () => {
  assert.equal(blockClassName('title', 'section', { 'vertical_whitespace:enabled': '1', 'vertical_whitespace:top': 'medium', 'vertical_whitespace:bottom': 'small' }),
    'ngl-block ngl-title ngl-vt-section whitespace-top-medium whitespace-bottom-small section-title');
  assert.equal(blockClassName('column', 'column', { 'background_color:enabled': '1', 'background_color:color': 'primary', 'vertical_whitespace:enabled': '0' }),
    'ngl-block ngl-column ngl-vt-column bg-color-primary');
  assert.equal(blockClassName('title', 'title_centered', { 'vertical_whitespace:enabled': '1' }), 'ngl-block ngl-title ngl-vt-title_centered text-center');
  assert.equal(blockClassName('list', 'grid', { css_class: 'x y' }), 'ngl-block ngl-list ngl-vt-grid x y');
});

test('layoutTypeClass and jsonForScript', () => {
  assert.equal(layoutTypeClass('layout_2'), 'layout2');
  assert.equal(jsonForScript({ a: '</script><!--' }), '{"a":"\\u003c/script\\u003e\\u003c!--"}');
});

import { localizeHtml } from '../dist/lib.js';
test('localizeHtml: rich text links move into the siteaccess, static files stay', () => {
  const o = 'https://site.test';
  assert.equal(localizeHtml('<a href="https://site.test/fitness">x</a>', o, '/react'), '<a href="/react/fitness">x</a>');
  assert.equal(localizeHtml('<img src="https://site.test/content/image/abc/x.jpg">', o, '/react'), '<img src="/react/content/image/abc/x.jpg">');
  assert.equal(localizeHtml('<img src="https://site.test/var/site/storage/x.jpg">', o, '/react'), '<img src="/var/site/storage/x.jpg">');
  assert.equal(localizeHtml('<a href="https://other.test/x">x</a>', o, '/react'), '<a href="https://other.test/x">x</a>');
});

test('localizeHtml: relative addresses of the main siteaccess too, never twice', () => {
  assert.equal(localizeHtml('<img src="/content/image/a/x.jpg">', 'https://site.test', '/react'), '<img src="/react/content/image/a/x.jpg">');
  assert.equal(localizeHtml('<a href="/react/fitness">x</a>', 'https://site.test', '/react'), '<a href="/react/fitness">x</a>');
  assert.equal(localizeHtml('<a href="//cdn.test/x">x</a>', 'https://site.test', '/react'), '<a href="//cdn.test/x">x</a>');
});
