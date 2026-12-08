// The node views the service renders itself (content/view/sitemap/<node>, content/view/tagcloud/<node>) and the
// tag cloud's sizes as eztags writes them (dist/lib.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nodeViewRoute, parseRequestPath, phpFloat, tagCloudSizeClass } from '../dist/lib.js';

test('nodeViewRoute: the sitemap and the tag cloud of a node', () => {
  assert.deepEqual(nodeViewRoute('content/view/sitemap/89'), { view: 'sitemap', nodeId: 89 });
  assert.deepEqual(nodeViewRoute(parseRequestPath('/react/content/view/tagcloud/89/', '/react').alias), { view: 'tagcloud', nodeId: 89 });
  for (const a of ['content/view/full/89', 'content/view/sitemap', 'content/view/sitemap/0', 'content/view/sitemap/89/x', 'content/view/sitemap/-1', 'Content/View/Sitemap/89', 'content/view/sitemap/89a', '']) {
    assert.equal(nodeViewRoute(a), null, a);
  }
  // the next sections of a site map are view parameters: the PHP page
  const p = parseRequestPath('/react/content/view/sitemap/89/(offset)/12', '/react');
  assert.equal(p.alias, 'content/view/sitemap/89');
  assert.deepEqual(p.viewParameters, { offset: '12' });
});

test('tagCloudSizeClass: steps of 10 percent from 100 to 200, rounded as PHP', () => {
  assert.equal(tagCloudSizeClass(100), 'eztags-cloud-size-0');
  assert.equal(tagCloudSizeClass(104), 'eztags-cloud-size-0');
  assert.equal(tagCloudSizeClass(105), 'eztags-cloud-size-1');
  assert.equal(tagCloudSizeClass(132), 'eztags-cloud-size-3');
  assert.equal(tagCloudSizeClass(168), 'eztags-cloud-size-7');
  assert.equal(tagCloudSizeClass(200), 'eztags-cloud-size-10');
  assert.equal(tagCloudSizeClass(250), 'eztags-cloud-size-10');
});

test('phpFloat: the font size as PHP prints it', () => {
  assert.equal(phpFloat(150), '150');
  assert.equal(phpFloat(100 + 100 / 3), '133.33333333333');
  assert.equal(phpFloat(106.5), '106.5');
});
