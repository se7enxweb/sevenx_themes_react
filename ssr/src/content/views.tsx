/**
 * The item views of media (design/media/templates/content/views/<view>/<class>.tpl) used by layout blocks: overlay,
 * standard (and standard_with_intro), listitem, line and mini. One component per view, by class where media differs.
 */

import type { ReactElement, ReactNode } from 'react';
import { classSlug, videoPreview } from '../lib.js';
import type { ImageData, Item } from '../types.js';
import { youtubeThumbPath } from '../videothumb.js';

const SIZES = '(max-width: 767px) 100vw, (max-width: 1199px) 50vw, 28vw';

/** content/parts/item_image.tpl */
function ItemImage({ item, image }: { item: Item; image: ImageData | null }): ReactElement | null {
  if (!image) return null;
  return (
    <figure className="image">
      <a href={item.href} title={`Read more about ${item.name}`}>
        <img
          src={image.src}
          {...(image.width && image.height ? { width: image.width, height: image.height } : {})}
          {...(image.srcset ? { srcSet: image.srcset, sizes: SIZES } : {})}
          loading="lazy"
          alt={image.alt}
          className="exp_image-field"
        />
      </a>
    </figure>
  );
}

/** content/parts/author.tpl */
function Authors({ item }: { item: Item }): ReactElement {
  return (
    <>
      {item.authors.map((a, i) => (
        <a key={i} className="author" href={a.href}>
          {a.name}
        </a>
      ))}
    </>
  );
}

function RecipeDetails({ item }: { item: Item }): ReactElement {
  return (
    <span className="recipe-details">
      {item.preparationTime !== null && (
        <span>
          <i className="icon-clock"></i> <span className="exp_integer-field">{item.preparationTime}</span> min
        </span>
      )}
      {item.servingCalories !== null && (
        <span>
          <i className="icon-fire"></i> <span className="exp_integer-field">{item.servingCalories}</span> cal
        </span>
      )}
    </span>
  );
}

function Info({ item }: { item: Item }): ReactElement {
  return (
    <div className="info">
      <Authors item={item} />
      {item.date && <time dateTime={item.date.iso}>{item.date.text}</time>}
      {item.classIdentifier === 'ng_recipe' && <RecipeDetails item={item} />}
    </div>
  );
}

function Article({ item, view, level, extra, children }: { item: Item; view: string; level: string; extra?: string; children: ReactNode }): ReactElement {
  return (
    <article data-item="true" data-content-id={item.contentId} data-location-id={item.locationId} className={`view-type view-type-${view} ${classSlug(item.classIdentifier)} ${level}${extra ?? ''}`}>
      {children}
    </article>
  );
}

const ICON: Record<string, string> = { ng_video: 'icon-play', ng_gallery: 'icon-camera', ng_audio: 'icon-headphones' };

function Banner({ item, view, level }: { item: Item; view: string; level: string }): ReactElement {
  const href = item.link ?? item.href;
  return (
    <Article item={item} view={view} level={level}>
      <figure className="image">
        <span>
          <a href={href} target="_blank" rel="nofollow noopener noreferrer" title={item.name}>
            {item.image && <img src={item.image.src} loading="lazy" alt="" className="exp_image-field" />}
          </a>
        </span>
      </figure>
      <header className="article-header">
        <h3 className="title">
          <a href={href} target="_blank" rel="nofollow noopener noreferrer">
            {item.name}
          </a>
        </h3>
      </header>
    </Article>
  );
}

function Overlay({ item, view }: { item: Item; view: string }): ReactElement | null {
  if (item.classIdentifier === 'ng_banner') return <Banner item={item} view={view} level="vl2" />;
  if (item.classIdentifier === 'ng_video') {
    // overlay/ng_video.tpl: nothing without a video
    if (!item.video) return null;
    return (
      <Article item={item} view={view} level="vl2">
        <i className="icon-play article-icon" aria-hidden="true"></i>
        <VideoThumb item={item} />
        <header className="article-header">
          <h3 className="title">
            <a href={item.href}>{item.name}</a>
          </h3>
          <div className="info">{item.topic !== null && <span>{item.topic}</span>}</div>
        </header>
      </Article>
    );
  }
  return (
    <Article item={item} view={view} level="vl2">
      <ItemImage item={item} image={item.image} />
      <header className="article-header">
        <h3 className="title">
          <a href={item.href}>{item.name}</a>
        </h3>
        <Info item={item} />
      </header>
    </Article>
  );
}

/** The figure of views/{overlay,standard}/ng_video.tpl: the YouTube thumbnail or the poster (videoPreview()). */
function VideoThumb({ item }: { item: Item }): ReactElement | null {
  if (!item.video) return null;
  const preview = videoPreview(item.video);
  return (
    <figure className="image">
      <a href={item.href} className="ratio ratio-16x9" title={`Read more about ${item.name}`}>
        {preview === 'youtube' && <img src={item.video.thumb ?? youtubeThumbPath(item.video.identifier)} alt="" className="youtube-thumb" />}
        {preview === 'poster' && <img src={item.video.poster ?? ''} loading="lazy" alt="" className="exp_image-field" />}
      </a>
    </figure>
  );
}

