/** Loads the data of a page from the Exponential API contract (GraphQL through @exponentialcms/client). */

import { createClient, type ExponentialClient, type FetchLike } from '@exponentialcms/client';
import { fetchLayout, type LayoutBlock } from '@exponentialcms/layouts';
import { getSiteConfig } from './siteconfig.js';
import { aliasHref, basketView, classSlug, formatDate, localizeHtml, siteHref, stripOrigin, type ApiBasket, type ApiWishlist, type BasketView, type ModuleRoute, type WishlistView, wishlistView, type ServiceConfig } from './lib.js';
import { FULL_VIEWS } from './content/full.js';
import { resolveVideoThumbs } from './videothumb.js';
import type { BlockData, FullData, ImageData, Item, MenuItem, PageData, Person, ZoneData } from './types.js';

type Raw = Record<string, unknown>;

/** The fields of a collection item that media's item views read (overlay, listitem, standard, line, mini). */
const IMAGE = (alias: string, name: string) =>
  `${name}: url(alias: "${alias}") ${name}W: width(alias: "${alias}") ${name}H: height(alias: "${alias}")`;
const IMAGE_FIELDS = `alt ${IMAGE('i480', 'u480')} ${IMAGE('i400', 'u400')} ${IMAGE('i320', 'u320')} ${IMAGE('i160', 'u160')}`;
export const ITEM_SELECTION = [
  'classIdentifier name urlAlias location { id }',
  `... on ng_article { authors { name urlAlias } image { ${IMAGE_FIELDS} } teaser_image { ${IMAGE_FIELDS} } teaser_intro { html } full_intro { html } }`,
  `... on ng_blog_post { authors { name urlAlias } publish_date image { ${IMAGE_FIELDS} } teaser_image { ${IMAGE_FIELDS} } }`,
  `... on ng_news { publish_date image { ${IMAGE_FIELDS} } teaser_image { ${IMAGE_FIELDS} } }`,
  `... on ng_recipe { authors { name urlAlias } preparation_time serving_calories teaser_intro { html } full_intro { html } image { ${IMAGE_FIELDS} } teaser_image { ${IMAGE_FIELDS} } }`,
  '... on ng_video { video_type video_identifier }',
  // line/ng_gallery.tpl: the intro, and the first image child's i320 as the picture
  '... on ng_gallery { teaser_intro { html } location { children(classes: ["image"], limit: 1) { edges { node { ... on image { image { u320: url(alias: "i320") } } } } } } }',
  `... on ng_banner { link { url } image { ${IMAGE_FIELDS} } }`,
  '... on ng_htmlbox { html_code }',
].join(' ');

/** Children per page of a category, as media's ng_query('subtree') pages them. */
export const CATEGORY_PAGE_SIZE = 12;

/** What every page around its content shows: the social links of the site info, the footer links, the menus' nodes. */
function chromeFields(menuIds: number[]): string {
  const menu = menuIds.map((id) => `m${id}: node(id: ${Math.trunc(id)}) { id name urlAlias }`).join(' ');
  return `siteInfo: content(remoteId: $siteInfo) { ... on ng_site_info { facebook { url } twitter { url } instagram { url } linkedin { url } } }
  footerLinks: content(remoteId: $footerLinks) { mainLocation { children(classes: ["ng_menu_item"], limit: 50) { edges { node { name location { id } ... on ng_menu_item { item_url { url } target_blank } } } } } }
  ${menu}`;
}

/** A page of a module (no content node): only what is around it. */
function chromeQuery(menuIds: number[]): string {
  return `query ReactMediaChrome($siteInfo: String!, $footerLinks: String!) {
  ${chromeFields(menuIds)}
}`;
}

function pageQuery(menuIds: number[]): string {
  return `query ReactMediaPage($alias: String!, $siteInfo: String!, $footerLinks: String!) {
  node(urlAlias: $alias) { id name classIdentifier published location { id pathString }
    ... on ng_article { pageIntro: teaser_intro { html } } ... on ng_blog_post { pageIntro: teaser_intro { html } } ... on ng_recipe { pageIntro: teaser_intro { html } }
    ... on ng_category { pageIntro: teaser_intro { html } } ... on ng_frontpage { pageIntro: teaser_intro { html } }
    ... on ng_article { title main_topic { keyword url } tags { keyword url } authors { name urlAlias } image { alt url(alias: "i1320") } full_intro { html } body { html } }
    ... on ng_blog_post { title publish_date main_topic { keyword url } tags { keyword url } authors { name urlAlias } image { alt url(alias: "i1320") } full_intro { html } body { html } }
    ... on ng_category { title full_intro { html } body { html } show_children view_type grid_columns }
    ... on ng_recipe { title main_topic { keyword url } tags { keyword url } authors { name urlAlias } image { alt url(alias: "i1320") } full_intro { html } body { html } serving_calories serving_fat serving_carbohydrates serving_protein preparation_time } }
  ${chromeFields(menuIds)}
}`;
}

