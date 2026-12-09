# Annahmen und Grenzen

> Stufe: Fortgeschritten · [Alle Leitfäden](index.md)

Eine ehrliche Liste dessen, was react_media über die Site annimmt und was es noch nicht kann, Stand Version 0.0.1.4.
Alles, was hier nicht als React aufgeführt ist, liefert das PHP-Design media aus. Die Site ist also immer vollständig;
offen ist nur, welche Seiten React beantwortet.

## Annahmen

- **Das Design media ist installiert.** `design/react_media` ist leer; Templates, Stylesheets, Bilder und Schriften
  kommen aus `sevenx_themes_media`. Der Dienst liest sogar den Seitenkopf von media (mit `X-Exp-SSR: off`, alle fünf
  Minuten), um genau die Stylesheets von media zu verlinken. Ohne media gibt es nichts, worauf zurückgefallen werden
  kann.
- **Das Inhaltsmodell ist das von media.** Die Abfragen in `ssr/src/data.ts` nennen Klassen und Felder von media
  (`ng_article`, `full_intro`, `teaser_image`, Bildaliase `i1320`, `i480`, `i400`, `i320`, `i160` ...). Ein anderes
  Inhaltsmodell braucht eigene Abfragen. Felder, die manchen Installationen fehlen (`teaser_intro`,
  `sponsored_content_disclosure`), werden getrennt abgefragt; fehlen sie, scheitert die Seite nicht.
- **Menüs kommen aus der INI.** `ssr/site.config.json` enthält die Menüs und Site-Infos, die `menu.ini [SiteInfo]`
  für media liefert, geschrieben von `exp:react:config`. Nach jeder Menüänderung erneut ausführen.
- **Ein Dienst je Siteaccess.** Ein Dienst rendert einen Siteaccess (`EXP_SSR_SITEACCESS`) unter einem Präfix.
- **Ein Webserver davor**, der `GET`/`HEAD` an Node schickt und alles andere sowie jede abgelehnte Seite an PHP (vcc,
  das Node-Modul von Velocity oder der nginx-Ausschnitt in `ssr/systemd/README.md`).
- **Anonyme Daten.** Die API wird anonym gelesen (oder mit öffentlichem Lese-Key). Seiten zeigen nur öffentliche
  Inhalte.

## Seitentypen: heute React, sonst PHP

| Seite | Gerendert von | Wo |
|---|---|---|
| Startseite (`ng_frontpage`), Landingpages (`ng_landing_page`), Themen (`ng_topic`) | React, wenn jeder Block portiert ist | `LAYOUT_PAGES` |
| Artikel, Blogbeitrag, Nachricht (`ng_article`, `ng_blog_post`, `ng_news`) | React | `FULL_VIEWS` |
| Kategorie (`ng_category`), Rezept (`ng_recipe`), Galerie (`ng_gallery`) | React | `FULL_VIEWS` |
| Autor (`ng_person`) | React antwortet mit der Weiterleitung von media zur Site-Wurzel | `REDIRECT_TO_ROOT` |
| Sitemap eines Knotens (`content/view/sitemap/<id>`) | React (eingeschaltet) | `enabledModules` |
| Tag-Cloud (`content/view/tagcloud/<id>`) | React, wenn eingeschaltet und die API `tagCloud` kennt; in der Demo aus | `enabledModules` |
| Passwort vergessen (`user/forgotpassword`) | React, wenn eingeschaltet; in der Demo aus | `enabledModules` |
| Videoseiten, Kontaktformulare (`ng_contact_form`), jede andere Klasse | PHP | |
| Anmeldung (`user/login`), Registrierung (`user/register`), Profil (`user/edit`) | React, wenn eingeschaltet, je Session (siehe [Anmeldung und Sessions](anmeldung-und-sessions.md)) | `enabledModules` |
| Warenkorb (`shop/basket`, `shop/cart`), Wunschliste, Kasse (`shop/userregister`, `confirmorder`, `checkout`, `orderview`) | React für die Sitzung, jeweils wenn eingeschaltet | `enabledModules` |
| Tag-Seiten, die übrigen Shop-Seiten (Bestellliste, Belege) | PHP | |
| Jede Seite mit View-Parametern (`(offset)/12`) oder Query-String | PHP | |
| Eine Seite, deren Layout einen nicht portierten Block enthält | PHP | `RENDERED_BLOCKS` |

Blöcke, die React rendert: `tpl_block`, `title`, `rich_text`, `column`, `two_columns`, `full_view`, `button`, `list`
(View-Typen `list`, `grid`, `grid_featured`, `mini`, `list_zigzag`, `list_accordion` oder keiner), `gallery`
(`sushi_bar`, `slider`, `thumb_gallery`, `grid_gallery`) und `product_highlight`. Eine dynamische
Collection ohne Gesamtzahl (ein älterer Kernel ohne `LayoutBlock.totalCount`), die leer oder seitenweise ist, schickt
die Seite ebenfalls an PHP.

