# Layouts und Blöcke

> Stufe: Fortgeschritten · [Alle Leitfäden](index.md)

Exponential Layouts ist der Seitenbaukasten von Exponential: Die Redaktion ordnet **Blöcke** in den **Zonen** eines
**Layouts** an, und Regeln weisen einer Seite ein Layout zu. Diese Seite zeigt, wie react_media ein Layout über die
GraphQL-API liest und mit demselben Markup rendert wie die Templates `explayouts/*.tpl` von media.

## Das Modell in einem Bild

```text
layout (type layout_1 ... layout_4)
 ├─ zone "header"   ── verknüpft mit der Kopfzone des geteilten Layouts (Zonenverknüpfung)
 ├─ zone "main"     ── Blöcke: title, list (grid), rich_text, two_columns ...
 │                      └─ ein Container-Block (column, two_columns) hat Kindblöcke
 └─ zone "footer"   ── verknüpft mit der Fußzone des geteilten Layouts
```

- Ein **Block** hat eine `definition` (`list`, `title`, `button` ...), einen `viewType` (`grid`, `list`, `mini` ...),
  einen `itemViewType` für seine Einträge (`overlay`, `standard`, `line` ...), `parameters` (Zeichenketten) und bei
  Listen eine **Collection** von Einträgen: `manual` (von der Redaktion gewählt) oder `dynamic` (eine Abfrage).
- **Zonenverknüpfung**: Kopf und Fuß der meisten Seiten kommen aus einem geteilten Layout. Die API löst die
  Verknüpfung auf; der Dienst bekommt die Blöcke der geteilten Zone, als wären es die eigenen der Seite.

## Wie die Daten ankommen

`loadPage()` in `ssr/src/data.ts` ruft `fetchLayout()` aus `@exponentialcms/layouts` mit dem URL-Alias der Seite,
`depth: 3` und `ITEM_SELECTION` auf, den Feldern, die die Eintragsansichten von media lesen:

```ts
const layoutPromise = fetchLayout(totalsClient(client, totals), { urlAlias: alias }, { items: ITEM_SELECTION, depth: 3 });
```

`totalsClient()` ergänzt jeden Block der Abfrage um `totalCount` (`withBlockTotals()` in `ssr/src/lib.ts`); eine
seitenweise Liste weiß so, wie viele Seiten sie hat. Eine API, die das Feld ablehnt, bekommt fünf Minuten lang die
einfache Abfrage und wird dann erneut gefragt; ein Kernel-Update erreicht die Seiten so ohne Neustart.

`toBlock()` macht aus jedem `LayoutBlock` das serialisierbare `BlockData` aus `ssr/src/types.ts` (Parameter als
Zeichenketten, Einträge als `Item`, Kinder als `BlockData[]`).

## Wie gerendert wird

`ssr/src/explayouts/Layout.tsx` bildet die Templates nach:

| Template von media | Komponente |
|---|---|
| `explayouts/layout.tpl` | `Layout` (Kopfzonen, `<main>`, Fußzonen; `Layout4` für `layout_4`) |
| `explayouts/zone.tpl` | `Zone` (`<section class="zone zone-<identifier>">`) |
| `explayouts/block/block.tpl` | `Block` (Wrapper-Klassen aus `blockClassName()`, optionaler Container) |
| `block/title`, `button`, `list`, `gallery` ... | `Title`, `Button`, `List`, `SushiBar`, `TwoColumns`, `TplBlock` |

`BlockBody` verzweigt nach `block.definition`. Das umschließende `div` trägt genau die Klassen von media, etwa
`ngl-block ngl-list ngl-vt-grid whitespace-top-md`; die Stylesheets von media greifen also unverändert.

## Welche Blöcke React rendert

`RENDERED_BLOCKS` in `ssr/src/lib.ts` ist die Liste:

| Definition | View-Typen |
|---|---|
| `tpl_block`, `title`, `rich_text`, `column`, `two_columns`, `full_view`, `button` | alle |
| `list` | `''`, `list`, `grid`, `grid_featured`, `mini` |
| `gallery` | `sushi_bar` |

Jeder andere Block, in beliebiger Tiefe, lässt `layoutDeclineReason()` **die ganze Seite** an PHP media geben
(`X-Exp-SSR-Reason: block not ported: <definition>/<view>`). Abgelehnt wird außerdem:

- ein `full_view`-Block auf einer Seite, deren Klasse keine React-Vollansicht hat (`full view not ported`);
- eine dynamische Collection ohne Einträge und ohne Summe (`empty dynamic collection`): Eine API ohne den
  Seitenkontext kann keine Collection ausführen, die dem aktuellen Ort folgt;
- eine seitenweise dynamische Collection ohne ihre Summe (`paged collection without total`).

Eine Seite wird entweder vollständig so gerendert wie bei media oder gar nicht. Halbe React-Seiten gibt es nicht.

## Die Blöcke einer Seite prüfen

```bash
curl -sI https://www.example.com/react/fitness | grep -i '^x-exp-render'
# X-Exp-Render: react-ssr      von React gerendert
# X-Exp-Render: php-fallback   an PHP media übergeben
```

Den eigenen Grund des Dienstes direkt auf dem Knoten erfragen:
`curl -sI http://127.0.0.1:7390/react/fitness | grep -i x-exp-ssr-reason`.

## Siehe auch

- [Einen Block schreiben](block-schreiben.md)
- [Rich Text](rich-text.md)
- [GraphQL-Abfragen](graphql-abfragen.md)
- [Einen Seitentyp portieren](seitentyp-portieren.md)
- [Architektur](architektur.md)