/** The API client; `fetch` puts the cache of API answers (apicache.ts) in front of the API. */
export function makeClient(config: ServiceConfig, fetch?: FetchLike): ExponentialClient {
  return createClient({ url: config.apiUrl, siteaccess: config.siteaccess, timeoutMs: config.timeoutMs, retry: { attempts: 1 }, ...(fetch ? { fetch } : {}) });
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v !== '' ? v : null;
}
function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}
function html(v: unknown, config: ServiceConfig): string | null {
  const h = str(v);
  return h === null ? null : localizeHtml(h, config.siteUrl, config.prefix);
}
function obj(v: unknown): Raw | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : null;
}

function image(raw: unknown, origin: string, alias: '480' | '160' | '320', alt: string): ImageData | null {
  const img = obj(raw);
  const src = img ? str(img[`u${alias}`]) : null;
  if (!img || !src) return null;
  const rel = (u: unknown) => (typeof u === 'string' ? stripOrigin(u, origin) : '');
  const parts = (['320', '400', '480'] as const).filter((w) => str(img[`u${w}`])).map((w) => `${rel(img[`u${w}`])} ${w}w`);
  return {
    src: rel(src),
    // media's item views write the content's name (item_image.tpl), not the image's own alternative text
    alt,
    width: num(img[`u${alias}W`]),
    height: num(img[`u${alias}H`]),
    srcset: parts.length === 3 ? parts.join(', ') : '',
  };
}

/** line/ng_gallery.tpl: the first image child's i320, written with an empty alt and no sizes. */
function galleryImage(raw: Raw, origin: string): ImageData | null {
  const edges = obj(obj(raw['location'])?.['children'])?.['edges'];
  const first = Array.isArray(edges) ? obj(obj(obj(edges[0])?.['node'])?.['image']) : null;
  const src = first ? str(first['u320']) : null;
  return src ? { src: stripOrigin(src, origin), alt: '', width: null, height: null, srcset: '' } : null;
}

export function toItem(raw: Raw, config: ServiceConfig): Item {
  const origin = config.siteUrl;
  const name = str(raw['name']) ?? '';
  const authors = Array.isArray(raw['authors'])
    ? (raw['authors'] as unknown[]).map(obj).filter((a): a is Raw => a !== null).map((a) => ({ name: str(a['name']) ?? '', href: aliasHref(config.prefix, str(a['urlAlias']) ?? '') }))
    : [];
  const intro = obj(raw['teaser_intro']) ?? obj(raw['full_intro']);
  const link = obj(raw['link']);
  const videoId = str(raw['video_identifier']);
  return {
    contentId: num(raw['id']) ?? 0,
    locationId: num(obj(raw['location'])?.['id']) ?? 0,
    classIdentifier: str(raw['classIdentifier']) ?? '',
    name,
    href: aliasHref(config.prefix, str(raw['urlAlias']) ?? ''),
    authors,
    date: formatDate(str(raw['publish_date'])),
    // content/parts/item_image.tpl: the teaser image when there is one, else the image
    image: image(raw['teaser_image'], origin, '480', name) ?? image(raw['image'], origin, '480', name),
    imageMini: image(raw['teaser_image'], origin, '160', name) ?? image(raw['image'], origin, '160', name),
    imageLine: image(raw['teaser_image'], origin, '320', name) ?? image(raw['image'], origin, '320', name) ?? galleryImage(raw, origin),
    preparationTime: num(raw['preparation_time']),
    servingCalories: num(raw['serving_calories']),
    introHtml: intro ? html(intro['html'], config) : null,
    htmlCode: str(raw['html_code']),
    link: link ? str(link['url']) : null,
    video: videoId ? { type: str(raw['video_type']) ?? 'youtube', identifier: videoId } : null,
  };
}

