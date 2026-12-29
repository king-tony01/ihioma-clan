'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, BookOpen, Clock } from 'lucide-react';
import { apiFetch, formatDate, trackEvent } from '@/lib/api';
import { SmartImage } from '@/components/SmartImage';
import { ShareButtons } from '@/components/ShareButtons';
import { AdPlacement, AdPlacementCard } from '@/components/AdPlacementCard';

interface BlogPost {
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
  author_role_label?: string;
  read_time_minutes: number;
  series_title?: string;
  series_description?: string;
  published_at: string;
}

export default function BlogDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [related, setRelated] = useState<Array<Partial<BlogPost>>>([]);
  const [ad, setAd] = useState<AdPlacement | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slug) return;
    apiFetch<{ post: BlogPost; related: Array<Partial<BlogPost>> }>(`/api/blog/${slug}`)
      .then((res) => {
        setPost(res.post);
        setRelated(res.related);
        trackEvent({
          eventType: 'blog_view',
          path: `/blog/${slug}`,
          entityType: 'blog',
          entityId: res.post.id,
          entityTitle: res.post.title,
        });
      })
      .catch((err) => setError(err.message));

    apiFetch<{ ad: AdPlacement | null }>('/api/public/ads/blog_sidebar_labeled')
      .then((res) => setAd(res.ad))
      .catch(() => {});
  }, [slug]);

  if (error) {
    return (
      <div className="reading-container" style={{ padding: '4rem 1.25rem' }}>
        <div className="alert alert-error">{error}</div>
        <Link href="/blog" className="btn btn-outline btn-sm">&larr; Back to Blog</Link>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="reading-container" style={{ padding: '4rem 1.25rem' }}>
        <p className="muted">Loading essay…</p>
      </div>
    );
  }

  return (
    <article>
      <header className="article-hero">
        <div className="reading-container">
          <Link href="/blog" className="btn btn-ghost btn-sm" style={{ paddingLeft: 0, marginBottom: '0.8rem' }}>
            <ArrowLeft size={15} /> Back to Blog &amp; History
          </Link>
          <div className="card-meta" style={{ marginBottom: '0.7rem' }}>
            {post.series_title && (
              <span className="badge badge-gold">
                <BookOpen size={12} /> {post.series_title}
              </span>
            )}
            <span className="badge">{post.category}</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
              <Clock size={13} /> {post.read_time_minutes} min read
            </span>
          </div>
          <h1 style={{ fontSize: 'clamp(1.9rem, 3.6vw, 2.75rem)' }}>{post.title}</h1>
          <p className="lead" style={{ marginTop: '0.85rem' }}>{post.summary}</p>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginTop: '1.25rem' }}>
            <div style={{ fontSize: '0.88rem' }}>
              <strong>{post.author_name}</strong>
              {post.author_role_label && (
                <span className="muted"> · {post.author_role_label}</span>
              )}
              <div className="muted" style={{ fontSize: '0.8rem' }}>Published {formatDate(post.published_at)}</div>
            </div>
            <ShareButtons title={post.title} path={`/blog/${post.slug}`} />
          </div>
        </div>
      </header>

      <div className="reading-container" style={{ paddingBottom: '3.5rem' }}>
        {post.featured_image_url && (
          <SmartImage
            src={post.featured_image_url}
            thumbSrc={post.featured_thumbnail_url}
            alt={post.title}
            className="article-cover"
            preferFull
          />
        )}

        <div className="article-prose">
          {post.body.split(/\n\n+/).map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>

        <div className="form-card" style={{ marginTop: '2.25rem', background: 'var(--bg-tint)' }}>
          <div className="eyebrow" style={{ marginBottom: '0.25rem' }}>Contributor Profile</div>
          <h3 style={{ fontSize: '1.15rem' }}>{post.author_name}</h3>
          <p className="muted" style={{ margin: '0.35rem 0 0', fontSize: '0.9rem' }}>
            {post.author_role_label || 'Community Contributor'} — contributing documented local
            history and educational guides to preserve our shared records.
          </p>
        </div>

        {ad && (
          <div style={{ marginTop: '2rem' }}>
            <AdPlacementCard ad={ad} />
          </div>
        )}

        {related.length > 0 && (
          <div style={{ marginTop: '3rem' }}>
            <h2 style={{ fontSize: '1.4rem', marginBottom: '1rem' }}>Related Essays</h2>
            <div className="grid-2">
              {related.map((r) => (
                <Link key={r.id} href={`/blog/${r.slug}`} className="card card-hover">
                  <div className="card-body">
                    <span className="badge badge-gold" style={{ alignSelf: 'flex-start' }}>{r.category}</span>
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
