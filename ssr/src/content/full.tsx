/** The full views media renders in a layout's full_view block (node/view/full/full_<class>.tpl). */

import type { ReactElement } from 'react';
import type { FullData } from '../types.js';

function Html({ html, className }: { html: string; className?: string }): ReactElement {
  return <div className={className ?? 'exp_richtext-field'} dangerouslySetInnerHTML={{ __html: html }} />;
}

function Article({ full }: { full: FullData }): ReactElement {
  return (
    <article className={`view-type view-type-full ${full.classSlug}`}>
      <header className="full-page-header">
        <div className="container">
          {full.mainTopic && (
            <div className="full-page-eyebrow">
              <a className="main-topic" href={full.mainTopic.href}>
                {full.mainTopic.name}
              </a>
            </div>
          )}
          <h1 className="full-page-title">
            <span className="exp_string-field">{full.title}</span>
          </h1>
          <div className="full-page-info">
            {full.authors.map((a, i) => (
              <a key={i} className="author" href={a.href} rel="author" itemProp="author">
                {a.name}
              </a>
            ))}
            {full.date && (
              <time itemProp="datePublished" dateTime={full.date.iso}>
                {full.date.text}
              </time>
            )}
          </div>
        </div>
      </header>
      {full.image && (
        <div className="full-page-image">
          <div className="container container-wide">
            <div>
              <figure className="image-wrapper">
                <img src={full.image.src} loading="lazy" alt={full.image.alt} />
              </figure>
            </div>
          </div>
        </div>
      )}
      <div className="container container-narrow">
        <div className="full-page-body">
          {full.introHtml && (
            <div className="full-page-intro">
              <Html html={full.introHtml} />
            </div>
          )}
          {full.bodyHtml && <Html html={full.bodyHtml} />}
          {full.tags.length > 0 && (
            <div className="full-page-tags" role="list" aria-label="Related tags">
              {full.tags.map((t) => (
                <a key={t.href} href={t.href} aria-label={`Tag ${t.name}`} role="listitem">
                  {t.name}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

/** The classes whose full view react_media renders; every other page is declined to PHP. */
export const FULL_VIEWS: Record<string, (props: { full: FullData }) => ReactElement> = {
  ng_article: Article,
};

export function FullView({ full }: { full: FullData | null }): ReactElement | null {
  if (!full) return null;
  const View = FULL_VIEWS[full.classIdentifier];
  return View ? <View full={full} /> : null;
}