function toBlock(block: LayoutBlock, config: ServiceConfig): BlockData {
  const parameters: Record<string, string> = {};
  for (const [k, v] of Object.entries(block.parameters)) parameters[k] = v ?? '';
  return {
    id: block.id,
    definition: block.definition,
    viewType: block.viewType ?? '',
    itemViewType: block.itemViewType ?? '',
    placeholder: block.placeholder,
    parameters,
    items: block.items.map((it) => toItem(it as unknown as Raw, config)),
    children: block.children.map((c) => toBlock(c, config)),
  };
}

export class NotMine extends Error {}

/** Classes whose page is their layout alone (no full view of their own in the layout). */
// ng_landing_page joins with the landing-page work (dynamic collections that follow the page need a kernel fix first)
export const LAYOUT_PAGES = new Set(['ng_frontpage']);

/** A tag's address in the siteaccess (the API gives the main siteaccess's absolute address). */
function tagHref(url: unknown, config: ServiceConfig): string {
  const u = typeof url === 'string' ? url : '';
  const path = u.replace(/^https?:\/\/[^/]+/, '');
  return siteHref(config.prefix, path);
}

function toFull(node: Raw, config: ServiceConfig, alias: string): FullData | null {
  const cls = str(node['classIdentifier']) ?? '';
  if (!FULL_VIEWS[cls]) return null;
  const tags = (v: unknown) => (Array.isArray(v) ? (v as unknown[]) : []).map(obj).filter((t): t is Raw => t !== null).map((t) => ({ name: str(t['keyword']) ?? '', href: tagHref(t['url'], config) }));
  const authors: Person[] = (Array.isArray(node['authors']) ? (node['authors'] as unknown[]) : []).map(obj).filter((a): a is Raw => a !== null).map((a) => ({ name: str(a['name']) ?? '', href: aliasHref(config.prefix, str(a['urlAlias']) ?? '') }));
  const img = obj(node['image']);
  const imgUrl = img ? str(img['url']) : null;
  return {
    classIdentifier: cls,
    classSlug: classSlug(cls),
    title: str(node['title']) ?? str(node['name']) ?? '',
    mainTopic: tags(node['main_topic'])[0] ?? null,
    authors,
    date: formatDate(str(node['publish_date']) ?? str(node['published'])),
    // media links the full image without the host but inside the siteaccess (ezurl on the signed address)
    image: imgUrl ? { src: siteHref(config.prefix, stripOrigin(imgUrl, config.siteUrl)), alt: str(img?.['alt']) ?? '' } : null,
    introHtml: html(obj(node['full_intro'])?.['html'], config),
    bodyHtml: html(obj(node['body'])?.['html'], config),
    // media lists the main topic first, then the tags, each once
    tags: [...tags(node['main_topic']), ...tags(node['tags'])].filter((t, i, all) => all.findIndex((u) => u.href === t.href) === i),
    shareUrl: `${config.siteUrl}${aliasHref(config.prefix, alias)}`,
    recipe: cls === 'ng_recipe'
      ? { calories: num(node['serving_calories']), fat: num(node['serving_fat']), carbs: num(node['serving_carbohydrates']), protein: num(node['serving_protein']), preparationTime: num(node['preparation_time']) }
      : null,
    ...categoryChildren(node, config),
  };
}

/** The fields a category's children show (standard and listitem views), lean for the API's complexity limit. */
const LEAN_IMAGE = `alt ${IMAGE('i480', 'u480')} u400: url(alias: "i400") u320: url(alias: "i320")`;
const CHILD_SELECTION = [
  'classIdentifier name urlAlias location { id }',
  `... on ng_article { authors { name urlAlias } image { ${LEAN_IMAGE} } teaser_intro { html } }`,
  `... on ng_blog_post { authors { name urlAlias } publish_date teaser_image { ${LEAN_IMAGE} } }`,
  `... on ng_recipe { authors { name urlAlias } preparation_time serving_calories teaser_intro { html } image { ${LEAN_IMAGE} } }`,
].join(' ');
// media's full_ng_category.tpl lists them newest first (sort_by published, descending), whatever the category's own sorting
const CHILDREN_QUERY = `query ReactMediaChildren($alias: String!) { node(urlAlias: $alias) {
  children(limit: ${CATEGORY_PAGE_SIZE}, sortField: PUBLISHED, sortOrder: DESC) { totalCount edges { node { id ${CHILD_SELECTION} } } } } }`;

