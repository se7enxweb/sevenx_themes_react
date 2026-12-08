/** Pure helpers of the SSR service: no network, no React. Exported on their own (dist/lib.js) for the tests. */

export interface ServiceConfig {
  host: string;
  port: number;
  siteUrl: string;
  apiUrl: string;
  siteaccess: string;
  prefix: string;
  logFile: string | null;
  timeoutMs: number;
}

const LOOPBACK = new Set(['127.0.0.1', '::1', 'localhost']);

/** Reads the service settings from the environment; throws on a setting that would be unsafe or unusable. */
export function readConfig(env: Record<string, string | undefined>): ServiceConfig {
  const listen = env['EXP_SSR_LISTEN'] ?? '127.0.0.1:7390';
  const m = /^(\[[^\]]+\]|[^:]+):(\d{1,5})$/.exec(listen);
  if (!m || !m[1] || !m[2]) throw new Error(`EXP_SSR_LISTEN must be host:port, not "${listen}"`);
  const host = m[1].replace(/^\[|\]$/g, '');
  const port = Number(m[2]);
  if (port < 1 || port > 65535) throw new Error(`EXP_SSR_LISTEN: port ${port} is out of range`);
  if (!LOOPBACK.has(host) && env['EXP_SSR_ALLOW_PUBLIC'] !== '1') {
    throw new Error(`EXP_SSR_LISTEN: ${host} is not a loopback address (the service listens on 127.0.0.1 only)`);
  }
  const siteUrl = (env['EXP_SSR_SITE_URL'] ?? '').replace(/\/+$/, '');
  if (!/^https?:\/\/[^/]+$/.test(siteUrl)) throw new Error('EXP_SSR_SITE_URL must be the origin of the site, e.g. https://www.example.com');
  const apiUrl = (env['EXP_SSR_API_URL'] ?? siteUrl).replace(/\/+$/, '');
  const siteaccess = env['EXP_SSR_SITEACCESS'] ?? 'react';
  if (!/^[A-Za-z0-9_]+$/.test(siteaccess)) throw new Error('EXP_SSR_SITEACCESS must be a siteaccess name');
  const prefix = normalizePrefix(env['EXP_SSR_PATH_PREFIX'] ?? '');
  const timeoutMs = Number(env['EXP_SSR_API_TIMEOUT_MS'] ?? 4000);
  return { host, port, siteUrl, apiUrl, siteaccess, prefix, logFile: env['EXP_SSR_LOG'] || null, timeoutMs: timeoutMs > 0 ? timeoutMs : 4000 };
}

/** `react`, `/react/` and `/react` all become `/react`; empty stays empty. */
export function normalizePrefix(prefix: string): string {
  const p = prefix.trim().replace(/^\/+|\/+$/g, '');
  return p === '' ? '' : `/${p}`;
}

export interface RequestPath {
  /** The URL alias inside the siteaccess, without view parameters: `""` is the front page. */
  alias: string;
  /** `(offset)/10` and the like, as the kernel reads them. */
  viewParameters: Record<string, string>;
}

/**
 * Splits a request path into the URL alias inside the siteaccess and its view parameters. Returns null when the path
 * is not inside the prefix.
 */
export function parseRequestPath(pathname: string, prefix: string): RequestPath | null {
  let path = pathname;
  if (prefix !== '') {
    if (path !== prefix && !path.startsWith(`${prefix}/`)) return null;
    path = path.slice(prefix.length);
  }
  const segments = path.split('/').filter((s) => s !== '').map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });
  const alias: string[] = [];
  const viewParameters: Record<string, string> = {};
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i] ?? '';
    const vp = /^\(([A-Za-z0-9_-]+)\)$/.exec(s);
    if (vp && vp[1]) {
      viewParameters[vp[1]] = segments[i + 1] ?? '';
      i++;
    } else if (Object.keys(viewParameters).length === 0) {
      alias.push(s);
    }
  }
  return { alias: alias.join('/'), viewParameters };
}

/** The address of a URL alias in the siteaccess, as media's `|ezurl` writes it: `/react/fitness`, `/react` for the root. */
export function aliasHref(prefix: string, alias: string): string {
  const a = alias.replace(/^\/+|\/+$/g, '');
  if (a === '') return prefix === '' ? '/' : prefix;
  return `${prefix}/${a}`;
}

/**
 * A link given as a path inside the site (`/content/search`, `/user/login`) in the siteaccess; full URLs and links
 * into another siteaccess (a path whose first segment is not ours but names one, which the caller decides) stay.
 */
export function siteHref(prefix: string, path: string): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith('//') || path.startsWith('#')) return path;
  return aliasHref(prefix, path);
}

/**
 * Rich text from the API links the main siteaccess with absolute addresses; media in this siteaccess links them inside
 * it (`/react/...`). Static files (/var, /extension, /design, /share) stay outside the prefix.
 */
