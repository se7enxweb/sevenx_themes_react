# Formulare und Validierung

> Stufe: Fortgeschritten · [Alle Leitfäden](index.md)

In einer React-App ist ein Formular meist kontrollierter Zustand, eine Validierungsbibliothek und ein `fetch` beim
Absenden. In react_media sind Formulare einfaches HTML, das an den Kernel von Exponential sendet, genau wie die
Formulare von media. Diese Seite erklärt warum, welche Formulare React zeichnet und wie ein Fork eines hinzufügt.

## Die Regel: Jeden POST bearbeitet der Kernel

Der SSR-Dienst beantwortet nur `GET` und `HEAD`. Ein `POST` geht an PHP (`X-Exp-SSR-Reason: method`); dort prüft der
Kernel das Formular, lässt seine Workflows laufen und antwortet mit der PHP-Seite von media. React sieht die
gesendeten Daten nie.

Damit gibt es ohne Mehraufwand: die Validierung und Fehlermeldungen des Kernels, seine Formular-Tokens, seine
Rechteprüfung und Formulare, die ohne JavaScript funktionieren.

## Formulare, die React heute zeichnet

| Formular | Wo | Sendet an |
|---|---|---|
| Passwort vergessen (leeres Formular) | `ssr/src/module/ForgotPassword.tsx`, eingeschaltet über `enabledModules` `user/forgotpassword` | `<prefix>/user/forgotpassword` |
| Anmeldung (`loginform`) | `ssr/src/module/Login.tsx`, `enabledModules` `user/login` | `<prefix>/user/login` |
| Registrierung (`Register`, der Kontoentwurf der Session) | `ssr/src/module/Register.tsx`, `enabledModules` `user/register` | `<prefix>/user/register` |
| Profil (`Edit`) | `ssr/src/module/Profile.tsx`, `enabledModules` `user/edit` | `<prefix>/user/edit/<id>` |
| Suchfeld im Kopf | `SearchBox` in `ssr/src/pagelayout/Header.tsx` | `<prefix>/content/search` |

Das Formular „Passwort vergessen“, wie React es schreibt:

```tsx
<form method="post" name="forgotpassword" action={aliasHref(page.prefix, 'user/forgotpassword')} className="embed-form">
  <label htmlFor="forgotpassword-email" className="form-label required">Email address</label>
  <input id="forgotpassword-email" className="form-control" type="email" name="UserEmail" autoComplete="email" required />
  <input className="btn btn-primary" type="submit" name="GenerateButton" value="Send me a link" />
</form>
```

Die Feldnamen (`UserEmail`, `GenerateButton`) und die Action sind die von media. Die Validierung im Browser ist die
native (`type="email"`, `required`); der Kernel prüft noch einmal. Jede Antwort nach dem Absenden (Link verschickt,
Adresse unbekannt) ist die PHP-Seite.

## Formulare, die bei PHP bleiben

| Seite | Warum |
|---|---|
| Ergebnisse von `content/search` | View-Parameter, Klassen-IDs, Klassengruppen und Sortierungen, die die API nicht liefert |
| Kontaktformulare (`ng_contact_form`) | die Eingaben heißen nach Attribut-IDs des Inhalts, die die API nicht liefert |

Wer schon eine Session hat (Cookie `eZSESSID...` oder `is_logged_in`), bekommt die eingeschalteten Modulseiten von PHP
(`X-Exp-SSR-Reason: session form`), denn nur PHP kann das Formular-Token der Session schreiben. Anmeldung,
Registrierung und Profil werden stattdessen je Session gezeichnet: Token, Passkey-Challenge und Kontoentwurf kommen
mit dem Cookie des Besuchers aus dem Session-Endpunkt des Kernels (siehe [Anmeldung und Sessions](anmeldung-und-sessions.md)).
Fehlerantworten (leere Felder, ein falsches Passwort, abweichende Passwörter, eine ungültige E-Mail-Adresse) sind
PHP-Seiten, dieselben wie bei media.

## Ein Formular im eigenen Fork hinzufügen

1. Ein Formular wählen, das nichts aus der Session braucht: kein Formular-Token, kein Entwurfsobjekt, keine IDs, die
   nur PHP kennt.
2. Das Markup des media-Templates in eine Komponente übernehmen: dieselbe `action`, `method`, dieselben Feld- und
   Buttonnamen.
3. Es in `MODULE_PAGES` in `ssr/src/lib.ts` eintragen und in `ModuleBody` in `ssr/src/Document.tsx` rendern.
4. In `site.config.json` unter `enabledModules` einschalten, mit `exp:react:parity` vergleichen und die Session-Regel
   beibehalten.

Validierungsbibliotheken im Client (React Hook Form, Zod) können ein solches Formular nach der Hydration verbessern,
dürfen das native Absenden aber nicht ersetzen: Ohne JavaScript muss das Formular weiterhin senden.

## Stolperfallen

- **Nie ein Formular-Token in eine gecachte Seite schreiben.** Seiten werden zwischen Besuchern geteilt.
- **Nicht mit `fetch` an die Modul-Views des Kernels senden**; sie antworten mit HTML-Seiten, nicht mit JSON. Für
  Schreibzugriffe aus JavaScript die GraphQL-Mutationen über `@exponentialcms/write` verwenden, wie der Inline-Editor.
- Die Feldnamen von media gehören zum Vertrag mit dem Kernel; ein umbenanntes Feld wird stillschweigend ignoriert.

## Siehe auch

- [Anmeldung und Sessions](anmeldung-und-sessions.md)
- [Sicherheit](sicherheit.md)
- [Annahmen und Grenzen](annahmen-und-grenzen.md)
- [Inline-Bearbeitung für Entwickler](inline-bearbeitung-fuer-entwickler.md)