function categoryChildren(node: Raw, config: ServiceConfig): Pick<FullData, 'children' | 'childrenTotal' | 'pageSize' | 'childView' | 'columns'> {
  const conn = node['show_children'] === true ? obj(node['children']) : null;
  const edges = conn && Array.isArray(conn['edges']) ? (conn['edges'] as unknown[]) : [];
  const first = (v: unknown, d: string) => (Array.isArray(v) && typeof v[0] === 'string' && v[0] !== '' ? (v[0] as string) : d);
  return {
    children: edges.map((e) => obj(obj(e)?.['node'])).filter((n): n is Raw => n !== null).map((n) => toItem(n, config)),
    childrenTotal: num(conn?.['totalCount']) ?? 0,
    pageSize: CATEGORY_PAGE_SIZE,
    childView: first(node['view_type'], 'standard_with_intro'),
    columns: first(node['grid_columns'], '3'),
  };
}

/** The breadcrumb from the site root (home) to the page: one small query for the ancestors' names and aliases. */
async function loadBreadcrumb(client: ExponentialClient, config: ServiceConfig, pathArray: number[], node: Raw): Promise<Person[]> {
  const siteConfig = getSiteConfig();
  const root = pathArray.indexOf(siteConfig.homeNodeId);
  if (root < 0 || root >= pathArray.length - 1) return [];
  const ids = pathArray.slice(root, -1);
  const q = `{ ${ids.map((id) => `a${Math.trunc(id)}: node(id: ${Math.trunc(id)}) { name urlAlias }`).join(' ')} }`;
  const data = (await client.execute<Raw>(q)).data ?? {};
  const crumbs: Person[] = ids.map((id, i) => {
    const n = obj(data[`a${id}`]) ?? {};
    return { name: str(n['name']) ?? '', href: i === 0 ? aliasHref(config.prefix, '') : aliasHref(config.prefix, str(n['urlAlias']) ?? '') };
  });
  crumbs.push({ name: str(node['name']) ?? '', href: '' });
  return crumbs;
}

type Chrome = Pick<PageData, 'mainMenu' | 'footerMenu' | 'footerLinks' | 'social' | 'cookiePolicyHref' | 'footerNotice'>;

/** The menus, the footer links and the social links from the answer of chromeFields(). */
function buildChrome(data: Raw, config: ServiceConfig, menuIds: number[], pathArray: number[], contentId: number): Chrome {
  const siteConfig = getSiteConfig();
  const menuNodes = new Map<number, Raw>();
  for (const id of menuIds) {
    const o = obj(data[`m${id}`]);
    if (o) menuNodes.set(id, o);
  }
  const menu = (entries: { nodeId: number; displayId: number }[]): MenuItem[] =>
    entries.flatMap((e) => {
      const n = menuNodes.get(e.nodeId);
      if (!n) return [];
      return [{ id: e.displayId, name: str(n['name']) ?? '', href: aliasHref(config.prefix, str(n['urlAlias']) ?? ''), active: pathArray.includes(e.nodeId) }];
    });
  const siteInfo = obj(data['siteInfo']) ?? {};
  const edges = obj(obj(obj(data['footerLinks'])?.['mainLocation'])?.['children'])?.['edges'];
  const homeId = siteConfig.homeNodeId;
  const footerLinks: MenuItem[] = (Array.isArray(edges) ? (edges as unknown[]) : []).flatMap((e) => {
    const n = obj(obj(e)?.['node']);
    if (!n) return [];
    let url = (str(obj(n['item_url'])?.['url']) ?? '').trim();
    if (url === '') return [];
    if (url === '/content/edit') url = contentId ? `/content/edit/${contentId}` : '/user/login';
    else if (url === '/content/view/sitemap' || url === '/content/view/tagcloud') url = `${url}/${homeId}`;
    return [{ id: num(obj(n['location'])?.['id']) ?? 0, name: str(n['name']) ?? '', href: url.startsWith('http') ? url : siteHref(config.prefix, url), active: false }];
  });
  return {
    mainMenu: menu(siteConfig.mainMenu),
    footerMenu: menu(siteConfig.footerMenu),
    footerLinks,
    social: { facebook: str(obj(siteInfo['facebook'])?.['url']), twitter: str(obj(siteInfo['twitter'])?.['url']), instagram: str(obj(siteInfo['instagram'])?.['url']), linkedin: str(obj(siteInfo['linkedin'])?.['url']) },
    // media links the cookie policy with ezroot (no siteaccess prefix)
    cookiePolicyHref: '/cookie-policy#cookie-settings',
    footerNotice: siteConfig.footerNotice ?? 'This demo site is built on Exponential 6.0.15+ and Exponential Layouts.',
  };
}

