/** The full views media renders in a layout's full_view block (node/view/full/full_<class>.tpl). */

import { useEffect, useState, type ReactElement } from 'react';
import { phpUrlencode } from '../lib.js';
import { ItemView } from './views.js';
import { ContactForm } from './ContactForm.js';
import type { FullData } from '../types.js';

function Html({ html, className }: { html: string; className?: string }): ReactElement {
  return <div className={className ?? 'exp_richtext-field'} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** The share buttons of a blog post (content/parts/social_share.tpl, static buttons). */
function SocialShare({ full, id }: { full: FullData; id?: string }): ReactElement {
  const u = phpUrlencode(full.shareUrl);
  const t = phpUrlencode(full.title);
  const links: [string, string, string][] = [
    ['Twitter', 'twitter', `https://twitter.com/intent/tweet?url=${u}`],
    ['LinkedIn', 'linkedin', `https://www.linkedin.com/shareArticle?mini=true&url=${u}&title=${t}`],
    ['Facebook', 'facebook', `https://www.facebook.com/sharer.php?u=${u}&t=${t}`],
  ];
  return (
    <div className="sticky-sidebar-wrapper">
      <div {...(id ? { id } : {})} className="sticky-sidebar">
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
        <div className="full-page-image" {...(full.classIdentifier === 'ng_news' ? { itemProp: 'image' } : {})}>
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
          {full.classIdentifier === 'ng_news' && <SocialShare full={full} id="sticky-sidebar" />}
        </div>
      </div>
    </article>
  );
}

/** content/parts/full_header.tpl (tpl_block article_header): eyebrow, the name as h1, the author line. */
export function FullHeader({ full, name }: { full: FullData; name: string }): ReactElement {
  return (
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
          <span className="exp_string-field">{name}</span>
        </h1>
        <div className="full-page-info">
          {full.authors.map((a, i) => (
            <a key={i} className="author" href={a.href}>
              {a.name}
            </a>
          ))}
        </div>
      </div>
    </header>
  );
}

/** content/parts/full_image.tpl (tpl_block article_media). */
export function FullImage({ full, name }: { full: FullData; name: string }): ReactElement | null {
  if (!full.image) return null;
  // full_image.tpl: alternative_text|first_set($node.name), which in practice writes the content's name
  return (
    <div className="full-page-image">
      <div>
        <figure className="image-wrapper">
          <img src={full.image.src} loading="lazy" alt={name} />
        </figure>
      </div>
    </div>
  );
}

function Tags({ full }: { full: FullData }): ReactElement | null {
  if (full.tags.length === 0) return null;
  return (
    <div className="full-page-tags" role="list" aria-label="Related tags">
      {full.tags.map((t) => (
        <a key={t.href} href={t.href} aria-label={`Tag ${t.name}`} role="listitem">
          {t.name}
        </a>
      ))}
    </div>
  );
}

/** content/parts/full_body.tpl (tpl_block article_body): intro, body, tags. */
export function FullBody({ full }: { full: FullData }): ReactElement {
  return (
    <div className="full-page-body">
      {full.introHtml && (
        <div className="full-page-intro">
          <Html html={full.introHtml} />
        </div>
      )}
      {full.bodyHtml && <Html html={full.bodyHtml} />}
      <Tags full={full} />
    </div>
  );
}

function ShareButtons({ full }: { full: FullData }): ReactElement {
  const u = phpUrlencode(full.shareUrl);
  const t = phpUrlencode(full.title);
  const links: [string, string, string][] = [
    ['Twitter', 'twitter', `https://twitter.com/intent/tweet?url=${u}`],
    ['LinkedIn', 'linkedin', `https://www.linkedin.com/shareArticle?mini=true&url=${u}&title=${t}`],
    ['Facebook', 'facebook', `https://www.facebook.com/sharer.php?u=${u}&t=${t}`],
  ];
  return (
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
  );
}

const Int = ({ n }: { n: number }): ReactElement => <span className="exp_integer-field">{n}</span>;

/** content/parts/full_recipe_info.tpl (tpl_block recipe_info): calories, fat, carbs, protein, time, share. */
export function RecipeInfo({ full }: { full: FullData }): ReactElement | null {
  const r = full.recipe;
  if (!r) return null;
  const serving: [number | null, string][] = [[r.fat, 'fat'], [r.carbs, 'carbs'], [r.protein, 'protein']];
  return (
    <div className="full-recipe-info">
      {r.calories !== null && (
        <div className="recipe-calories">
          <Int n={r.calories} /> cal
        </div>
      )}
      <ul className="recipe-serving-info">
        {serving.filter(([n]) => n !== null).map(([n, label]) => (
          <li key={label}>
            <Int n={n as number} /> <span className="tt">{label}</span>
          </li>
        ))}
      </ul>
      {r.preparationTime !== null && (
        <div className="recipe-time">
          Preparation time{' '}
          <time>
            <Int n={r.preparationTime} /> min
          </time>
        </div>
      )}
      <ShareButtons full={full} />
    </div>
  );
}

/** views/full/ng_recipe.tpl, for a layout that shows the recipe in one full_view block. */
function Recipe({ full }: { full: FullData }): ReactElement {
  return (
    <article className="view-type view-type-full ng-recipe">
      <FullHeader full={full} name={full.title} />
      {full.image && <FullImage full={full} name={full.title} />}
      <div className="container container-narrow">
        <FullBody full={full} />
        <RecipeInfo full={full} />
      </div>
    </article>
  );
}

/** The class names Swiper gives a slide of media's gallery (one per view). */
export function gallerySlideClass(i: number, index: number): string {
  const cls = ['swiper-slide'];
  if (i === index) cls.push('swiper-slide-active');
  if (i === index + 1) cls.push('swiper-slide-next');
  if (i === index - 1) cls.push('swiper-slide-prev');
  return cls.join(' ');
}

/**
 * The gallery's swiper (index-noncritical.js, SwiperBase on .related-multimedia.swiper): one slide per view, the
 * fraction pagination, previous and next. The server writes media's plain markup; the state comes once hydrated.
 */
function GallerySwiper({ images }: { images: FullData['gallery'] }): ReactElement {
  const [index, setIndex] = useState(0);
  const [live, setLive] = useState(false);
  useEffect(() => setLive(true), []);
  const last = images.length - 1;
  return (
    <div className={live ? 'related-multimedia swiper swiper-initialized swiper-horizontal swiper-backface-hidden' : 'related-multimedia swiper'}>
      <div className="swiper-wrapper" {...(live ? { style: { transform: `translateX(${-index * 100}%)`, transitionDuration: '300ms' } } : {})}>
        {images.map((img, i) =>
          live ? (
            <div key={i} className={gallerySlideClass(i, index)} role="group" aria-label={`${i + 1} / ${images.length}`} style={{ width: '100%' }}>
              <figure className="image-wrapper">
                <img src={img.src} loading="lazy" alt={img.alt} />
              </figure>
            </div>
          ) : (
            <div key={i} className="swiper-slide">
              <figure className="image-wrapper">
                <img src={img.src} loading="lazy" alt={img.alt} />
              </figure>
            </div>
          ),
        )}
      </div>
      <div className="swiper-navigation">
        {live ? (
          <div className="swiper-pagination swiper-pagination-fraction swiper-pagination-horizontal">
            <span className="swiper-pagination-current">{index + 1}</span> / <span className="swiper-pagination-total">{images.length}</span>
          </div>
        ) : (
          <div className="swiper-pagination"></div>
        )}
        <div className={live && index === 0 ? 'swiper-button-prev swiper-button-disabled' : 'swiper-button-prev'} {...(live ? { tabIndex: index === 0 ? -1 : 0, role: 'button', 'aria-label': 'Previous slide' } : {})} onClick={() => setIndex(Math.max(0, index - 1))}></div>
        <div className={live && index >= last ? 'swiper-button-next swiper-button-disabled' : 'swiper-button-next'} {...(live ? { tabIndex: index >= last ? -1 : 0, role: 'button', 'aria-label': 'Next slide' } : {})} onClick={() => setIndex(Math.min(last, index + 1))}></div>
      </div>
    </div>
  );
}

/** full/ng_gallery.tpl: header (no author, no itemprop), the swiper of its images (related_multimedia), intro, description, tags. */
function Gallery({ full }: { full: FullData }): ReactElement {
  return (
    <div className="view-type view-type-full ng-gallery">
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
              <a key={i} className="author" href={a.href}>
                {a.name}
              </a>
            ))}
            {full.date && <time dateTime={full.date.iso}>{full.date.text}</time>}
          </div>
        </div>
      </header>
      {full.gallery.length > 0 && (
        <div className="full-page-image">
          <div className="container container-wide">
            <GallerySwiper images={full.gallery} />
          </div>
        </div>
      )}
      <div className="container container-narrow">
        <FullBody full={full} />
      </div>
    </div>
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
  ng_news: Article,
  ng_gallery: Gallery,
  ng_category: Category,
  ng_recipe: Recipe,
  ng_contact_form: ContactForm,
};

export function FullView({ full, href }: { full: FullData | null; href: string }): ReactElement | null {
  if (!full) return null;
  const View = FULL_VIEWS[full.classIdentifier];
  return View ? <View full={full} href={href} /> : null;
}
