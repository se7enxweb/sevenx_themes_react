/** The browser entry: hydrates the document the SSR service rendered, with the data it rendered it from. */

import { hydrateRoot } from 'react-dom/client';
import { Document } from './Document.js';
import type { DocumentData, PageData } from './types.js';

const el = document.getElementById('exp-react-data');
if (el?.textContent) {
  const { doc, page } = JSON.parse(el.textContent) as { doc: DocumentData; page: PageData };
  hydrateRoot(document, <Document doc={doc} page={page} />, {
    onRecoverableError(error) {
      console.warn('react_media: hydration', error);
    },
  });
}
