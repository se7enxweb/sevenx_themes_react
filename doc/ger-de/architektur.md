# Architektur und Entwicklung

## Die Teile

- **Das Design `react_media`** (`design/react_media`): absichtlich leer. Ein Siteaccess nennt es vor `media`; jedes
  Template, Stylesheet, Bild und jede Schrift kommt so aus media, und media ist der Rückfall für jede Seite.
- **Der SSR-Dienst** (`ssr/`): TypeScript (strict), React 19, mit Vite gebaut zu einer Datei je Einstieg
  (`dist/server.js`, `dist/lib.js`) und dem Browser-Paket (`dist/client/assets/`). Daten kommen nur aus der
  GraphQL-API von Exponential über `@exponentialcms/client` und `@exponentialcms/layouts`.
- **Der Befehl** `exp:react:parity` (`bin/php/reactparity.php`, `classes/expreactparitydom.php`).

## Ein Request

1. `parseRequestPath()` trennt die Adresse in den URL-Alias im Siteaccess und seine View-Parameter.
2. `loadPage()` liest Knoten, Menüs und Site-Info in einer Abfrage und das Layout der Seite (Zonen, Blöcke und ihre
   Einträge; Kopf und Fuß des geteilten Layouts über die Zonenverknüpfung) in einer zweiten. Eine Seite, deren
   Klasse keine Komponente hat, wird abgelehnt, sobald der Knoten bekannt ist.
3. `Document` rendert das ganze HTML-Dokument: den Kopf von media (die Stylesheets, die media verlinkt, gelesen aus
   dem Kopf der media-Seite), die Zonen und Blöcke des Layouts mit dem Markup von media, die Cookie-Steuerung und die
   Daten für die Hydration.
4. Im Browser hydriert `client.tsx` das Dokument; interaktive Teile (Hauptmenü, Farbmodus, Suche, Benutzermenü,
   Sushi-Bar, Cookie-Steuerung) arbeiten mit React. Ohne JavaScript ist die Seite vollständig.

## Die Templates von media abbilden

Eine Komponente je media-Template, mit den Klassen und dem Markup von media:

| media | react_media |
|---|---|
| `pagelayout.tpl`, `pagelayout/header*.tpl`, `footer.tpl`, `cookie_control.tpl` | `src/Document.tsx`, `src/pagelayout/*` |
| `explayouts/layout.tpl`, `zone.tpl`, `block/*.tpl` | `src/explayouts/Layout.tsx` |
| `content/views/<view>/<class>.tpl` (Eintragsansichten) | `src/content/views.tsx` |
| `node/view/full/full_<class>.tpl` | `src/content/full.tsx` (`FULL_VIEWS`) |
| `full_ng_contact_form.tpl`, `content/views/payload/ng_contact_form.tpl`, `content/datatype/collect/*.tpl` | `src/content/ContactForm.tsx`: sendet an `content/action` des Kernels mit den Feldnamen von media (IDs aus `Content.formFields` der API), per `fetch()` wie das Formular-Skript von media, als normales Absenden, wenn der Request Shield seine Browserprüfung verlangt, und ohne JavaScript |

Einen Seitentyp portieren: seine Felder in die Abfrage in `src/data.ts`, seine Komponente in `FULL_VIEWS`,
`npm run build`, mit `exp:react:parity` vergleichen, dann ausliefern.

## Entwickeln

```bash
cd ssr
npm run deps
npm run typecheck && npm test && npm run build
EXP_SSR_LISTEN=127.0.0.1:7399 EXP_SSR_SITE_URL=https://www.example.com EXP_SSR_PATH_PREFIX=/react node dist/server.js
curl -s http://127.0.0.1:7399/react/ | head
```

Die CI der Erweiterung prüft das PHP auf jeder Version, die composer.json zulässt, die Versions- und
Lizenzangaben, und typprüft, testet und baut den Dienst auf Node.js 22 und 24.
