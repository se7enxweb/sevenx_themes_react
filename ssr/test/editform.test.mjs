// The edit form of content/edit (dist/editform.js, dist/lib.js, dist/render.js): which addresses and forms React
// draws, and the inside of the form against media's for the same draft (an HTML box: ezstring, eztext, xrowmetadata).
// Fixtures: the API's answer for a throwaway HTML box (form token masked) and media's .form-wrapper of the same draft.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { editFormDecline, editFormWrapperHtml } from '../dist/editform.js';
import { editFormAddress, isEditAddress } from '../dist/lib.js';
import { renderDocument } from '../dist/render.js';

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const api = JSON.parse(fixture('edit-form-ng_htmlbox.api.json'));
const ON = ['content/edit'];

test('editFormAddress: the draft address only, and only when content/edit is switched on', () => {
  assert.deepEqual(editFormAddress('content/edit/62039/2/eng-US', ON), { objectId: 62039, version: 2, language: 'eng-US' });
  assert.equal(editFormAddress('content/edit/62039/2/eng-US', []), null);
  assert.equal(editFormAddress('content/edit/62039/2/eng-US', undefined), null);
  // opening the draft (a redirect), a translation, anything else: PHP
  for (const a of ['content/edit', 'content/edit/62039', 'content/edit/62039/2', 'content/edit/62039/2/eng-US/ger-DE', 'content/edit/62039/f/eng-US', 'content/edit/0/2/eng-US', 'content/edit/62039/2/english']) {
    assert.equal(editFormAddress(a, ON), null, a);
    assert.equal(isEditAddress(a), true, a);
  }
});

test('editFormDecline: the HTML box is drawn; another class, datatype, a lock or a missing page is PHP', () => {
  assert.equal(editFormDecline(api), null);
  assert.equal(editFormDecline({ ...api, classIdentifier: 'ng_article' }), 'edit form: ng_article not ported');
  assert.equal(editFormDecline({ ...api, fields: [...api.fields, { ...api.fields[0], datatype: 'ezimage' }] }), 'edit form: ezimage not ported');
  assert.equal(editFormDecline({ ...api, page: { ...api.page, locked: true } }), 'edit form: locked');
  assert.equal(editFormDecline({ ...api, page: null }), 'edit form: no page from the API');
  assert.equal(editFormDecline({ ...api, formToken: null }), 'edit form: no form token');
  assert.equal(editFormDecline({ ...api, fields: api.fields.map((f) => ({ ...f, hidden: f.identifier === 'title' })) }), 'edit form: title hidden');
  assert.equal(editFormDecline({ ...api, fields: api.fields.map((f) => (f.datatype === 'xrowmetadata' ? { ...f, state: null } : f)) }), 'edit form: no metadata state');
  assert.equal(editFormDecline({ ...api, language: 'ger-DE', fields: api.fields.map((f) => ({ ...f, canTranslate: false })) }), 'edit form: not translatable field');
});

/** Tokens as the gate's DOM diff counts them: elements with their kept attributes, and text; script bodies left out. */
function tokens(html) {
  const keep = new Set(['id', 'class', 'href', 'src', 'alt', 'title', 'rel', 'type', 'name', 'for', 'hidden', 'action', 'method', 'placeholder', 'value', 'rows', 'cols', 'size', 'checked', 'selected', 'data-maxlength', 'data-g', 'data-t', 'data-u', 'data-n', 'data-r', 'data-c', 'label', 'maxlength', 'inputmode']);
  const out = [];
  const re = /<script\b[^>]*>[\s\S]*?<\/script>|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[0].startsWith('<script')) {
      const src = /\ssrc="([^"]*)"/.exec(m[0]);
      out.push(`script${src ? ` src=${src[1].replace(/\/var\/site\/cache\/public\/javascript\/[0-9a-f]+_[0-9]+/, 'PACKED')}` : ''}`);
    } else if (m[2]) {
      if (m[1]) { out.push(`/${m[2].toLowerCase()}`); continue; }
      const attrs = [];
      for (const a of m[3].matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:="([^"]*)")?/g)) {
        let [, k, v = ''] = a;
        k = k.toLowerCase();
        if (k === 'selected' || k === 'checked') v = '';
        if (k === 'class') v = v.split(/\s+/).filter(Boolean).sort().join(' ');
        if (keep.has(k)) attrs.push(`${k}=${v}`);
      }
      out.push(`<${m[2].toLowerCase()} ${attrs.sort().join(' ')}`);
      if (/\/$/.test(m[3]) || ['input', 'img', 'br', 'meta', 'link'].includes(m[2].toLowerCase())) out.push(`/${m[2].toLowerCase()}`);
    } else {
      const t = m[4].replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;|&#039;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
      if (t) out.push(`"${t}"`);
    }
  }
  return out;
}