/** A page of a module that react_media draws itself (MODULE_PAGES): the page around it, from the API; the form is static. */
/** The fields of commerce.basket.get that media's basket shows. */
const SESSION_BASKET_QUERY = `query ReactMediaSessionBasket { commerceBasketGet {
  currency vatKnown
  lines { id nodeId name count unitIncVat vatPercent discountPercent totalIncVat totalExVat options { name value additionalPrice } }
  totals { totalIncVat totalExVat shippingIncVat shippingExVat } } }`;

/**
 * The basket of the visitor's own web session, through the site's session end point (graphql/query) with the
 * visitor's cookie: the basket the shop's forms fill. Read only (no form token needed); never cached. Declined
 * (NotMine) when the end point does not give it (an older kernel, the commerce set off, no graphql/query policy) or
 * when the page needs what the API does not give.
 */
/** A query of the visitor's own session (graphql/query with the visitor's cookie); any failure declines the page. */
async function sessionQuery<T>(config: ServiceConfig, cookie: string, query: string, what: string): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), config.timeoutMs);
  let body: { data?: T | null; errors?: { message?: string }[] };
  try {
    const res = await fetch(`${config.siteUrl}${config.prefix}/graphql/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Cookie: cookie, Origin: config.siteUrl, 'X-Exp-SSR': 'off' },
      body: JSON.stringify({ query }),
      redirect: 'manual',
      signal: ctrl.signal,
    });
    if (res.status !== 200) throw new NotMine(`${what}: HTTP ${res.status}`);
    body = (await res.json()) as typeof body;
  } catch (e) {
    if (e instanceof NotMine) throw e;
    throw new NotMine(`${what}: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    clearTimeout(timer);
  }
  if (body.errors?.length || !body.data) throw new NotMine(`${what}: ${body.errors?.[0]?.message ?? 'no answer'}`);
  return body.data;
}

export async function loadSessionBasket(config: ServiceConfig, cookie: string): Promise<BasketView | null> {
  const basket = (await sessionQuery<{ commerceBasketGet?: ApiBasket | null }>(config, cookie, SESSION_BASKET_QUERY, 'session basket')).commerceBasketGet;
  if (!basket) throw new NotMine('session basket: no answer');
  if (basket.lines.length === 0) return null;
  const view = basketView(basket, config.prefix, getSiteConfig().language);
  if (!view) throw new NotMine('session basket: a shipping line (its link is not in the API)');
  return view;
}

/** The wish list and the session's form token (accountForms, the session end point only). */
const SESSION_WISHLIST_QUERY = `query ReactMediaSessionWishlist {
  commerceWishlistGet { items { id nodeId name count options { name value additionalPrice } } }
  accountForms { profile { formToken } } }`;

/**
 * The signed-in visitor's wish list with the session's form token, through the session end point. Declined when the
 * visitor is not signed in there (no profile) or the end point does not give them.
 */
export async function loadSessionWishlist(config: ServiceConfig, cookie: string): Promise<{ wishlist: WishlistView; formToken: string | null }> {
  const data = await sessionQuery<{ commerceWishlistGet?: ApiWishlist | null; accountForms?: { profile?: { formToken?: string | null } | null } | null }>(
    config, cookie, SESSION_WISHLIST_QUERY, 'session wish list');
  const profile = data.accountForms?.profile;
  if (!data.commerceWishlistGet || !profile) throw new NotMine('session wish list: not signed in at the session end point');
  return { wishlist: wishlistView(data.commerceWishlistGet, config.prefix, 'USD', getSiteConfig().language), formToken: profile.formToken ?? null };
}

