# Editing a react_media site

The administration stays as it is (admin4l): every content, layout and setting is edited there, and preview and
version view work as for media.

The site's own edit form (`<prefix>/content/edit/<object id>`) is
media's PHP form on a react_media site too: the SSR service hands every `content/edit` address to PHP before it
looks anything up (reason `edit form`), so the form, its draft, Publish, Store and Discard work exactly as on media,
and the page is never cached.

## Editing in place

Sign in on the site itself (the user menu, Sign in). On a page you may edit, the editor bar appears:

1. Click the page's title or intro: it becomes editable. Type; Escape gives the field its text back.
2. Each change is saved as a **draft** a moment after you stop typing. Visitors keep seeing the published page.
3. **Publish** publishes the drafts. The content's workflows (approval and the like) run as for any publish.
   **Discard** throws the drafts away.

The bar refuses to publish over a change another editor published in the meantime; reload the page and edit again.

What can be edited in place today: the title and the intro of articles, blog posts and categories. Every other
field, and layout blocks, are edited in the administration.

The editor works with your own session: nothing on the page holds a key, and visitors never load the editor.
