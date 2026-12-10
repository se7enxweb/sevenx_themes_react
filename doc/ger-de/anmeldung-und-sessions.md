# Anmeldung und Sessions

> Stufe: Fortgeschritten · [Alle Leitfäden](index.md)

React-Tutorials fügen meist ein JWT, einen Auth-Context und geschützte Routen hinzu. react_media hat nichts davon:
Anmeldung, Sessions und Rechte bleiben beim Kernel von Exponential, und der SSR-Dienst rendert nur öffentliche Inhalte.
Diese Seite erklärt das Modell und seine Folgen.

## Der Dienst ist anonym

Der SSR-Dienst liest die GraphQL-API ohne die Identität eines Besuchers. Optional sendet er einen öffentlichen
Leseschlüssel (`EXP_SSR_API_KEY`); das ändert nur das Ratenlimit, auf das er angerechnet wird, nicht, was er lesen
darf. Jede gerenderte Seite zeigt daher, was ein anonymer Besucher sehen darf, und kann gecacht und geteilt werden.

Den Schlüssel mit einem Befehl anlegen (ohne `--apply` ein Probelauf):

```bash
./console exp:graphql:public-key --siteaccess=react --apply
```

Er legt eine reine Leserolle, eine Gruppe und einen Benutzer an und zeigt den Schlüssel einmal. Er gehört in die
Umgebung des Dienstes, nie in ein Repository oder das Browser-Bundle.

## Angemeldete Besucher

Der Kernel meldet Menschen an. React zeichnet sein Anmeldeformular (`user/login`), das Formular sendet aber genau wie
das von media an den Kernel, und jede Antwort nach dem Absenden (ein falsches Passwort, der zweite Anmeldeschritt, die
Weiterleitung) ist die PHP-Seite. Danach sendet der Browser das Session-Cookie mit jedem Request:

- **Inhaltsseiten** kommen aus einem Cache, den sich alle Besucher teilen, und werden nur für Besucher gezeichnet,
  die **nicht angemeldet** sind. Ein angemeldeter Besucher (das Cookie `is_logged_in=true` des Kernels) bekommt
  sofort die PHP-Seite (`X-Exp-SSR-Reason: signed in`): den Kopf mit seinen eigenen Links und der Abmeldung, und was
  er lesen darf. Für eine solche Anfrage wird keine API gefragt und nichts behalten: Eine Seite, die für einen
  Besucher gezeichnet wurde, geht nie an einen anderen. Ein Besucher mit anonymer Session (ein `eZSESSID...`-Cookie
  ohne Anmeldung, etwa ein Warenkorb) bekommt weiter die Seite aus dem Cache, mit `Cache-Control: private, no-store`.
  Seiten für Besucher ohne Session tragen `Vary: Cookie`, damit ein Browser seine Kopie nach einer Anmeldung nicht
  wiederverwendet.
- **Im Browser** vergleicht das Skript beim Hydrieren die Seite mit dem Besucher (`drawnForOtherVisitor()` in
  `ssr/src/lib.ts`): Eine Seite ohne Konto in einem angemeldeten Browser oder eine Seite mit Konto nach der Abmeldung
  (eine Kopie aus dem Browser-Cache oder dem Back-Forward-Cache) wird einmal neu geladen, und der Dienst gibt sie an
  PHP. Höchstens einmal pro Adresse und halber Minute, damit ein Cache mit der alten Kopie keine Schleife erzeugt.
- **Redakteure** (die Redaktionsleiste, expwt) bekommen überall PHP. Auf den Inhaltsseiten sind sie angemeldet, PHP
  antwortet also sofort ohne Prüfung; auf den Session-Seiten startet die Prüfung (`accountForms.profile`) im
  Hintergrund, und die Anfrage geht sofort an PHP (`editor sidebar: pending`), bis ihre Antwort gemerkt ist. Keine
  Anfrage wartet darauf. Die Endpunkte des Kernels unter dem Präfix (`graphql/`, `api/`, `expwt/` ...) gehen vor jeder
  Session-Prüfung an PHP (`not a page`), so wartet auch kein Aufruf der Prüfung selbst.
- **Das Formular „Passwort vergessen“ und die Suchseite** gehen für Besucher mit Session an PHP
  (`X-Exp-SSR-Reason: session form`): Das Formular trägt das Token der Session, und die Treffer folgen den
  Leserechten des Besuchers.
- **Seiten, die für eine Sitzung gezeichnet werden** (`SESSION_KINDS` in `ssr/src/lib.ts`): der Warenkorb, die
  Merkliste eines angemeldeten Benutzers, `user/login`, `user/register` und `user/edit`.
  `renderSession()` in `ssr/src/server.ts` liest sie von `<prefix>/graphql/query` **mit dem eigenen Cookie des
  Besuchers** (der Aufruf trägt die Eigenanfrage-Signatur des Dienstes), schreibt das Formular-Token der Session in
  jedes POST-Formular, gibt das `Set-Cookie` des Kernels weiter und antwortet mit `private, no-store`, nie gecacht.
  Ein Besucher, zu dem die Seite nicht passt (angemeldet auf der Anmeldeseite, nicht angemeldet auf Profil oder
  Merkliste), bekommt PHP (`signed in`, `not signed in`, `no session yet`).
