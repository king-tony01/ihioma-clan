'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Lock,
  Download,
  X,
  Film,
  Image as ImageIcon,
  FileText,
  Music,
  ExternalLink,
} from 'lucide-react';
import { apiFetch, trackEvent } from '@/lib/api';
import { SmartImage } from '@/components/SmartImage';
import { useApp } from '@/lib/context';

export interface ArchiveCollection {
  id: string;
  title: string;
  slug: string;
  description: string;
  year: number;
  event_name: string;
  location?: string;
  cover_image_url?: string;
  cover_thumbnail_url?: string;
  is_public: boolean;
  item_count: number;
}

export interface ArchiveItem {
  id: string;
  collection_id: string;
  collection_title?: string;
  collection_slug?: string;
  title: string;
  description?: string;
  year: number;
  event_name: string;
  location?: string;
  contributor_name: string;
  media_type: 'photo' | 'video' | 'document' | 'audio';
  media_url: string;
  thumbnail_url?: string;
  external_video_url?: string;
  tags: string[];
  rights_note?: string;
  is_public: boolean;
  allow_download: boolean;
}

interface Facets {
  years: number[];
  events: string[];
  mediaTypes: Array<{ media_type: string; count: number }>;
}

export function MediaTypeIcon({ type }: { type: string }) {
  if (type === 'video') return <Film size={13} />;
  if (type === 'audio') return <Music size={13} />;
  if (type === 'document') return <FileText size={13} />;
  return <ImageIcon size={13} />;
}

