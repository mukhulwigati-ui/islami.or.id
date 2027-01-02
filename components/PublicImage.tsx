'use client';

import { useState, type ImgHTMLAttributes } from 'react';
import { publicImageProps } from '@/lib/public-image.mjs';

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'srcSet' | 'sizes' | 'onError'> & {
  src: string;
  alt: string;
  variant: 'thumb' | 'banner' | 'campaign';
};

// Render the right-sized public image from the first HTML response, but if a
// CDN transformation fails, retry the unchanged source once. No hiding the
// image and no mutation of the original artwork or its public address.
export default function PublicImage({src, variant, ...props}: Props) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const image = failedSource === src ? {src} : publicImageProps(src, variant);
  return <img {...props} {...image} onError={() => {
    if (image.src !== src) setFailedSource(src);
  }} />;
}
