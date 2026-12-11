/**
 * Turns a YouTube / Vimeo / Google Drive link into an embed URL. Returns null for direct video files.
 * autoplay: starts muted and loops (browsers only allow autoplay when muted).
 * background: also hides the player controls (used on product cards).
 */
export function embedUrl(url, { autoplay = false, background = false } = {}) {
  if (!url) return null;

  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) {
    const p = new URLSearchParams({ rel: '0', modestbranding: '1', playsinline: '1' });
    if (autoplay) p.set('autoplay', '1'), p.set('mute', '1'), p.set('loop', '1'), p.set('playlist', yt[1]);
    if (background) p.set('controls', '0'), p.set('disablekb', '1'), p.set('iv_load_policy', '3');
    return `https://www.youtube.com/embed/${yt[1]}?${p}`;
  }

  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) {
    const p = new URLSearchParams();
    if (autoplay) p.set('autoplay', '1'), p.set('muted', '1'), p.set('loop', '1');
    if (background) p.set('background', '1');
    return `https://player.vimeo.com/video/${vimeo[1]}${p.size ? `?${p}` : ''}`;
  }

  // Google Drive can be embedded, but Drive's player does not support autoplay
  const drive = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/);
  if (drive) return `https://drive.google.com/file/d/${drive[1]}/preview`;

  return null;
}

/** A still image for a preview link (YouTube / Google Drive), or null when there isn't one. */
export function thumbnailUrl(url) {
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`;
  const drive = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/);
  if (drive) return `https://drive.google.com/thumbnail?id=${drive[1]}&sz=w480`;
  return null;
}
