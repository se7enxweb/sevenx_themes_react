/** The browser entry: hydrates the document the SSR service rendered, with the data it rendered it from. */

import { hydrateRoot } from 'react-dom/client';
import { Document } from './Document.js';
import type { DocumentData, PageData } from './types.js';

const el = document.getElementById('exp-react-data');
if (el?.textContent) {
  const { doc, page } = JSON.parse(el.textContent) as { doc: DocumentData; page: PageData };
  // the edit form's inside is server-made markup the data leaves out: hydrated as the document has it
  if (page.editForm) page.editForm.wrapperHtml = document.querySelector('#editform > .form-wrapper')?.innerHTML ?? '';
  hydrateRoot(document, <Document doc={doc} page={page} />, {
    onRecoverableError(error) {
      console.warn('react_media: hydration', error);
    },
  });
  // Signed-in users only (the kernel's is_logged_in cookie): the editor is a chunk of its own.
  if (!page.module && /(?:^|;\s*)is_logged_in=true/.test(document.cookie)) {
    import('./edit/index.js').then((m) => m.startEditing(page)).catch((e: unknown) => console.warn('react_media: editing', e));
  }
}
