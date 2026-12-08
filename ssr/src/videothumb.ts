/**
 * The preview image of a YouTube video, chosen as media's video_thumbnail() does
 * (sevenxThemesMediaYouTube::thumbnailUrl): the copy stored below storage/images, else the copy the theme
 * ships for the demo videos, else the placeholder. The SSR cannot read the cluster's shared store, so it asks
 * the site itself (HEAD) and remembers the answer: found for good, not found for ten minutes.
 */
import { videoPreview } from './lib.js';
import type { BlockData } from './types.js';
import { ownRequestSignature } from './selfsign.js';

const SIZE = 'mqdefault';
export const VIDEO_PLACEHOLDER = '/extension/sevenx_themes_media/design/media/images/video-placeholder.svg';
export const youtubeThumbPath = (id: string): string => `/var/site/storage/images/_video-thumbnails/youtube-${id}-${SIZE}.jpg`;
const shippedThumbPath = (id: string): string => `/extension/sevenx_themes_media/design/media/images/video-thumbnails/youtube-${id}-${SIZE}.jpg`;

const known = new Map<string, { path: string; until: number }>();
const NOT_FOUND_FOR = 10 * 60 * 1000;

async function exists(siteUrl: string, path: string): Promise<boolean> {
  try {
    const url = siteUrl.replace(/\/$/, '') + path;
    const sig = ownRequestSignature(url, 'HEAD');
    const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(3000), headers: { 'User-Agent': 'exp-react-ssr', ...(sig ? { 'X-Exp-Self': sig } : {}) } });
    return r.ok && (r.headers.get('content-type') ?? '').startsWith('image/');
  } catch {
    return false;
  }
}

export async function videoThumb(id: string, siteUrl: string, now = Date.now()): Promise<string> {
  const k = known.get(id);
  if (k && k.until > now) return k.path;
  for (const path of [youtubeThumbPath(id), shippedThumbPath(id)]) {
    if (await exists(siteUrl, path)) {
      known.set(id, { path, until: Infinity });
      return path;
    }
  }
  known.set(id, { path: VIDEO_PLACEHOLDER, until: now + NOT_FOUND_FOR });
  return VIDEO_PLACEHOLDER;
}

/** Sets item.video.thumb on every YouTube item of the blocks (and their child blocks). */
export async function resolveVideoThumbs(blocks: BlockData[], siteUrl: string): Promise<void> {
  const jobs: Promise<void>[] = [];
  const walk = (bs: BlockData[]) => {
    for (const b of bs) {
      for (const it of b.items) {
        const v = it.video;
        if (v && videoPreview(v) === 'youtube') jobs.push(videoThumb(v.identifier, siteUrl).then((t) => { v.thumb = t; }));
      }
      walk(b.children);
    }
  };
  walk(blocks);
  await Promise.all(jobs);
}