export function localizeHtml(html: string, origin: string, prefix: string): string {
  const o = origin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return html.replace(new RegExp(`(href|src)="(?:${o})?(/(?!/)[^"]*)"`, 'g'), (_m, attr: string, path: string) => {
    if (/^\/(var|extension|design|share)\//.test(path)) return `${attr}="${path}"`;
    if (prefix !== '' && (path === prefix || path.startsWith(`${prefix}/`))) return `${attr}="${path}"`;
    return `${attr}="${prefix}${path === '/' && prefix !== '' ? '' : path}"`;
  });
}

/** Makes an absolute address of the site relative (`https://host/var/...` -> `/var/...`). */
export function stripOrigin(url: string, origin: string): string {
  return url.startsWith(`${origin}/`) ? url.slice(origin.length) : url;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `2018-08-22T01:49:00-07:00` -> `{ iso: '2018-08-22', text: '22 Aug 2018' }`, in the site's own time zone (the offset given). */
export function formatDate(value: string | null | undefined): { iso: string; text: string } | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m || !m[1] || !m[2] || !m[3]) return null;
  const month = MONTHS[Number(m[2]) - 1];
  if (!month) return null;
  return { iso: `${m[1]}-${m[2]}-${m[3]}`, text: `${Number(m[3])} ${month} ${m[1]}` };
}

/** Block parameters as media's block.tpl reads them: missing is empty, `null` is empty. */
export function param(parameters: Record<string, string>, name: string): string {
  return parameters[name] ?? '';
}

/** The classes of a block's wrapper div, exactly as media's explayouts/block/block.tpl builds them. */
export function blockClassName(definition: string, viewType: string, parameters: Record<string, string>): string {
  let whitespace = '';
  if (truthy(param(parameters, 'vertical_whitespace:enabled'))) {
    const top = param(parameters, 'vertical_whitespace:top') || 'none';
    const bottom = param(parameters, 'vertical_whitespace:bottom') || 'none';
    whitespace = ` whitespace-top-${top} whitespace-bottom-${bottom}`;
  }
  let extra = '';
  if (viewType === 'section') extra = ' section-title';
  if (viewType === 'section_centered') extra = ' section-title section-title-centered';
  if (viewType === 'title_centered') {
    extra = ' text-center';
    whitespace = '';
  }
  if (viewType === 'list_zigzag') extra = ' list-zigzag';
  if (viewType === 'list_accordion') extra = ' list-accordion';
  if (truthy(param(parameters, 'background_color:enabled')) && param(parameters, 'background_color:color') !== '') {
    extra += ` bg-color-${param(parameters, 'background_color:color')}`;
  }
  if (truthy(param(parameters, 'background_image:enabled')) && param(parameters, 'background_image:image') !== '') extra += ' with-bg-image';
  if (param(parameters, 'css_class') !== '') extra += ` ${param(parameters, 'css_class')}`;
  return `ngl-block ngl-${definition} ngl-vt-${viewType}${whitespace}${extra}`;
}

/** A template's truth: '', '0' and 'false' are false. */
export function truthy(value: string): boolean {
  return value !== '' && value !== '0' && value !== 'false';
}

/** `ng_blog_post` -> `ng-blog-post`, the class of an item view's article. */
export function classSlug(classIdentifier: string): string {
  return classIdentifier.replace(/_/g, '-');
}

/** `layout_2` -> `layout2` (media's `ristring('_','')`). */
export function layoutTypeClass(type: string): string {
  return type.replace(/_/g, '');
}

/** Escapes text for a `<script type="application/json">` body (no `</script>`, no HTML comment openers). */
export { extractThemeAssets } from './theme.js';

export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

