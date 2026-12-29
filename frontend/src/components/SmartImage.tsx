'use client';

import React from 'react';
import { useApp } from '@/lib/context';

interface SmartImageProps {
  src?: string | null;
  thumbSrc?: string | null;
  alt: string;
  className?: string;
  preferFull?: boolean;
}

/**
 * Serves lightweight compressed thumbnails automatically when Data-Saver Mode
 * is enabled (ideal for diaspora & mobile visitors on metered connections).
 */
export function SmartImage({ src, thumbSrc, alt, className, preferFull = false }: SmartImageProps) {
  const { dataSaver } = useApp();
  const chosen = dataSaver
    ? thumbSrc || src
    : preferFull
      ? src || thumbSrc
      : thumbSrc || src;

  if (!chosen) return null;

  return <img src={chosen} alt={alt} className={className} loading="lazy" decoding="async" />;
}
