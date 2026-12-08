# Layouts and blocks

> Level: Intermediate · [All guides](index.md)

Exponential Layouts is the page builder of Exponential: editors arrange **blocks** in the **zones** of a **layout**,
and a layout is attached to a page by rules. This page shows how react_media reads a layout through the GraphQL API
and renders it with the same markup as media's `explayouts/*.tpl` templates.

## The model in one picture

```text
layout (type layout_1 ... layout_4)
 ├─ zone "header"   ── linked to the shared layout's header zone (zone linking)
 ├─ zone "main"     ── blocks: title, list (grid), rich_text, two_columns ...
 │                      └─ a container block (column, two_columns) has child blocks
 └─ zone "footer"   ── linked to the shared layout's footer zone
```

- A **block** has a `definition` (`list`, `title`, `button` ...), a `viewType` (`grid`, `list`, `mini` ...), an
  `itemViewType` for its items (`overlay`, `standard`, `line` ...), `parameters` (strings) and, for lists, a
  **collection** of items: `manual` (picked by an editor) or `dynamic` (a query).
- **Zone linking**: the header and footer of most pages come from a shared layout. The API resolves the link, so the
  service gets the blocks of the shared zone as if they were the page's own.

## How the data arrives

`loadPage()` in `ssr/src/data.ts` calls `fetchLayout()` of `@exponentialcms/layouts` with the page's URL alias,
`depth: 3` and `ITEM_SELECTION`, the fields media's item views read:

```ts
const layoutPromise = fetchLayout(totalsClient(client, totals), { urlAlias: alias }, { items: ITEM_SELECTION, depth: 3 });
```

`totalsClient()` adds `totalCount` to every block of the query (`withBlockTotals()` in `ssr/src/lib.ts`), so a paged
list knows how many pages it has. An API that refuses the field gets the plain query for five minutes, then is asked
again, so a kernel update reaches the pages without a restart.

`toBlock()` turns each `LayoutBlock` into the serializable `BlockData` of `ssr/src/types.ts` (parameters as strings,
items as `Item`, children as `BlockData[]`).

## How it is rendered

`ssr/src/explayouts/Layout.tsx` mirrors the templates:

| media template | component |
|---|---|
| `explayouts/layout.tpl` | `Layout` (header zones, `<main>`, footer zones; `Layout4` for `layout_4`) |
| `explayouts/zone.tpl` | `Zone` (`<section class="zone zone-<identifier>">`) |
| `explayouts/block/block.tpl` | `Block` (wrapper classes from `blockClassName()`, optional container) |
| `block/title`, `button`, `list`, `gallery` ... | `Title`, `Button`, `List`, `SushiBar`, `TwoColumns`, `TplBlock` |

`BlockBody` dispatches on `block.definition`. The wrapper `div` carries exactly media's classes, for example
`ngl-block ngl-list ngl-vt-grid whitespace-top-md`, so media's stylesheets apply unchanged.

## Which blocks React renders

`RENDERED_BLOCKS` in `ssr/src/lib.ts` is the list:

| definition | view types |
|---|---|
| `tpl_block`, `title`, `rich_text`, `column`, `two_columns`, `full_view`, `button` | all |
| `list` | `''`, `list`, `grid`, `grid_featured`, `mini` |
| `gallery` | `sushi_bar` |

Any other block, at any depth, makes `layoutDeclineReason()` hand **the whole page** to PHP media
(`X-Exp-SSR-Reason: block not ported: <definition>/<view>`). It also declines:

- a `full_view` block on a page whose class has no React full view (`full view not ported`);
- a dynamic collection with no items and no total (`empty dynamic collection`): an API without the page context
  cannot run a collection that follows the current location;
- a paged dynamic collection without its total (`paged collection without total`).

A page is either rendered completely as media renders it, or not at all. There is no half-React page.

## Check a page's blocks

```bash
curl -sI https://www.example.com/react/fitness | grep -i '^x-exp-render'
# X-Exp-Render: react-ssr      rendered by React
# X-Exp-Render: php-fallback   left to PHP media
```

To see the service's own reason, ask it directly on the node:
`curl -sI http://127.0.0.1:7390/react/fitness | grep -i x-exp-ssr-reason`.

## See also

- [Writing a block](writing-a-block.md)
- [Rich text](rich-text.md)
- [GraphQL queries](graphql-queries.md)
- [Migrating a page type](migrating-a-page-type.md)
- [Architecture](architecture.md)
