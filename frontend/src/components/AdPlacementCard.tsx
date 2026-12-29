'use client';

import React from 'react';
import { ExternalLink } from 'lucide-react';
import { API_URL } from '@/lib/api';

export interface AdPlacement {
  id: string;
  slot: string;
  advertiser_name: string;
  headline: string;
  description: string;
  cta_label: string;
  target_url: string;
  label_text: string;
}

/**
 * Secondary advertising slot strictly separated from editorial and community sponsorship content.
 * Zero pop-ups, clearly labeled as non-editorial developer maintenance support.
 */
export function AdPlacementCard({ ad }: { ad?: AdPlacement | null }) {
  if (!ad) return null;

  const handleClick = () => {
    fetch(`${API_URL}/api/public/ads/${ad.id}/click`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }).catch(() => {});
  };

  return (
    <aside className="ad-slot" aria-label="Labeled advertisement">
      <span className="ad-slot-label">{ad.label_text}</span>
      <div className="ad-slot-body">
        <div>
          <div className="ad-slot-title">
            {ad.headline}{' '}
            <span className="muted" style={{ fontWeight: 400, fontSize: '0.82rem' }}>
              — {ad.advertiser_name}
            </span>
          </div>
          <div className="ad-slot-desc">{ad.description}</div>
        </div>
        <a
          href={ad.target_url}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="btn btn-outline btn-sm"
          onClick={handleClick}
        >
          {ad.cta_label}
          <ExternalLink size={13} />
        </a>
      </div>
    </aside>
  );
}
