'use client';

import React, { useState } from 'react';
import { Copy, Check, Share2 } from 'lucide-react';

export function ShareButtons({ title, path }: { title: string; path: string }) {
  const [copied, setCopied] = useState(false);

  const getFullUrl = () => {
    if (typeof window !== 'undefined') return `${window.location.origin}${path}`;
    return path;
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(getFullUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleWhatsApp = () => {
    const text = `${title}\n${getFullUrl()}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
      <span className="muted" style={{ fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
        <Share2 size={14} /> Share:
      </span>
      <button type="button" onClick={handleWhatsApp} className="btn btn-outline btn-sm">
        WhatsApp
      </button>
      <button type="button" onClick={handleCopy} className="btn btn-outline btn-sm">
        {copied ? <Check size={14} /> : <Copy size={14} />}
        {copied ? 'Link copied' : 'Copy link'}
      </button>
    </div>
  );
}
