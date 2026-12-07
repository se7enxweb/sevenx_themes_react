/** The full views media renders in a layout's full_view block (node/view/full/full_<class>.tpl). */

import type { ReactElement } from 'react';
import { phpUrlencode } from '../lib.js';
import { ItemView } from './views.js';
import type { FullData } from '../types.js';

function Html({ html, className }: { html: string; className?: string }): ReactElement {
  return <div className={className ?? 'exp_richtext-field'} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** The share buttons of a blog post (content/parts/social_share.tpl, static buttons). */
function SocialShare({ full }: { full: FullData }): ReactElement {
  const u = phpUrlencode(full.shareUrl);
  const t = phpUrlencode(full.title);
  const links: [string, string, string][] = [
    ['Twitter', 'twitter', `https://twitter.com/intent/tweet?url=${u}`],
    ['LinkedIn', 'linkedin', `https://www.linkedin.com/shareArticle?mini=true&url=${u}&title=${t}`],
    ['Facebook', 'facebook', `https://www.facebook.com/sharer.php?u=${u}&t=${t}`],
  ];
  return (
    <div className="sticky-sidebar-wrapper">
      <div className="sticky-sidebar">
        <div className="sticky-sidebar-inner">
          <div className="social-share-wrapper">
            <div className="social-share static-social-buttons">
              <ul className="social">
                {links.map(([label, icon, href]) => (
                  <li key={icon}>
                    <a className="static-social-button" aria-label={`Share on ${label}`} target="_blank" rel="nofollow" href={href}>
                      <i className={`icon-${icon}`}></i>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Article({ full }: { full: FullData }): ReactElement {
  return (
    <article className={`view-type view-type-full ${full.classSlug}${full.classIdentifier === 'ng_blog_post' ? ' vf1' : ''}`}>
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
          {full.classIdentifier === 'ng_blog_post' && <SocialShare full={full} />}
        </div>
      </div>
    </article>
  );
}

const COLUMN_CLASS: Record<string, string> = { '1': 'col-12', '2': 'col-sm-6', '3': 'col-md-4 col-sm-6', '4': 'col-lg-3 col-md-4 col-sm-6' };

/** pagerfanta's ngsite view, page 1 (later pages are media's until view parameters are rendered here). */
function Pager({ full, href }: { full: FullData; href: string }): ReactElement | null {
  const pages = Math.ceil(full.childrenTotal / full.pageSize);
  if (pages < 2) return null;
  return (
    <nav className="page-navigation" role="navigation" aria-label="Pagination navigation">
      <ul>
        <li className="page-item current">
          <span className="page-link">
            1<span className="d-inline d-sm-none">{` of ${pages}`}</span>
          </span>
        </li>
        {Array.from({ length: pages - 1 }, (_, i) => i + 2).map((p) => (
          <li key={p} className="page-item d-none d-sm-block">
            <a className="page-link" href={`${href}/(page)/${p}`} aria-label={`Go to page ${p}`}>
              {p}
            </a>
          </li>
        ))}
        <li className="page-item">
          <a className="page-link" href={`${href}/(page)/2`} rel="next" aria-label="Go to next page">
            Next
          </a>
        </li>
      </ul>
    </nav>
  );
}

function Category({ full, href }: { full: FullData; href: string }): ReactElement {
  return (
    <div className="view-type view-type-full ng-category">
      <header className="full-page-header no-breadcrumbs text-center">
        <div className="container">
          <h1 className="full-page-title">
            <span className="exp_string-field">{full.title}</span>
          </h1>
          {full.introHtml && (
            <div className="full-page-header-text">
              <div className="row">
                <div className="container container-narrow">
                  <Html html={full.introHtml} />
                </div>
              </div>
            </div>
          )}
        </div>
      </header>
      <div className="container">
        {full.bodyHtml && (
          <div className="full-page-body">
            <Html html={full.bodyHtml} />
          </div>
        )}
        {full.children.length > 0 && (
          <div className="category-children">
            {full.childView === 'listitem' ? (
              <ul className="listitem-list">
                {full.children.map((item) => (
                  <li key={item.locationId}>
                    <ItemView item={item} view="listitem" />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="row">
                {full.children.map((item) => (
                  <div key={item.locationId} className={COLUMN_CLASS[full.columns] ?? COLUMN_CLASS['3']}>
                    <ItemView item={item} view={full.childView} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        <Pager full={full} href={href} />
      </div>
    </div>
  );
}

/** The classes whose full view react_media renders; every other page is declined to PHP. */
export const FULL_VIEWS: Record<string, (props: { full: FullData; href: string }) => ReactElement> = {
  ng_article: Article,
  ng_blog_post: Article,
  ng_category: Category,
};

export function FullView({ full, href }: { full: FullData | null; href: string }): ReactElement | null {
  if (!full) return null;
  const View = FULL_VIEWS[full.classIdentifier];
  return View ? <View full={full} href={href} /> : null;
}