function Standard({ item, view, withIntro }: { item: Item; view: string; withIntro: boolean }): ReactElement {
  if (item.classIdentifier === 'ng_htmlbox') {
    return (
      <Article item={item} view={view} level="vl1">
        <header className="article-header" dangerouslySetInnerHTML={{ __html: item.htmlCode ?? '' }} />
      </Article>
    );
  }
  if (item.classIdentifier === 'ng_video') {
    if (!item.video) return <></>;
    return (
      <Article item={item} view={view} level="vl1">
        <i className="icon-play article-icon" aria-hidden="true"></i>
        <VideoThumb item={item} />
        <header className="article-header">
          <h3 className="title">
            <a href={item.href}>{item.name}</a>
          </h3>
        </header>
      </Article>
    );
  }
  if (item.classIdentifier === 'image') {
    // standard/image.tpl: the camera icon, the i480 with the name as alt, an h2 title
    return (
      <Article item={item} view={view} level="vl1">
        <i className="icon-camera article-icon" aria-hidden="true"></i>
        <figure className="image">
          {item.image && (
            <a href={item.href} title={item.name}>
              <img src={item.image.src} loading="lazy" alt={item.name} className="exp_image-field" />
            </a>
          )}
        </figure>
        <header className="article-header">
          <h2 className="title">
            <a href={item.href}>
              <span className="exp_string-field">{item.name}</span>
            </a>
          </h2>
        </header>
      </Article>
    );
  }
  if (item.classIdentifier === 'ng_gallery') {
    // standard/ng_gallery.tpl: the camera icon, the first image's i480, the title (no info)
    return (
      <Article item={item} view={view} level="vl1">
        <i className="icon-camera article-icon" aria-hidden="true"></i>
        {item.galleryImage && (
          <figure className="image">
            <a href={item.href} title={`Read more about ${item.name}`}>
              <img src={item.galleryImage.src} loading="lazy" alt="" className="exp_image-field" />
            </a>
          </figure>
        )}
        <header className="article-header">
          <h3 className="title">
            <a href={item.href}>{item.name}</a>
          </h3>
        </header>
        {withIntro && item.introHtml && (
          <div className="short">
            <div className="exp_richtext-field" dangerouslySetInnerHTML={{ __html: item.introHtml }} />
          </div>
        )}
      </Article>
    );
  }
  return (
    <Article item={item} view={view} level="vl1">
      <ItemImage item={item} image={item.image} />
      <header className="article-header">
        <h3 className="title">
          <a href={item.href}>{item.name}</a>
        </h3>
        <Info item={item} />
      </header>
      {withIntro && item.introHtml && (
        <div className="short">
          <div className="exp_richtext-field" dangerouslySetInnerHTML={{ __html: item.introHtml }} />
        </div>
      )}
    </Article>
  );
}

function ListItem({ item, view }: { item: Item; view: string }): ReactElement {
  const icon = ICON[item.classIdentifier];
  if (icon) {
    return (
      <article data-item="true" data-content-id={item.contentId} data-location-id={item.locationId} className={`view-type-${view} ${classSlug(item.classIdentifier)} vl6 t1`}>
        <h3 className="title">
          <a href={item.href}>
            <i className={`${icon} article-icon`} aria-hidden="true"></i>
            {item.name}
          </a>
        </h3>
      </article>
    );
  }
  return (
    <Article item={item} view={view} level="vl6">
      <h3 className="title">
        <a href={item.href}>{item.name}</a>
      </h3>
      <Info item={item} />
    </Article>
  );
}

function Line({ item, view }: { item: Item; view: string }): ReactElement {
  const icon = ICON[item.classIdentifier];
  // title() writes the content's name as stored (the class name pattern already limits it), never shortened again
  const name = item.name;
  return (
    <Article item={item} view={view} level="vl4">
      {icon && <i className={`${icon} article-icon`} aria-hidden="true"></i>}
      <ItemImage item={item} image={item.imageLine} />
      <div className="article-content">
        <header className="article-header">
          <h3 className="title">
            <a href={item.href}>{name}</a>
          </h3>
          {!icon && <Info item={item} />}
        </header>
        {item.introHtml && (
          <div className="short">
            <div className="exp_richtext-field" dangerouslySetInnerHTML={{ __html: item.introHtml }} />
          </div>
        )}
      </div>
    </Article>
  );
}

function Mini({ item, view }: { item: Item; view: string }): ReactElement {
  return (
    <Article item={item} view={view} level="vl5">
      <ItemImage item={item} image={item.imageMini} />
      <header className="article-header">
        <h3 className="title">
          <a href={item.href}>{item.name}</a>
        </h3>
        <div className="info">
          <Authors item={item} />
          {item.classIdentifier === 'ng_recipe' && <RecipeDetails item={item} />}
        </div>
      </header>
    </Article>
  );
}

/** The item view a block asks for (item_view_template() of media). */
export function ItemView({ item, view }: { item: Item; view: string }): ReactElement {
  switch (view) {
    case 'overlay':
      return <Overlay item={item} view={view} />;
    case 'listitem':
    case 'listitem_with_intro':
      return <ListItem item={item} view="listitem" />;
    case 'line':
    case 'line_with_intro':
      return <Line item={item} view="line" />;
    case 'mini':
      return <Mini item={item} view={view} />;
    case 'standard_with_intro':
      return <Standard item={item} view={view} withIntro />;
    default:
      return <Standard item={item} view={view === '' ? 'standard' : view} withIntro={false} />;
  }
}