export async function loadModulePage(client: ExponentialClient, config: ServiceConfig, alias: string, route: ModuleRoute, basket: BasketView | null = null, personal: { wishlist: WishlistView; formToken: string | null } | null = null): Promise<{ page: PageData; cacheTags: string[] }> {
  const siteConfig = getSiteConfig();
  const menuIds = [...siteConfig.mainMenu, ...siteConfig.footerMenu].map((m) => m.nodeId);
  const base = await client.execute<Raw>(chromeQuery([...new Set(menuIds)]), { siteInfo: siteConfig.siteInfoRemoteId, footerLinks: siteConfig.footerLinksRemoteId });
  const data = base.data ?? {};
  return {
    page: {
      prefix: config.prefix,
      href: aliasHref(config.prefix, alias),
      siteName: siteConfig.siteName,
      language: siteConfig.language,
      // no node: the user menu's sitemap and tag cloud start at the site root, as media's pagelayout does
      node: { locationId: siteConfig.homeNodeId, contentId: 0, name: route.title, classIdentifier: '', pathArray: [] },
      layoutType: '',
      breadcrumb: [],
      descriptionHtml: null,
      full: null,
      zones: [],
      ...buildChrome(data, config, menuIds, [], 0),
      module: { kind: route.kind, title: route.title, basket, wishlist: personal?.wishlist ?? null },
      formToken: personal?.formToken ?? null,
    },
    cacheTags: [...new Set(base.cacheTags)],
  };
}

/** The whole page: the node, its layout (header and footer come from the shared layout's linked zones), menus. */
export async function loadPage(client: ExponentialClient, config: ServiceConfig, alias: string): Promise<{ page: PageData; cacheTags: string[] }> {
  const siteConfig = getSiteConfig();
  const menuIds = [...siteConfig.mainMenu, ...siteConfig.footerMenu].map((m) => m.nodeId);
  // Both queries start together; a page react_media does not render is declined as soon as the node is known,
  // without waiting for its layout (the PHP page then answers with no extra delay).
  const layoutPromise = fetchLayout(client, { urlAlias: alias }, { items: ITEM_SELECTION, depth: 3 });
  layoutPromise.catch(() => undefined);
  const base = await client.execute<Raw>(pageQuery([...new Set(menuIds)]), { alias, siteInfo: siteConfig.siteInfoRemoteId, footerLinks: siteConfig.footerLinksRemoteId });
  const data = base.data ?? {};
  const node = obj(data['node']);
  if (!node) throw new NotMine('no content at the address');
  if (alias !== '' && !FULL_VIEWS[str(node['classIdentifier']) ?? ''] && !LAYOUT_PAGES.has(str(node['classIdentifier']) ?? '')) throw new NotMine(`not ported: ${str(node['classIdentifier']) ?? '?'}`);
  // A category's children: a query of their own (the API's complexity limit), only when the category shows them.
  if (node['classIdentifier'] === 'ng_category' && node['show_children'] === true) {
    const kids = await client.execute<Raw>(CHILDREN_QUERY, { alias });
    node['children'] = obj(obj(kids.data?.['node'])?.['children']);
  }
  const layout = await layoutPromise;
  if (!layout.layout) throw new NotMine('no layout for the page');
  const full = toFull(node, config, alias);
  const loc = obj(node['location']);
  const pathArray = (str(loc?.['pathString']) ?? '').split('/').filter((s) => s !== '').map(Number);
  const contentId = num(node['id']) ?? 0;
  const chrome = buildChrome(data, config, menuIds, pathArray, contentId);
  const breadcrumb = alias === '' ? [] : await loadBreadcrumb(client, config, pathArray, node);
  const zones: ZoneData[] = layout.layout.zones.map((z) => ({ identifier: z.identifier, blocks: z.blocks.map((b) => toBlock(b, config)) }));
  await resolveVideoThumbs(zones.flatMap((z) => z.blocks), config.siteUrl);
  return {
    page: {
      prefix: config.prefix,
      href: aliasHref(config.prefix, alias),
      siteName: siteConfig.siteName,
      language: siteConfig.language,
      node: { locationId: num(loc?.['id']) ?? 0, contentId, name: str(node['name']) ?? '', classIdentifier: str(node['classIdentifier']) ?? '', pathArray },
      layoutType: layout.layout.type ?? '',
      descriptionHtml: html(obj(node['pageIntro'])?.['html'], config),
      breadcrumb,
      full,
      zones,
      ...chrome,
      module: null,
    },
    cacheTags: [...new Set([...base.cacheTags, ...layout.cacheTags])],
  };
}