/** PHP's urlencode(): spaces as +, and !'()*~ encoded as PHP does. */
export function phpUrlencode(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`).replace(/%20/g, '+');
}

export type ModuleKind = 'forgotpassword' | 'basket' | 'wishlist';

/** A page of a module that react_media draws itself: the kind of page and the last element of media's path (the title). */
export interface ModuleRoute {
  kind: ModuleKind;
  title: string;
  /** A page of a signed-in user only (never drawn without the visitor's session; see enabledModules) */
  personal?: true;
}

/**
 * The pages of modules the service renders, by their address in the siteaccess (no view parameters, no query string).
 * Only forms that need nothing from the visitor's session: user/login (a new passkey challenge every time it is
 * shown, the redirect address), user/register (the draft account of the session and its attribute ids),
 * content/search (class ids and order, sort orders) and the information collection forms (content attribute ids)
 * stay with the PHP design.
 */
const MODULE_PAGES: Record<string, ModuleRoute> = {
  'user/forgotpassword': { kind: 'forgotpassword', title: 'Forgot password' },
  // without a session there is no basket: media's empty basket (with one, the PHP page)
  'shop/basket': { kind: 'basket', title: 'Cart' },
  // a signed-in user's wish list (enabledModules shop/wishlist); everyone else gets the PHP page
  'shop/wishlist': { kind: 'wishlist', title: 'Wishlist', personal: true },
};

export function moduleRoute(alias: string): ModuleRoute | null {
  return Object.prototype.hasOwnProperty.call(MODULE_PAGES, alias) ? (MODULE_PAGES[alias] ?? null) : null;
}

/** A visitor with a session (signed in, or a session the kernel started): its forms need the kernel's form token. */
export function hasSession(cookie: string): boolean {
  return /(?:^|;\s*)(eZSESSID[^=]*|is_logged_in)=/.test(cookie);
}

/** The kernel's signed-in marker: such a visitor's forms need the session's form token, which only PHP writes. */
export function isSignedIn(cookie: string): boolean {
  return /(?:^|;\s*)is_logged_in=true(?:;|$)/.test(cookie);
}

/** An amount as media's `|l10n( 'currency' )` writes it for the site's language ("$1,234.50"); empty for none. */
export function formatMoney(amount: number | null | undefined, currency: string, language: string): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '';
  try {
    return new Intl.NumberFormat(language, { style: 'currency', currency: currency || 'USD' }).format(amount);
  } catch {
    return amount.toFixed(2);
  }
}

/** A basket line of commerce.basket.get (CommerceLine), as far as media's basket shows it. */
export interface ApiBasketLine {
  id: number;
  nodeId: number | null;
  name: string;
  count: number;
  unitIncVat: number | null;
  vatPercent: number | null;
  discountPercent: number | null;
  totalIncVat: number | null;
  totalExVat: number | null;
  options: { name: string; value: string; additionalPrice: number | null }[];
}

/** commerce.basket.get (CommerceBasket), as far as media's basket shows it. */
export interface ApiBasket {
  currency: string;
  vatKnown: boolean;
  lines: ApiBasketLine[];
  totals: { totalIncVat: number | null; totalExVat: number | null; shippingIncVat: number | null; shippingExVat: number | null };
}

/** media's basket (shop/basket.tpl) as text: every amount formatted, the VAT as the template writes it. */
export interface BasketView {
  vatKnown: boolean;
  lines: {
    id: number;
    href: string;
    name: string;
    count: number;
    vat: string;
    priceIncVat: string;
    discount: string;
    totalExVat: string;
    totalIncVat: string;
    options: { name: string; value: string; price: string }[];
  }[];
  subtotalExVat: string;
  subtotalIncVat: string;
}

function percent(n: number | null): string {
  return n === null ? '0' : String(Math.round(n * 100) / 100);
}

/** The view of a basket, or null when the page needs what the API does not give (a shipping line: its handler's link). */
export function basketView(basket: ApiBasket, prefix: string, language: string): BasketView | null {
  if (basket.totals.shippingIncVat !== null) return null;
  const money = (n: number | null) => formatMoney(n, basket.currency, language);
  return {
    vatKnown: basket.vatKnown,
    lines: basket.lines.map((l) => ({
      id: l.id,
      href: aliasHref(prefix, `content/view/full/${l.nodeId ?? 0}`),
      name: l.name,
      count: l.count,
      // ne( vat_value, -1 ): the VAT of a line is unknown until the buyer's country is
      vat: l.vatPercent === null || l.vatPercent === -1 ? 'Unknown' : `${percent(l.vatPercent)} %`,
      priceIncVat: money(l.unitIncVat),
      discount: `${percent(l.discountPercent)}%`,
      totalExVat: money(l.totalExVat),
      totalIncVat: money(l.totalIncVat),
      options: l.options.map((o) => ({ name: o.name, value: o.value, price: money(o.additionalPrice) })),
    })),
    subtotalExVat: money(basket.totals.totalExVat),
    subtotalIncVat: money(basket.totals.totalIncVat),
  };
}

/** The page modules switched on in site.config.json (enabledModules), e.g. shop/basket for the session's basket. */
export function moduleEnabled(enabled: readonly string[] | undefined, module: string): boolean {
  return Array.isArray(enabled) && enabled.includes(module);
}

/** commerce.wishlist.get (CommerceWishlist), as far as media's wish list shows it. */
export interface ApiWishlist {
  items: { id: number; nodeId: number | null; name: string; count: number; options: { name: string; value: string; additionalPrice: number | null }[] }[];
}

/** media's wish list (shop/wishlist.tpl) as text. */
export interface WishlistView {
  items: { id: number; href: string; name: string; count: number; options: string[] }[];
}

/** The view of a wish list; an option shows its price only when it has one ({if $option.price|ne( 0 )}). */
export function wishlistView(list: ApiWishlist, prefix: string, currency: string, language: string): WishlistView {
  return {
    items: list.items.map((it) => ({
      id: it.id,
      href: aliasHref(prefix, `content/view/full/${it.nodeId ?? 0}`),
      name: it.name,
      count: it.count,
      options: it.options.map((o) => `${o.name}: ${o.value}${o.additionalPrice ? ` (${formatMoney(o.additionalPrice, currency, language)})` : ''}`),
    })),
  };
}