- `hasSession()` in `ssr/src/lib.ts` entscheidet: ein Cookie namens `eZSESSID...` oder `is_logged_in`.

## Anmelde-, Registrierungs- und Profilseite

`user/login`, `user/register` und `user/edit` werden für eine Session gezeichnet (`SESSION_KINDS` in `ssr/src/lib.ts`),
wenn `enabledModules` sie nennt. `renderSession()` in `ssr/src/server.ts` fragt den Session-Endpunkt des Kernels
(`accountForms`, ein POST an `<prefix>/graphql/query`) mit dem eigenen Cookie des Besuchers; die Seite trägt so das
Formular-Token, die Passkey-Challenge und den Kontoentwurf dieser Session und gibt das `Set-Cookie` des Kernels an den
Browser weiter. Diese Seiten werden nie zwischengespeichert (`Cache-Control: private, no-store`,
`X-Exp-SSR-Cache: BYPASS`).

| Seite | React zeichnet sie für | PHP zeichnet sie für (`X-Exp-SSR-Reason`) |
|---|---|---|
| `user/login` | Besucher, die nicht angemeldet sind, mit oder ohne Session | angemeldete Besucher (`signed in`) |
| `user/register` | Besucher mit Session, die nicht angemeldet sind | noch keine Session (`no session yet`: die Cookie-Prüfung von PHP läuft zuerst), angemeldete Besucher (`signed in`) |
| `user/edit` | angemeldete Besucher (das Profil ohne Benutzer-ID in der Adresse), wenn eingeschaltet | nicht angemeldete Besucher (`not signed in`), `user/edit/<id>`, und alle Besucher, solange es aus ist |

Jedes Formular sendet mit den Feldnamen von media an den Kernel. Request Shield, Formular-Token und der zweite
Anmeldeschritt (Zwei-Faktor-Authentifizierung nur im Webformular) bleiben beim Kernel: React beantwortet nie einen POST.

Für eine angemeldete Session lehnt die Formular-Token-Prüfung des Kernels (ezformtoken) einen POST ohne das Token der
Session ab. Der Dienst liest das Token deshalb zuerst mit dem Cookie des Besuchers von `<prefix>/graphql/token` (Kernel
6.0.15) und sendet es in `X-CSRF-Token`. Ein Kernel ohne diese View antwortet mit 404, und die Seite geht an PHP
(`X-Exp-SSR-Reason: form token 404`).

## Redakteure

`ssr/src/client.tsx` lädt den Editor-Chunk nur, wenn das Cookie `is_logged_in=true` des Kernels vorhanden ist. Der
Editor arbeitet dann mit der eigenen Session:

1. Er holt dieselbe Seite von PHP (`X-Exp-SSR: off`) und liest `<meta name="csrf-token">`.
2. Er ruft `<prefix>/graphql/query` mit `credentials: 'include'` und dem Header `X-CSRF-Token` auf.
3. Er fragt `{ currentUser { anonymous } }` ab und hört auf, wenn die Session anonym ist.

Auf der Seite liegt kein Schlüssel; der Kernel prüft jeden Schreibzugriff gegen die Richtlinien des Redakteurs. Siehe
[Inline-Bearbeitung für Entwickler](inline-bearbeitung-fuer-entwickler.md).

## Persönliche Inhalte

Gecachte Seiten enthalten keine: kein „Hallo, Name“, keine Warenkorb-Anzahl. Persönliche Inhalte gibt es nur auf den
Seiten, die für eine Sitzung gezeichnet werden (oben): der Warenkorb der Session, die Merkliste und das Profil mit dem
Benutzermenü im Kopf (`page.account`). Das Benutzermenü im Kopf verlinkt `user/login`, `user/register` und die
Warenkorbseite; alle drei werden je Session gezeichnet (siehe oben) und nie gecacht.

## Im eigenen Fork

- Persönliche Daten nach der Hydration im Browser mit der Session des Besuchers laden (siehe
  [Hooks und API-Daten](hooks-und-api-daten.md)), nie in `loadPage()`.
- Keine Auth-Schicht in Node einbauen: Die Richtlinien des Kernels gelten schon für jeden API-Aufruf, und ein zweites
  System widerspricht ihnen früher oder später.
- Muss eine Seite für Angemeldete anders aussehen, sie an PHP geben (ablehnen) oder ungecacht rendern.

## Stolperfallen

- Eine Cookie-Prüfung in Node ist ein Hinweis für das Routing, keine Rechteprüfung.
- Passkeys und Zwei-Faktor-Anmeldung gehören zur Session des Kernels. Die Anmeldeseite von React holt die Passkey-Challenge mit dem Cookie des Besuchers vom Sitzungs-Endpunkt und sendet an den Kernel; der zweite Schritt (Zwei-Faktor) bleibt bei PHP.

## Siehe auch

- [Formulare und Validierung](formulare.md)
- [Sicherheit](sicherheit.md)
- [Request Shield und Signatur](request-shield-und-signatur.md)
- [Inline-Bearbeitung für Entwickler](inline-bearbeitung-fuer-entwickler.md)