export default function ArchivesPage() {
  const { token, dataSaver } = useApp();
  const [collections, setCollections] = useState<ArchiveCollection[]>([]);
  const [items, setItems] = useState<ArchiveItem[]>([]);
  const [facets, setFacets] = useState<Facets>({ years: [], events: [], mediaTypes: [] });
  const [q, setQ] = useState('');
  const [year, setYear] = useState('');
  const [event, setEvent] = useState('all');
  const [mediaType, setMediaType] = useState('all');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ArchiveItem | null>(null);

  useEffect(() => {
    trackEvent({ eventType: 'page_view', path: '/archives' });
    apiFetch<Facets>('/api/archives/facets').then(setFacets).catch(() => {});
  }, []);

  useEffect(() => {
    const qs = token ? '?includePrivate=true' : '';
    apiFetch<{ collections: ArchiveCollection[] }>(`/api/archives/collections${qs}`, {}, token)
      .then((res) => setCollections(res.collections))
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (year) params.set('year', year);
    if (event !== 'all') params.set('event', event);
    if (mediaType !== 'all') params.set('mediaType', mediaType);
    if (token) params.set('includePrivate', 'true');

    apiFetch<{ items: ArchiveItem[] }>(`/api/archives/items?${params.toString()}`, {}, token)
      .then((res) => setItems(res.items))
      .finally(() => setLoading(false));
  }, [q, year, event, mediaType, token]);

  const openItem = (item: ArchiveItem) => {
    setSelected(item);
    trackEvent({
      eventType: 'archive_view',
      path: `/archives/${item.collection_slug || ''}`,
      entityType: 'archive_item',
      entityId: item.id,
      entityTitle: item.title,
    });
  };

  return (
    <section className="section">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="eyebrow">Permanent Preservation</span>
            <h1>Carnival &amp; Heritage Archives</h1>
            <p className="lead" style={{ marginTop: '0.5rem', maxWidth: '62ch' }}>
              Search annual carnival photography, historical records, oral-history documents, and
              audio clips. {dataSaver ? 'Data Saver is active — lightweight previews loaded.' : ''}
            </p>
          </div>
          <Link href="/submit?type=archive_media" className="btn btn-primary btn-sm">
            Contribute Archive Media
          </Link>
        </div>

        {/* Collections Strip */}
        <h2 style={{ fontSize: '1.35rem', marginBottom: '1rem' }}>Curated Collections</h2>
        <div className="grid-3" style={{ marginBottom: '2.75rem' }}>
          {collections.map((col) => (
            <Link key={col.id} href={`/archives/${col.slug}`} className="card card-hover">
              <div className="card-media card-media-square">
                <SmartImage
                  src={col.cover_image_url}
                  thumbSrc={col.cover_thumbnail_url}
                  alt={col.title}
                />
              </div>
              <div className="card-body">
                <div className="card-meta">
                  <span className="badge badge-terra">{col.year}</span>
                  {!col.is_public && (
                    <span className="badge badge-private">
                      <Lock size={11} /> Members Only
                    </span>
                  )}
                  <span>{col.event_name}</span>
                </div>
                <h3>{col.title}</h3>
                <p className="muted" style={{ fontSize: '0.86rem', margin: 0 }}>{col.description}</p>
                <div className="card-footer">
                  <span>{col.item_count} items</span>
                  <span style={{ color: 'var(--brand-green)', fontWeight: 600 }}>View collection &rarr;</span>
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* Search & Filter Explorer */}
        <h2 style={{ fontSize: '1.35rem', marginBottom: '0.85rem' }}>Search &amp; Filter All Records</h2>
        <div className="filter-bar">
          <div style={{ flex: '1 1 240px', position: 'relative' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }}
            />
            <input
              type="search"
              id="archive-search-input"
              className="input"
              style={{ paddingLeft: '2.25rem' }}
              placeholder="Search title, contributor, event, or tag..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <select
            className="select"
            style={{ width: 'auto', minWidth: '120px' }}
            value={year}
            onChange={(e) => setYear(e.target.value)}
            aria-label="Filter by year"
          >
            <option value="">All years</option>
            {facets.years.map((y) => (
              <option key={y} value={String(y)}>{y}</option>
            ))}
          </select>

          <select
            className="select"
            style={{ width: 'auto', minWidth: '170px' }}
            value={event}
            onChange={(e) => setEvent(e.target.value)}
            aria-label="Filter by event"
          >
            <option value="all">All events</option>
            {facets.events.map((ev) => (
              <option key={ev} value={ev}>{ev}</option>
            ))}
          </select>

          <select
            className="select"
            style={{ width: 'auto', minWidth: '140px' }}
            value={mediaType}
            onChange={(e) => setMediaType(e.target.value)}
            aria-label="Filter by media type"
          >
            <option value="all">All media types</option>
            <option value="photo">Photos</option>
            <option value="video">Videos</option>
            <option value="document">Documents</option>
            <option value="audio">Audio</option>
          </select>

          {(q || year || event !== 'all' || mediaType !== 'all') && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setQ('');
                setYear('');
                setEvent('all');
                setMediaType('all');
              }}
            >
              Reset
            </button>
          )}
        </div>

        {loading ? (
          <p className="muted">Searching archive records…</p>
        ) : items.length === 0 ? (
          <div className="form-card">No archive records match your filters.</div>
        ) : (
          <div className="grid-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="card card-hover"
                style={{ cursor: 'pointer' }}
                onClick={() => openItem(item)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && openItem(item)}
              >
                <div className="card-media card-media-square">
                  <SmartImage src={item.media_url} thumbSrc={item.thumbnail_url} alt={item.title} />
                </div>
                <div className="card-body">
                  <div className="card-meta">
                    <span className="badge badge-green">
                      <MediaTypeIcon type={item.media_type} /> {item.media_type}
                    </span>
                    <span className="badge badge-terra">{item.year}</span>
                    {!item.is_public && (
                      <span className="badge badge-private">
                        <Lock size={11} /> Private
                      </span>
                    )}
                  </div>
                  <h3 style={{ fontSize: '1.08rem' }}>{item.title}</h3>
                  <div className="muted" style={{ fontSize: '0.82rem' }}>
                    {item.event_name} · {item.contributor_name}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox & Metadata Modal */}
      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)} role="dialog" aria-modal="true">
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-media">
              {selected.media_type === 'video' && selected.external_video_url ? (
                <div style={{ padding: '3rem 2rem', textAlign: 'center', color: '#fff' }}>
                  <Film size={44} style={{ margin: '0 auto 1rem', opacity: 0.85 }} />
                  <p style={{ marginBottom: '1.1rem', maxWidth: '46ch' }}>
                    Video is hosted externally to keep community bandwidth costs low and ensure smooth
                    playback for diaspora members.
                  </p>
                  <a
                    href={selected.external_video_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-accent"
                  >
                    Watch External Video <ExternalLink size={15} />
                  </a>
                </div>
              ) : (
                <img
                  src={dataSaver ? selected.thumbnail_url || selected.media_url : selected.media_url}
                  alt={selected.title}
                />
              )}
            </div>

            <div className="modal-details">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                <div>
                  <div className="card-meta" style={{ marginBottom: '0.4rem' }}>
                    <span className="badge badge-green">
                      <MediaTypeIcon type={selected.media_type} /> {selected.media_type}
                    </span>
                    <span className="badge badge-terra">{selected.year}</span>
                    {!selected.is_public && (
                      <span className="badge badge-private">
                        <Lock size={11} /> Restricted
                      </span>
                    )}
                  </div>
                  <h2 style={{ fontSize: '1.45rem' }}>{selected.title}</h2>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setSelected(null)}
                  aria-label="Close modal"
                >
                  <X size={16} />
                </button>
              </div>

              {selected.description && (
                <p style={{ margin: '0.75rem 0 0', color: 'var(--ink-secondary)' }}>
                  {selected.description}
                </p>
              )}

              <div className="meta-grid">
                <div><strong>Event:</strong> {selected.event_name}</div>
                <div><strong>Year:</strong> {selected.year}</div>
                <div><strong>Location:</strong> {selected.location || 'Community'}</div>
                <div><strong>Contributor / Source:</strong> {selected.contributor_name}</div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <strong>Rights &amp; Permission Note:</strong>{' '}
                  {selected.rights_note || 'Community Archive License — credit contributor on reuse.'}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div className="tag-row">
                  {selected.tags?.map((t) => (
                    <span key={t} className="tag-pill">#{t}</span>
                  ))}
                </div>
                {selected.is_public && selected.allow_download && selected.media_url && (
                  <a
                    href={selected.media_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      trackEvent({
                        eventType: 'download',
                        path: selected.media_url,
                        entityType: 'archive_item',
                        entityId: selected.id,
                        entityTitle: selected.title,
                      })
                    }
                  >
                    <Download size={14} /> Open / Download Original
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
