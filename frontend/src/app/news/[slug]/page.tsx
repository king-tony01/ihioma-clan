'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Eye } from 'lucide-react';
import { apiFetch, formatDate, trackEvent } from '@/lib/api';
import { SmartImage } from '@/components/SmartImage';
import { ShareButtons } from '@/components/ShareButtons';
import { AdPlacement, AdPlacementCard } from '@/components/AdPlacementCard';

interface Article {
  id: string;
  title: string;
  slug: string;
  summary: string;
  body: string;
  category: string;
  tags: string[];
  featured_image_url?: string;
  featured_thumbnail_url?: string;
  author_name: string;
  editor_name?: string;
  is_breaking: boolean;
  view_count: number;
  published_at: string;
}

export default function NewsDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [article, setArticle] = useState<Article | null>(null);
  const [related, setRelated] = useState<Array<Partial<Article>>>([]);
  const [ad, setAd] = useState<AdPlacement | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slug) return;
    apiFetch<{ article: Article; related: Array<Partial<Article>> }>(`/api/news/${slug}`)
      .then((res) => {
        setArticle(res.article);
        setRelated(res.related);
        trackEvent({
          eventType: 'news_view',
          path: `/news/${slug}`,
          entityType: 'news',
          entityId: res.article.id,
          entityTitle: res.article.title,
        });
      })
      .catch((err) => setError(err.message));

    apiFetch<{ ad: AdPlacement | null }>('/api/public/ads/news_inline_labeled')
      .then((res) => setAd(res.ad))
      .catch(() => {});
  }, [slug]);

  if (error) {
    return (
      <div className="reading-container" style={{ padding: '4rem 1.25rem' }}>
        <div className="alert alert-error">{error}</div>
        <Link href="/news" className="btn btn-outline btn-sm">&larr; Back to News</Link>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="reading-container" style={{ padding: '4rem 1.25rem' }}>
        <p className="muted">Loading article…</p>
      </div>
    );
  }

  return (
    <article>
      <header className="article-hero">
        <div className="reading-container">
          <Link href="/news" className="btn btn-ghost btn-sm" style={{ paddingLeft: 0, marginBottom: '0.8rem' }}>
            <ArrowLeft size={15} /> Back to News
          </Link>
          <div className="card-meta" style={{ marginBottom: '0.75rem' }}>
            <span className={`badge ${article.is_breaking ? 'badge-breaking' : 'badge-green'}`}>
              {article.is_breaking ? 'Breaking' : article.category}
            </span>
            <span>{formatDate(article.published_at)}</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
              <Eye size={13} /> {article.view_count} views
            </span>
          </div>
          <h1 style={{ fontSize: 'clamp(1.9rem, 3.6vw, 2.75rem)' }}>{article.title}</h1>
          <p className="lead" style={{ marginTop: '0.85rem' }}>{article.summary}</p>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginTop: '1.25rem' }}>
            <div style={{ fontSize: '0.88rem' }}>
              <strong>By {article.author_name}</strong>
              {article.editor_name && (
                <span className="muted"> · Edited by {article.editor_name}</span>
              )}
            </div>
            <ShareButtons title={article.title} path={`/news/${article.slug}`} />
          </div>
        </div>
      </header>

      <div className="reading-container" style={{ paddingBottom: '3.5rem' }}>
        {article.featured_image_url && (
          <SmartImage
            src={article.featured_image_url}
            thumbSrc={article.featured_thumbnail_url}
            alt={article.title}
            className="article-cover"
            preferFull
          />
        )}

        <div className="article-prose">
          {article.body.split(/\n\n+/).map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>

        {article.tags?.length > 0 && (
          <div className="tag-row" style={{ marginTop: '2rem', paddingTop: '1.2rem', borderTop: '1px solid var(--border)' }}>
            {article.tags.map((t) => (
              <Link key={t} href={`/search?q=${encodeURIComponent(t)}`} className="tag-pill">
                #{t}
              </Link>
            ))}
          </div>
        )}

        {ad && (
          <div style={{ marginTop: '2.25rem' }}>
            <AdPlacementCard ad={ad} />
          </div>
        )}

        {related.length > 0 && (
          <div style={{ marginTop: '3rem' }}>
            <h2 style={{ fontSize: '1.4rem', marginBottom: '1rem' }}>Related Updates</h2>
            <div className="grid-2">
              {related.map((r) => (
                <Link key={r.id} href={`/news/${r.slug}`} className="card card-hover">
                  <div className="card-body">
                    <span className="badge badge-green" style={{ alignSelf: 'flex-start' }}>{r.category}</span>
                    <h3 style={{ fontSize: '1.05rem' }}>{r.title}</h3>
                    <p className="muted" style={{ fontSize: '0.84rem', margin: 0 }}>{r.summary}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
