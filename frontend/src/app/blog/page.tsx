'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { apiFetch, formatDate, trackEvent } from '@/lib/api';
import { SmartImage } from '@/components/SmartImage';

interface BlogSeries {
  id: string;
  title: string;
  slug: string;
  description: string;
  post_count: number;
}

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  summary: string;
  category: string;
  series_title?: string;
  series_slug?: string;
  featured_image_url?: string;
  featured_thumbnail_url?: string;
  author_name: string;
  author_role_label?: string;
  read_time_minutes: number;
  published_at: string;
}

export default function BlogPage() {
  const [series, setSeries] = useState<BlogSeries[]>([]);
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [activeSeries, setActiveSeries] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    trackEvent({ eventType: 'page_view', path: '/blog' });
    apiFetch<{ series: BlogSeries[] }>('/api/blog/series')
      .then((res) => setSeries(res.series))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const qs = activeSeries ? `?series=${encodeURIComponent(activeSeries)}` : '';
    apiFetch<{ posts: BlogPost[] }>(`/api/blog${qs}`)
      .then((res) => setPosts(res.posts))
      .finally(() => setLoading(false));
  }, [activeSeries]);

  return (
    <section className="section">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="eyebrow">Educational Blog &amp; Essays</span>
            <h1>History, Culture &amp; Guides</h1>
            <p className="lead" style={{ marginTop: '0.5rem', maxWidth: '60ch' }}>
              Long-form stories, curated series, and practical guides helping younger generations
              and diaspora members understand our heritage.
            </p>
          </div>
          <Link href="/submit?type=blog_post" className="btn btn-outline btn-sm">
            Contribute an Essay
          </Link>
        </div>

        {series.length > 0 && (
          <div className="grid-2" style={{ marginBottom: '2rem' }}>
            {series.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSeries(activeSeries === s.slug ? '' : s.slug)}
                className="card card-hover"
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  borderColor: activeSeries === s.slug ? 'var(--brand-green)' : undefined,
                  background: activeSeries === s.slug ? 'var(--brand-green-soft)' : undefined,
                }}
              >
                <div className="card-body">
                  <div className="card-meta">
                    <span className="badge badge-gold">
                      <BookOpen size={12} /> Series · {s.post_count} essays
                    </span>
                    {activeSeries === s.slug && <span className="badge badge-green">Filtering</span>}
                  </div>
                  <h3>{s.title}</h3>
                  <p className="muted" style={{ fontSize: '0.88rem', margin: 0 }}>{s.description}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {activeSeries && (
          <div style={{ marginBottom: '1.25rem' }}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveSeries('')}>
              &times; Clear series filter
            </button>
          </div>
        )}

        {loading ? (
          <p className="muted">Loading essays…</p>
        ) : (
          <div className="grid-3">
            {posts.map((post) => (
              <Link key={post.id} href={`/blog/${post.slug}`} className="card card-hover">
                <div className="card-media">
                  <SmartImage
                    src={post.featured_image_url}
                    thumbSrc={post.featured_thumbnail_url}
                    alt={post.title}
                  />
                </div>
                <div className="card-body">
                  <div className="card-meta">
                    <span className="badge badge-gold">{post.series_title || post.category}</span>
                    <span>{post.read_time_minutes} min read</span>
                  </div>
                  <h3>{post.title}</h3>
                  <p className="muted" style={{ fontSize: '0.89rem', margin: 0 }}>{post.summary}</p>
                  <div className="card-footer">
                    <span>{post.author_name}</span>
                    <span>{formatDate(post.published_at)}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
