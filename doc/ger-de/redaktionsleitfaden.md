# Eine react_media-Site bearbeiten

Die Administration bleibt, wie sie ist (admin4l): jeder Inhalt, jedes Layout und jede Einstellung wird dort
bearbeitet; Vorschau und Versionsansicht funktionieren wie bei media.

Das Bearbeitungsformular der Site (`<Präfix>/content/edit/<Objekt-ID>`)
ist auch auf einer react_media-Site das PHP-Formular von media: der SSR-Dienst gibt jede `content/edit`-Adresse an
PHP weiter, bevor er etwas nachschlägt (Grund `edit form`). Formular, Entwurf, Veröffentlichen, Speichern und
Verwerfen funktionieren genau wie bei media, und die Seite wird nie gecacht.

## Direkt auf der Seite bearbeiten

Auf der Site selbst anmelden (Benutzermenü, Anmelden). Auf einer Seite, die Sie bearbeiten dürfen, erscheint die
Bearbeitungsleiste:

1. Titel oder Einleitung der Seite anklicken: das Feld wird bearbeitbar. Tippen; Escape stellt den Text wieder her.
2. Jede Änderung wird kurz nach dem letzten Tastendruck als **Entwurf** gespeichert. Besucher sehen weiter die
   veröffentlichte Seite.
3. **Veröffentlichen** veröffentlicht die Entwürfe. Die Workflows des Inhalts (Freigabe und Ähnliches) laufen wie bei
   jeder Veröffentlichung. **Verwerfen** löscht die Entwürfe.

Die Leiste veröffentlicht nicht über eine Änderung, die eine andere Person inzwischen veröffentlicht hat; die Seite
neu laden und erneut bearbeiten.

Direkt bearbeitbar sind heute Titel und Einleitung von Artikeln, Blogbeiträgen und Kategorien. Jedes andere Feld und
die Layout-Blöcke werden in der Administration bearbeitet.

Die Bearbeitung nutzt Ihre eigene Sitzung: die Seite enthält keinen Schlüssel, und Besucher laden den Editor nie.
