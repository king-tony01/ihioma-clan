'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { apiFetch, formatDate } from '@/lib/api';

interface SearchResults {
  query: string;
  news: Array<{ id: string; title: string; slug: string; summary: string; category: string; published_at: string }>;
  blog: Array<{ id: string; title: string; slug: string; summary: string; category: string; read_time_minutes: number }>;
  collections: Array<{ id: string; title: string; slug: string; description: string; year: number }>;
  archives: Array<{ id: string; title: string; year: number; event_name: string; media_type: string; collection_slug: string }>;
}

function SearchContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialQ = searchParams.get('q') || '';
  const [input, setInput] = useState(initialQ);
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setInput(initialQ);
    if (!initialQ.trim()) {
      setResults(null);
      return;
    }
    setLoading(true);
    apiFetch<SearchResults>(`/api/public/search?q=${encodeURIComponent(initialQ)}`)
      .then(setResults)
      .finally(() => setLoading(false));
  }, [initialQ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(`/search?q=${encodeURIComponent(input.trim())}`);
  };

  const total = results
    ? results.news.length + results.blog.length + results.collections.length + results.archives.length
    : 0;

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: '900px' }}>
        <span className="eyebrow">Platform Search</span>
        <h1>Search News, Essays &amp; Archives</h1>

        <form onSubmit={handleSubmit} className="hero-search-form" style={{ maxWidth: '100%', marginBottom: '2rem' }}>
          <input
            type="search"
            className="hero-search-input"
            placeholder="Try searching: carnival, elders, civic hall, 1968, masquerade..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            <Search size={16} /> Search
          </button>
        </form>

        {loading && <p className="muted">Searching records…</p>}

        {results && !loading && (
          <>
            <p className="muted" style={{ marginBottom: '1.75rem' }}>
              Found <strong>{total}</strong> result{total === 1 ? '' : 's'} for &ldquo;{results.query}&rdquo;.
            </p>

            {results.collections.length > 0 && (
              <div style={{ marginBottom: '2rem' }}>
                <h2 style={{ fontSize: '1.3rem', marginBottom: '0.75rem' }}>Archive Collections</h2>
                <div className="grid-2">
                  {results.collections.map((c) => (
                    <Link key={c.id} href={`/archives/${c.slug}`} className="card card-hover">
                      <div className="card-body">
                        <span className="badge badge-terra" style={{ alignSelf: 'flex-start' }}>{c.year}</span>
                        <h3>{c.title}</h3>
                        <p className="muted" style={{ fontSize: '0.86rem', margin: 0 }}>{c.description}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {results.archives.length > 0 && (
              <div style={{ marginBottom: '2rem' }}>
                <h2 style={{ fontSize: '1.3rem', marginBottom: '0.75rem' }}>Archive Items</h2>
                <div className="grid-2">
                  {results.archives.map((it) => (
                    <Link key={it.id} href={`/archives/${it.collection_slug}`} className="card card-hover">
                      <div className="card-body">
                        <div className="card-meta">
                          <span className="badge badge-green">{it.media_type}</span>
                          <span>{it.year} · {it.event_name}</span>
                        </div>
                        <h3 style={{ fontSize: '1.05rem' }}>{it.title}</h3>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {results.news.length > 0 && (
              <div style={{ marginBottom: '2rem' }}>
                <h2 style={{ fontSize: '1.3rem', marginBottom: '0.75rem' }}>Community News</h2>
                <div className="grid-2">
                  {results.news.map((n) => (
                    <Link key={n.id} href={`/news/${n.slug}`} className="card card-hover">
                      <div className="card-body">
                        <div className="card-meta">
                          <span className="badge badge-green">{n.category}</span>
                          <span>{formatDate(n.published_at)}</span>
                        </div>
                        <h3 style={{ fontSize: '1.05rem' }}>{n.title}</h3>
                        <p className="muted" style={{ fontSize: '0.85rem', margin: 0 }}>{n.summary}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {results.blog.length > 0 && (
              <div>
                <h2 style={{ fontSize: '1.3rem', marginBottom: '0.75rem' }}>Blog &amp; History Essays</h2>
                <div className="grid-2">
                  {results.blog.map((b) => (
                    <Link key={b.id} href={`/blog/${b.slug}`} className="card card-hover">
                      <div className="card-body">
                        <div className="card-meta">
                          <span className="badge badge-gold">{b.category}</span>
                          <span>{b.read_time_minutes} min read</span>
                        </div>
                        <h3 style={{ fontSize: '1.05rem' }}>{b.title}</h3>
                        <p className="muted" style={{ fontSize: '0.85rem', margin: 0 }}>{b.summary}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="container section">Loading search…</div>}>
      <SearchContent />
    </Suspense>
  );
}
