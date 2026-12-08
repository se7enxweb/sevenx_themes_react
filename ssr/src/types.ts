/** The data of one page: everything the components render, serializable, sent to the browser for hydration. */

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
  /**
   * type: the video_type selection's text ('' when none); poster: the poster's i480; thumb: the preview image media's
   * video_thumbnail() would write (stored copy, shipped copy, else the placeholder).
   */
  video: { type: string; identifier: string; poster: string | null; thumb?: string } | null;
  /** The first image child's i480 of a gallery (standard/ng_gallery.tpl). */
  galleryImage: ImageData | null;
  /** The keyword of the main topic (overlay/ng_video.tpl). */
  topic: string | null;
}

export interface BlockData {
  id: number;
  definition: string;
  viewType: string;
  itemViewType: string;
  placeholder: string | null;
  /** manual, dynamic (a query) or null (a block without a collection). */
  collectionType: 'manual' | 'dynamic' | null;
  /** All items of the collection (paging); null when the API does not give it. */
  total: number | null;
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
  /** ng_gallery: the slides of its swiper (image children, i1320). */
  gallery: { src: string; alt: string }[];
  /** ng_category: its children (first page), as the category shows them. */
  children: Item[];
  childrenTotal: number;
  pageSize: number;
  childView: string;
  columns: string;
  /** ng_contact_form: the form (content/views/payload/ng_contact_form.tpl). */
  form?: ContactFormData | null;
}

/** An input of a form: a field of the content as `formFields(all: true)` of the API gives it. */
export interface FormInput {
  identifier: string;
  attributeId: number;
  name: string;
  datatype: string;
  required: boolean;
  rows: number | null;
  value: string;
  checked: boolean;
}

/** What full_ng_contact_form.tpl and the payload ng_contact_form.tpl print. */
export interface ContactFormData {
  /** The title field (the page title; else the content's name). */
  title: string | null;
  /** `<siteaccess>/content/action` */
  action: string;
  nodeId: number;
  objectId: number;
  /** The full intro and the body as media prints them: the stored text without tags (HTML). */
  introText: string | null;
  bodyText: string | null;
  /** sender_first_name, sender_last_name, sender_email, sender_message: those the class has. */
  senders: FormInput[];
  /** The hidden field named by honeypot_field_name, posted under the id of honeypot_field_name itself. */
  honeypot: { name: string; label: string; attributeId: number } | null;
  /** The consent checkboxes and their labels (HTML). */
  gdpr: { input: FormInput; labelHtml: string } | null;
  newsletter: { input: FormInput; labelHtml: string } | null;
  /** The referer collector: its attribute id and the value media writes (the page's address in quotes). */
  referer: { attributeId: number; value: string } | null;
}

export interface PageData {
  /** The siteaccess's path prefix, `/react`; every internal link starts with it. */
  prefix: string;
  /** The page's own address in the siteaccess. */
  href: string;
  siteName: string;
  language: string;
  /** introHtml: the full intro of a topic (content/parts/topic_header.tpl). */
  node: { locationId: number; contentId: number; name: string; classIdentifier: string; pathArray: number[]; introHtml?: string | null };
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