Auch die Komponenten-Blöcke werden gerendert: `exp_component_hero` (Stile 1-3), `_lead` (1-2), `_quote` (1), `_logos`
(1-2), `_features` (1-7) und `_about` (1-5); siehe [Layouts und Blöcke](layouts-und-bloecke.md#die-komponenten-blöcke).

## Parität ist die Schranke, und sie steht noch nicht bei 100 %

Ein Seitentyp wird eingeschaltet, wenn er media sehr nahe kommt, nicht wenn er perfekt ist. Die Untergrenze des
Paritäts-Workflows liegt bei 96 % des normalisierten Body-DOM; die bekannten Unterschiede stehen je Seite im Log
(`srcset` und `sizes` der Eintragsbilder, die Links zur Cookie-Richtlinie, der Link des Hauptthemas eines Artikels und
die Anker seines Inhaltsverzeichnisses). Ziel sind 99,9 %.

## Formulare

React zeichnet nur Formulare, die nichts aus einer Session brauchen; sie senden mit den Feldnamen von media an den
Kernel, jede Antwort ist also eine PHP-Seite. Besucher mit Session-Cookie bekommen sie von PHP, deren Formulare das
Formular-Token der Session tragen. Anmeldung, Registrierung und Profil sind die Ausnahme: React zeichnet sie aus dem
Session-Endpunkt des Kernels mit dem eigenen Cookie des Besuchers, sie tragen also das Formular-Token der Session
(siehe [Anmeldung und Sessions](anmeldung-und-sessions.md)). Siehe [Formulare](formulare.md).

## Shop und Warenkorb der Session

Der Warenkorb-Link im Kopf nutzt `basketViewName` (`/shop/cart` in der Demo). Warenkorb (unter `shop/basket` und dem
konfigurierten Namen), Wunschliste und die Schritte der Kasse werden für die Sitzung des Besuchers mit React gezeichnet,
jeweils in `enabledModules` eingeschaltet; ihre Formulare senden an den Kernel. Die Bezahlung selbst bleibt beim Kernel
und beim Zahlungsanbieter: Dessen Seiten zeichnet der Kernel, sie werden unverändert gezeigt. Siehe
[Architektur](architektur.md#die-kasse).

## Suche und Benutzerseiten

`content/search`, `user/forgotpassword`, `user/login`, `user/register` und `user/edit` sind React, wenn
`enabledModules` sie nennt; alle anderen `user/*`-Seiten sind PHP. Jedes Formular darauf sendet an den Kernel, jede
Antwort nach dem Absenden ist also eine PHP-Seite.

## Bearbeiten

Die Administration bleibt, wie sie ist. Direkt auf der Seite kann eine angemeldete Redakteurin Titel und Intro der
Seite (Artikel, Blogbeiträge, Kategorien) als Entwurf ändern und dann veröffentlichen. Alles andere, auch Layouts und
Blöcke, wird in der Administration bearbeitet. Siehe
[Inline-Bearbeitung für Entwickler](inline-bearbeitung-fuer-entwickler.md).

## Mehrsprachigkeit

Der Dienst hat keine i18n-Bibliothek. Jeder Siteaccess (jede Sprache) braucht einen eigenen Dienst mit eigener
`site.config.json` (`language`, `footerNotice`, übersetzt von `exp:react:config`). Die Texte in den Komponenten
(Button-Beschriftungen, „Skip to main content“, die Beschriftungen des Farbmodus) sind die englischen Texte von media,
fest im Code. Siehe [Mehrsprachigkeit](mehrsprachigkeit.md).

## Grenzen beim Caching

- Leeren markiert Seiten als veraltet; bis das Vorwärmen sie neu rendert, wird die alte Kopie ausgeliefert. Mit Webhook
  erreichen Veröffentlichungen Besucher binnen Sekunden, sonst nach Ablauf der TTL des API-Cache (60 s) plus einem
  Rendering.
- Der Seiten-Cache gilt je Prozess und je Knoten; bei mehreren Knoten jeden Knoten leeren (ein Webhook-Endpunkt je
  Knoten).
- `EXP_SSR_CACHE_STALE` und `EXP_SSR_RENDER_WAIT_MS` werden gelesen, wirken in diesem Build aber nicht: Eine veraltete
  Kopie wird in jedem Alter ausgeliefert.
- Angemeldete Besucher bekommen die gecachte anonyme Seite, markiert als `private, no-store`; persönliche Inhalte
  rendert React nicht.

## Performance-Budget

Ein erzwungenes Budget für Geschwindigkeit oder Barrierefreiheit gibt es noch nicht: Die Hilfe von
`exp:react:parity` führt „speed and accessibility budgets“ als kommend auf, sie sind also **geplant**. Vorhanden sind
`X-Exp-SSR-Cache` und die `ms` jeder Anfrage im Log, die Zähler in `GET /_ssr/health` und `MemoryMax=512M` in der
systemd-Unit. Siehe [Performance](performance.md).

## Weitere Grenzen

- Kein Streaming-SSR, kein Suspense auf dem Server, keine React Server Components: `renderToString` rendert die ganze
  Seite.
- Kein clientseitiges Routing: Jede Navigation lädt eine Seite.
- Der Dienst lauscht nur auf Loopback, außer mit `EXP_SSR_ALLOW_PUBLIC=1`.
- Es wird kein Dockerfile mitgeliefert; ein Beispiel steht unter [Auslieferung: Rezepte](auslieferung-rezepte.md).

## Siehe auch

- [Fortgeschrittene Theorie](konzepte-fortgeschritten.md)
- [Einen Seitentyp portieren](seitentyp-portieren.md)
- [Umschalten und vergleichen](umschalten-und-vergleichen.md)
- [FAQ](faq.md)
