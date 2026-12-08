/**
 * The data of the blocks of media's showcase that the layout query's items do not carry (lib.ts showcaseQuery(),
 * toShowcaseItem()): one query for the items of those blocks, by location; nothing for a page without them.
 */

import type { ExponentialClient } from '@exponentialcms/client';
import { ShowcaseDeclined, showcaseItemDecline, showcaseQuery, showcaseView, toShowcaseItem, type ServiceConfig, type ShowcaseItem } from './lib.js';
import { getSiteConfig } from './siteconfig.js';
import type { BlockData, Item } from './types.js';
import { videoThumb, type Signer } from './videothumb.js';

export { ShowcaseDeclined };

type Raw = Record<string, unknown>;

function obj(v: unknown): Raw | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : null;
}

/** Items per query: about 135 of the API's complexity each (the image fields in several aliases), under its 1000. */
const SHOWCASE_ITEMS_PER_QUERY = 5;

/** Every block of the blocks, children included. */
function walk(blocks: readonly BlockData[]): BlockData[] {
  return blocks.flatMap((b) => [b, ...walk(b.children)]);
}

/**
 * Sets item.showcase on every item of the blocks above, from one query; a YouTube item of a gallery gets its preview
 * (video_thumbnail('youtube', identifier)) whatever its video type. Throws ShowcaseDeclined for a page media draws
 * with what is not ported here.
 */
export async function resolveShowcase(client: ExponentialClient, config: ServiceConfig, blocks: readonly BlockData[], sign?: Signer): Promise<void> {
  const mine = walk(blocks).filter((b) => showcaseView(b) !== null);
  if (mine.length === 0) return;
  for (const b of mine) {
    const why = showcaseItemDecline(showcaseView(b) ?? '', b.items.map((i) => i.classIdentifier));
    if (why) throw new ShowcaseDeclined(why);
    // product_highlight.tpl: another item view than product_card draws the items with another template
    if (b.definition === 'product_highlight' && !['', 'standard', 'product_card'].includes(b.itemViewType)) throw new ShowcaseDeclined(`block not ported: product_highlight item view ${b.itemViewType}`);
  }
  const items: Item[] = mine.flatMap((b) => b.items);
  const ids = [...new Set(items.map((i) => i.locationId))];
  if (ids.length === 0) return;
  const language = getSiteConfig().language || 'en-US';
  const products = mine.some((b) => b.definition === 'product_highlight');
  // the API refuses a query above its complexity limit (1000): a few items per query, all at once
  const chunks: number[][] = [];
  for (let i = 0; i < ids.length; i += SHOWCASE_ITEMS_PER_QUERY) chunks.push(ids.slice(i, i + SHOWCASE_ITEMS_PER_QUERY));
  const data: Raw = {};
  try {
    const answers = await Promise.all(chunks.map((c) => client.execute<Raw>(showcaseQuery(c, products))));
    for (const r of answers) Object.assign(data, obj(r.data) ?? {});
  } catch (e) {
    throw new ShowcaseDeclined(`showcase items: ${e instanceof Error ? e.message : String(e)}`);
  }
  const byId = new Map<number, ShowcaseItem>();
  for (const id of ids) {
    const raw = obj(data[`l${id}`]);
    if (!raw) throw new ShowcaseDeclined(`showcase item ${id}: not readable`);
    byId.set(id, toShowcaseItem(raw, config, language, getSiteConfig().siteaccesses ?? []));
  }
  const thumbs: Promise<void>[] = [];
  for (const it of items) {
    it.showcase = byId.get(it.locationId) ?? null;
    const v = it.video;
    if (v && v.identifier !== '' && v.thumb === undefined) thumbs.push(videoThumb(v.identifier, config.siteUrl, Date.now(), sign).then((t) => { v.thumb = t; }));
  }
  await Promise.all(thumbs);
}
