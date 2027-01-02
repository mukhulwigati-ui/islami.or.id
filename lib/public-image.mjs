// Resize only public, original image assets from the existing ISLAMI dataset.
// Leave third-party URLs and already-cropped/transformed images unchanged.
// Sanity's fit=max preserves aspect ratio and avoids artificially upscaling.
const SANITY_ORIGIN = 'https://cdn.sanity.io';
const ASSET_PATH = /^\/images\/xqggeww8\/production\/[a-z0-9-]+-([1-9]\d*)x([1-9]\d*)\.(?:jpg|jpeg|png|webp|avif)$/i;
const THUMB = { widths: [160, 256, 384], fallbackWidth: 256, sizes: '(min-width: 640px) 128px, 112px' };
// The site's mobile-first content shell is capped even on desktop.
const BANNER = { widths: [320, 480, 640, 900], fallbackWidth: 640, sizes: '(min-width: 480px) 448px, calc(100vw - 32px)' };
const CAMPAIGN = { widths: [320, 480, 640, 900], fallbackWidth: 480, sizes: '(min-width: 640px) 192px, (min-width: 480px) 368px, calc(100vw - 96px)' };

/** @param {string} value @param {'thumb'|'banner'|'campaign'} variant */
export function publicImageProps(value, variant) {
  const source = value === '/images/banner.png' ? '/images/banner-800.webp' : value;
  const preset = variant === 'thumb' ? THUMB : variant === 'banner' ? BANNER : CAMPAIGN;
  let url;
  try { url = new URL(source); } catch { return {src: source}; }
  const match = ASSET_PATH.exec(url.pathname);
  if (url.origin !== SANITY_ORIGIN || url.username || url.password || url.search || url.hash || !match) return {src: source};
  const originalWidth = Number(match[1]);
  if (!Number.isSafeInteger(originalWidth)) return {src: source};
  const widths = [...new Set(preset.widths.map(width => Math.min(width, originalWidth)))];
  const rendition = width => `${url.origin}${url.pathname}?w=${width}&fit=max&auto=format&q=80`;
  return {
    src: rendition(Math.min(preset.fallbackWidth, originalWidth)),
    srcSet: widths.map(width => `${rendition(width)} ${width}w`).join(', '),
    sizes: preset.sizes,
  };
}