function similarity(a, b) {
  // longest common subsequence over tokens (the forms are a few thousand tokens)
  const n = a.length, m = b.length;
  let prev = new Uint32Array(m + 1);
  for (let i = 1; i <= n; i++) {
    const cur = new Uint32Array(m + 1);
    for (let j = 1; j <= m; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    prev = cur;
  }
  return { same: prev[m], ratio: (2 * prev[m]) / (n + m) };
}

test("the inside of the form matches media's for the same draft (DOM tokens, scripts' bodies left out)", () => {
  const mine = tokens(editFormWrapperHtml(api));
  const media = tokens(fixture('edit-form-ng_htmlbox.media-wrapper.html'));
  const { ratio } = similarity(mine, media);
  assert.ok(ratio >= 0.997, `similarity ${(ratio * 100).toFixed(2)}% (${mine.length} vs ${media.length} tokens)`);
  // the names the kernel's content/edit reads, each once per field, in media's order
  const names = (t) => t.flatMap((x) => [...x.matchAll(/\bname=(\S+)/g)].map((n) => n[1]));
  assert.deepEqual(names(mine), names(media));
});

test('the page: the form posts to content/edit with the form token first, and its inside is not repeated in the data', () => {
  const doc = { title: 'T - Fit & Healthy', description: 'D', siteDescription: 'S', canonical: 'https://www.example.com/', siteUrl: 'https://www.example.com', stylesheets: [], headScripts: [], clientScript: null };
  const page = {
    prefix: '/react', href: '/react/content/edit/62039/2/eng-US', siteName: 'Fit & Healthy', language: 'en-US',
    node: { locationId: 89, contentId: 0, name: api.objectName, classIdentifier: '', pathArray: [] },
    layoutType: '', descriptionHtml: null, breadcrumb: [], full: null, zones: [], mainMenu: [], footerMenu: [], footerLinks: [],
    social: { facebook: null, twitter: null, instagram: null, linkedin: null }, cookiePolicyHref: '/cookie-policy', footerNotice: '', basketViewName: 'cart',
    module: { kind: 'edit', title: api.objectName },
    editForm: { objectName: api.objectName, className: api.className, classDescription: api.classDescription, language: 'eng-US', languageName: api.languageName, action: '/react/content/edit/62039/2/eng-US', formToken: 'TOKEN', formTokenField: 'ezxform_token', wrapperHtml: '<p id="inside">x</p>' },
  };
  const html = renderDocument(doc, page);
  assert.match(html, /<h1 class="full-page-title">Edit &lt;React porter edit form check \(throwaway\)&gt; \(HTML box\)<\/h1>/);
  const formTag = /<form [^>]*name="editform"[^>]*>/.exec(html)[0];
  for (const a of ['name="editform"', 'id="editform"', 'class="embed-form content-edit-form"', 'method="post"', 'action="/react/content/edit/62039/2/eng-US"']) assert.ok(formTag.includes(a), a);
  assert.match(formTag, /enctype="multipart\/form-data"/i);
  assert.ok(html.includes(`${formTag}<input type="hidden" name="ezxform_token" value="TOKEN"/>`), 'the form token first');
  assert.match(html, /Content in English \(United States\)&nbsp;<img src="\/share\/icons\/flags\/eng-US.gif" alt="eng-US" \/>/);
  assert.doesNotMatch(html.slice(0, html.indexOf('</head>')), /rel="preload"/, 'no image preload in the head');
  assert.match(html, /<div class="form-wrapper"><p id="inside">x<\/p><\/div>/);
  const data = JSON.parse(/<script type="application\/json" id="exp-react-data">([\s\S]*?)<\/script>/.exec(html)[1]);
  assert.equal(data.page.editForm.wrapperHtml, '');
});
