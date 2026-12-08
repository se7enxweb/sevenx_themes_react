/** The data of one page: everything the components render, serializable, sent to the browser for hydration. */

import type { BasketView, WishlistView } from './lib.js';

export interface ImageData {
  src: string;
  alt: string;
  width: number | null;
  height: number | null;
  /** `i320 320w, i400 400w, i480 480w`, as media's content/parts/item_image.tpl writes it; empty without. */
  srcset: string;
}

export interface Person {
  name: string;
  href: string;
}

/** One content item of a block's collection, with the fields media's item views read. */
export interface Item {
  contentId: number;
  locationId: number;
  classIdentifier: string;
  name: string;
  href: string;
  authors: Person[];
  /** `2018-08-22` and `22 Aug 2018`, from publish_date. */
  date: { iso: string; text: string } | null;
  image: ImageData | null;
  imageMini: ImageData | null;
  imageLine: ImageData | null;
  preparationTime: number | null;
  servingCalories: number | null;
  introHtml: string | null;
  htmlCode: string | null;
  link: string | null;
  /** thumb: the preview image media's video_thumbnail() would write (stored copy, shipped copy, else the placeholder). */
  video: { type: string; identifier: string; thumb?: string } | null;
}

export interface BlockData {
  id: number;
  definition: string;
  viewType: string;
  itemViewType: string;
  placeholder: string | null;
  parameters: Record<string, string>;
  items: Item[];
  children: BlockData[];
}

export interface ZoneData {
  identifier: string;
  blocks: BlockData[];
}

export interface MenuItem {
  id: number;
  name: string;
  href: string;
  active: boolean;
}

export interface FullData {
  classIdentifier: string;
  classSlug: string;
  title: string;
  mainTopic: { name: string; href: string } | null;
  authors: Person[];
  date: { iso: string; text: string } | null;
  image: { src: string; alt: string } | null;
  introHtml: string | null;
  bodyHtml: string | null;
  tags: { name: string; href: string }[];
  /** The page's absolute address, for the share buttons. */
  shareUrl: string;
  /** ng_recipe: the nutrition box (content/parts/full_recipe_info.tpl); null fields are empty. */
  recipe: { calories: number | null; fat: number | null; carbs: number | null; protein: number | null; preparationTime: number | null } | null;
  /** ng_category: its children (first page), as the category shows them. */
  children: Item[];
  childrenTotal: number;
  pageSize: number;
  childView: string;
  columns: string;
}

export interface PageData {
  /** The siteaccess's path prefix, `/react`; every internal link starts with it. */
  prefix: string;
  /** The page's own address in the siteaccess. */
  href: string;
  siteName: string;
  language: string;
  node: { locationId: number; contentId: number; name: string; classIdentifier: string; pathArray: number[] };
  layoutType: string;
  /** layout.tpl's hidden page description: the first of description, teaser_intro and intro that has content. */
  descriptionHtml: string | null;
  /** Site root first, the page last (no link). Empty on the site root. */
  breadcrumb: Person[];
  full: FullData | null;
  zones: ZoneData[];
  mainMenu: MenuItem[];
  footerMenu: MenuItem[];
  footerLinks: MenuItem[];
  social: { facebook: string | null; twitter: string | null; instagram: string | null; linkedin: string | null };
  cookiePolicyHref: string;
  footerNotice: string;
  /** A page of a module (lib.ts moduleRoute), drawn without a layout; null for content. */
  module: { kind: 'forgotpassword' | 'basket' | 'wishlist'; title: string; basket?: BasketView | null; wishlist?: WishlistView | null } | null;
  /**
   * The session's form token (a signed-in visitor's page of the session): every POST form carries it as ezxform_token,
   * as the kernel's ezformtoken writes it into the PHP page. Absent on every page that is cached.
   */
  formToken?: string | null;
}

/** What only the server renders (the head and the end of the body); never hydrated. */
export interface DocumentData {
  title: string;
  description: string;
  canonical: string;
  siteUrl: string;
  stylesheets: string[];
  headScripts: string[];
  clientScript: string | null;
}
