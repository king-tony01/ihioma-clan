'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, formatDate, trackEvent } from '@/lib/api';
import { SmartImage } from '@/components/SmartImage';

interface NewsArticle {
  id: string;
  title: string;
  slug: string;
  summary: string;
  category: string;
  featured_image_url?: string;
  featured_thumbnail_url?: string;
  author_name: string;
  is_breaking: boolean;
  published_at: string;
}

const CATEGORIES = ['all', 'community', 'carnival', 'development', 'diaspora', 'announcements'];

export default function NewsPage() {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    trackEvent({ eventType: 'page_view', path: '/news' });
  }, []);

  useEffect(() => {
    setLoading(true);
    apiFetch<{ articles: NewsArticle[] }>(`/api/news?category=${category}&limit=30`)
      .then((res) => setArticles(res.articles))
      .finally(() => setLoading(false));
  }, [category]);

  return (
    <section className="section">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="eyebrow">Community Newsroom</span>
            <h1>News &amp; Announcements</h1>
            <p className="lead" style={{ marginTop: '0.5rem', maxWidth: '58ch' }}>
              Verified updates covering local development, annual carnival logistics, town union
              notices, and diaspora initiatives.
            </p>
          </div>
          <Link href="/submit?type=news_tip" className="btn btn-outline btn-sm">
            Send a News Tip
          </Link>
        </div>

        <div className="pill-tabs" role="tablist" aria-label="News categories">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`pill-tab ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat === 'all' ? 'All updates' : cat.charAt(0).toUpperCase() + cat.slice(1)}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="muted">Loading community news…</p>
        ) : articles.length === 0 ? (
          <div className="form-card">No published articles found in this category yet.</div>
        ) : (
          <div className="grid-3">
            {articles.map((item) => (
              <Link key={item.id} href={`/news/${item.slug}`} className="card card-hover">
                <div className="card-media">
                  <SmartImage
                    src={item.featured_image_url}
                    thumbSrc={item.featured_thumbnail_url}
                    alt={item.title}
                  />
                </div>
                <div className="card-body">
                  <div className="card-meta">
                    <span className={`badge ${item.is_breaking ? 'badge-breaking' : 'badge-green'}`}>
                      {item.is_breaking ? 'Breaking' : item.category}
                    </span>
                    <span>{formatDate(item.published_at)}</span>
                  </div>
                  <h3>{item.title}</h3>
                  <p className="muted" style={{ fontSize: '0.9rem', margin: 0 }}>
                    {item.summary}
                  </p>
                  <div className="card-footer">
                    <span>By {item.author_name}</span>
                    <span style={{ color: 'var(--brand-green)', fontWeight: 600 }}>Read &rarr;</span>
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
