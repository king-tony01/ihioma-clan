'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Download, Lock, MapPin, X, Film, ExternalLink } from 'lucide-react';
import { apiFetch, trackEvent } from '@/lib/api';
import { useApp } from '@/lib/context';
import { SmartImage } from '@/components/SmartImage';
import { ShareButtons } from '@/components/ShareButtons';
import { ArchiveCollection, ArchiveItem, MediaTypeIcon } from '../page';

export default function CollectionDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { token, dataSaver } = useApp();
  const [collection, setCollection] = useState<ArchiveCollection | null>(null);
  const [items, setItems] = useState<ArchiveItem[]>([]);
  const [selected, setSelected] = useState<ArchiveItem | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slug) return;
    apiFetch<{ collection: ArchiveCollection; items: ArchiveItem[] }>(
      `/api/archives/collections/${slug}`,
      {},
      token
    )
      .then((res) => {
        setCollection(res.collection);
        setItems(res.items);
        trackEvent({
          eventType: 'archive_view',
          path: `/archives/${slug}`,
          entityType: 'archive_collection',
          entityId: res.collection.id,
          entityTitle: res.collection.title,
        });
      })
      .catch((err) => setError(err.message));
  }, [slug, token]);

  if (error) {
    return (
      <section className="section">
        <div className="reading-container">
          <div className="alert alert-error">{error}</div>
          <Link href="/archives" className="btn btn-outline btn-sm">&larr; Back to Archives</Link>
        </div>
      </section>
    );
  }

  if (!collection) {
    return (
      <section className="section">
        <div className="container">
          <p className="muted">Loading collection…</p>
        </div>
      </section>
    );
  }

  return (
    <section className="section">
      <div className="container">
        <Link href="/archives" className="btn btn-ghost btn-sm" style={{ paddingLeft: 0, marginBottom: '1rem' }}>
          <ArrowLeft size={15} /> Back to All Archives
        </Link>

        <div className="section-head" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '1.5rem' }}>
          <div>
            <div className="card-meta" style={{ marginBottom: '0.5rem' }}>
              <span className="badge badge-terra">{collection.year}</span>
              <span className="badge badge-green">{collection.event_name}</span>
              {!collection.is_public && (
                <span className="badge badge-private">
                  <Lock size={11} /> Restricted Collection
                </span>
              )}
              {collection.location && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  <MapPin size={13} /> {collection.location}
                </span>
              )}
            </div>
            <h1>{collection.title}</h1>
            <p className="lead" style={{ marginTop: '0.6rem', maxWidth: '66ch' }}>
              {collection.description}
            </p>
            <div style={{ marginTop: '1rem' }}>
              <ShareButtons title={collection.title} path={`/archives/${collection.slug}`} />
            </div>
          </div>
          <div className="muted" style={{ fontSize: '0.86rem' }}>
            {items.length} preserved record{items.length === 1 ? '' : 's'}
          </div>
        </div>

        {/* Note: No ads are ever rendered inside archive collections (especially private archives) */}
        <div className="grid-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="card card-hover"
              style={{ cursor: 'pointer' }}
              onClick={() => setSelected(item)}
            >
              <div className="card-media card-media-square">
                <SmartImage src={item.media_url} thumbSrc={item.thumbnail_url} alt={item.title} />
              </div>
              <div className="card-body">
                <div className="card-meta">
                  <span className="badge badge-green">
                    <MediaTypeIcon type={item.media_type} /> {item.media_type}
                  </span>
                  <span>{item.year}</span>
                </div>
                <h3 style={{ fontSize: '1.08rem' }}>{item.title}</h3>
                {item.description && (
                  <p className="muted" style={{ fontSize: '0.84rem', margin: 0 }}>{item.description}</p>
                )}
                <div className="card-footer">
                  <span>{item.contributor_name}</span>
                  <span style={{ color: 'var(--brand-green)', fontWeight: 600 }}>Inspect &rarr;</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-media">
              {selected.media_type === 'video' && selected.external_video_url ? (
                <div style={{ padding: '3rem 2rem', textAlign: 'center', color: '#fff' }}>
                  <Film size={44} style={{ margin: '0 auto 1rem' }} />
                  <p>Externally hosted video stream (low-bandwidth archive policy).</p>
                  <a href={selected.external_video_url} target="_blank" rel="noopener noreferrer" className="btn btn-accent">
                    Watch Video <ExternalLink size={15} />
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
                <h2>{selected.title}</h2>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelected(null)}>
                  <X size={16} />
                </button>
              </div>
              <p className="muted">{selected.description}</p>
              <div className="meta-grid">
                <div><strong>Event:</strong> {selected.event_name}</div>
                <div><strong>Year:</strong> {selected.year}</div>
                <div><strong>Location:</strong> {selected.location || 'Community'}</div>
                <div><strong>Source:</strong> {selected.contributor_name}</div>
                <div style={{ gridColumn: '1 / -1' }}><strong>Rights:</strong> {selected.rights_note}</div>
              </div>
              {selected.is_public && selected.allow_download && (
                <div style={{ marginTop: '1.15rem', display: 'flex', justifyContent: 'flex-end' }}>
                  <a href={selected.media_url} target="_blank" rel="noopener noreferrer" download className="btn btn-primary btn-sm">
                    <Download size={14} /> Download Original
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
