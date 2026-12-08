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

Der Kernel meldet Menschen an (die Anmeldeseite kommt von PHP, außer `user/login` ist eingeschaltet, und jeder POST
geht an den Kernel). Danach sendet der Browser das Session-Cookie mit jedem Request:

- **Inhaltsseiten** liefert weiterhin React, aus demselben Cache, aber mit `Cache-Control: private, no-store`, damit
  kein geteilter Cache die Kopie behält.
- **Das Formular „Passwort vergessen“ und die Suchseite** gehen für Besucher mit Session an PHP
  (`X-Exp-SSR-Reason: session form`): Das Formular trägt das Token der Session, und die Treffer folgen den
  Leserechten des Besuchers.
- **Seiten, die für eine Sitzung gezeichnet werden** (`SESSION_KINDS` in `ssr/src/lib.ts`): der Warenkorb, die
  Merkliste eines angemeldeten Benutzers und, wenn eingeschaltet, `user/login`, `user/edit` und `user/register`.
  `renderSession()` in `ssr/src/server.ts` liest sie von `<prefix>/graphql/query` **mit dem eigenen Cookie des
  Besuchers** (der Aufruf trägt die Eigenanfrage-Signatur des Dienstes), schreibt das Formular-Token der Session in
  jedes POST-Formular, gibt das `Set-Cookie` des Kernels weiter und antwortet mit `private, no-store`, nie gecacht.
  Ein Besucher, zu dem die Seite nicht passt (angemeldet auf der Anmeldeseite, nicht angemeldet auf Profil oder
  Merkliste), bekommt PHP (`signed in`, `not signed in`, `no session yet`).
- `hasSession()` in `ssr/src/lib.ts` entscheidet: ein Cookie namens `eZSESSID...` oder `is_logged_in`.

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
Warenkorbseite; der Warenkorb ist React, die beiden Benutzerseiten nur, wenn sie eingeschaltet sind.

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
