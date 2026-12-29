'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Calendar, MapPin, Search, Upload, Shield, BookOpen, Images } from 'lucide-react';
import { apiFetch, formatDate, formatNaira, formatTier, trackEvent } from '@/lib/api';
import { SmartImage } from '@/components/SmartImage';
import { AdPlacement, AdPlacementCard } from '@/components/AdPlacementCard';

interface HomeData {
  settings: {
    identity?: {
      platformName?: string;
      tagline?: string;
      annualHostingGoalNgn?: number;
    };
  };
  breaking: { id: string; title: string; slug: string; summary: string } | null;
  latestNews: Array<{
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
  }>;
  featuredArchives: Array<{
    id: string;
    title: string;
    slug: string;
    description: string;
    year: number;
    event_name: string;
    location?: string;
    cover_image_url?: string;
    cover_thumbnail_url?: string;
    item_count: number;
  }>;
  recentBlog: Array<{
    id: string;
    title: string;
    slug: string;
    summary: string;
    category: string;
    featured_image_url?: string;
    featured_thumbnail_url?: string;
    author_name: string;
    read_time_minutes: number;
    series_title?: string;
    published_at: string;
  }>;
  upcomingEvents: Array<{
    id: string;
    title: string;
    description?: string;
    event_date: string;
    location: string;
    category: string;
  }>;
  sponsors: Array<{
    id: string;
    name: string;
    tier: string;
    logo_text?: string;
    covers_label?: string;
    annual_contribution_ngn: number;
  }>;
  footerAd: AdPlacement | null;
  stats: {
    archive_items: number;
    collections: number;
    news_count: number;
    blog_count: number;
    total_sponsored: number;
  };
}

export default function HomePage() {
  const router = useRouter();
  const [data, setData] = useState<HomeData | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    trackEvent({ eventType: 'page_view', path: '/' });
    apiFetch<HomeData>('/api/public/home')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q) router.push(`/search?q=${encodeURIComponent(q)}`);
    else router.push('/archives');
  };

  const primaryArchive = data?.featuredArchives[0];
  const hostingGoal = data?.settings?.identity?.annualHostingGoalNgn || 1800000;
  const coveragePct = data
    ? Math.min(100, Math.round((data.stats.total_sponsored / hostingGoal) * 100))
    : 0;

  return (
    <>
      {data?.breaking && (
        <div className="breaking-strip">
          <div className="container breaking-inner">
            <span className="badge badge-breaking">Update</span>
            <Link
              href={`/news/${data.breaking.slug}`}
              style={{ fontWeight: 600, color: '#7a2018' }}
            >
              {data.breaking.title}
            </Link>
            <Link
              href={`/news/${data.breaking.slug}`}
              style={{ marginLeft: 'auto', fontSize: '0.82rem', color: '#7a2018', textDecoration: 'underline' }}
            >
              Read notice
            </Link>
          </div>
        </div>
      )}

      <section className="hero-section">
        <div className="container hero-grid">
          <div>
            <span className="eyebrow">Community-Owned Digital Home</span>
            <h1>Our stories, carnival heritage, and local history — preserved together.</h1>
            <p className="lead" style={{ marginTop: '0.95rem', maxWidth: '52ch' }}>
              {data?.settings?.identity?.tagline ||
                'Preserving annual carnival media, historical records, community news, and educational articles — lightweight and accessible at home and across the diaspora.'}
            </p>

            <form className="hero-search-form" onSubmit={handleSearch} role="search">
              <input
                type="search"
                id="hero-search-input"
                className="hero-search-input"
                placeholder="Search carnival years, elders, news, or history..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search community archives, news, and blog"
              />
              <button type="submit" className="btn btn-primary" id="hero-search-btn">
                <Search size={16} />
                Search
              </button>
            </form>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', marginTop: '1rem' }}>
              <Link href="/archives" className="btn btn-outline btn-sm">
                <Images size={15} /> Browse Archives
              </Link>
              <Link href="/submit" className="btn btn-ghost btn-sm">
                <Upload size={15} /> Contribute a Story or Photo
              </Link>
            </div>

            {data && (
              <div className="hero-metrics">
                <div>
                  <div className="hero-metric-val">{data.stats.archive_items}</div>
                  <div className="hero-metric-label">Preserved Archive Items</div>
                </div>
                <div>
                  <div className="hero-metric-val">{data.stats.collections}</div>
                  <div className="hero-metric-label">Public Collections</div>
                </div>
                <div>
                  <div className="hero-metric-val">{data.stats.news_count + data.stats.blog_count}</div>
                  <div className="hero-metric-label">News &amp; History Articles</div>
                </div>
                <div>
                  <div className="hero-metric-val">{coveragePct}%</div>
                  <div className="hero-metric-label">2026 Hosting Sponsored</div>
                </div>
              </div>
            )}
          </div>

          {primaryArchive && (
            <Link href={`/archives/${primaryArchive.slug}`} className="hero-feature-card">
              <div className="hero-feature-media">
                <SmartImage
                  src={primaryArchive.cover_image_url}
                  thumbSrc={primaryArchive.cover_thumbnail_url}
                  alt={primaryArchive.title}
                  preferFull
                />
              </div>
              <div className="hero-feature-body">
                <div className="card-meta" style={{ marginBottom: '0.45rem' }}>
                  <span className="badge badge-terra">Featured Archive · {primaryArchive.year}</span>
                  <span>{primaryArchive.item_count} preserved items</span>
                </div>
                <h3 style={{ fontSize: '1.35rem', marginBottom: '0.4rem' }}>
                  {primaryArchive.title}
                </h3>
                <p className="muted" style={{ fontSize: '0.9rem', margin: 0 }}>
                  {primaryArchive.description}
                </p>
              </div>
            </Link>
          )}
        </div>
      </section>

      {error && (
        <div className="container" style={{ marginTop: '1.5rem' }}>
          <div className="alert alert-error">Could not load community feed: {error}</div>
        </div>
      )}

      {/* Latest News + Upcoming Events */}
      <section className="section">
        <div className="container home-split">
          <div>
            <div className="section-head">
              <div>
                <span className="eyebrow">Community Newsroom</span>
                <h2>Latest News &amp; Notices</h2>
              </div>
              <Link href="/news" className="btn btn-ghost btn-sm">
                All news <ArrowRight size={15} />
              </Link>
            </div>

            <div className="grid-2">
              {data?.latestNews.map((item) => (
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
                    <h3 style={{ fontSize: '1.12rem' }}>{item.title}</h3>
                    <p className="muted" style={{ fontSize: '0.88rem', margin: 0 }}>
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
          </div>

          <div>
            <div className="section-head">
              <div>
                <span className="eyebrow">Calendar</span>
                <h2>Upcoming Events</h2>
              </div>
            </div>
            <div className="events-box">
              {data?.upcomingEvents.map((ev) => {
                const d = new Date(ev.event_date);
                return (
                  <div key={ev.id} className="event-item">
                    <div className="event-date-box">
                      <span className="event-date-month">
                        {d.toLocaleDateString('en-GB', { month: 'short' })}
                      </span>
                      <span className="event-date-day">{d.getDate()}</span>
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.96rem', lineHeight: 1.3 }}>
                        {ev.title}
                      </div>
                      <div className="muted" style={{ fontSize: '0.82rem', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <MapPin size={13} /> {ev.location}
                      </div>
                      {ev.description && (
                        <p className="muted" style={{ fontSize: '0.83rem', margin: '0.35rem 0 0' }}>
                          {ev.description}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}

              <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
                <Link href="/submit" className="btn btn-outline btn-sm" style={{ width: '100%' }}>
                  <Calendar size={14} /> Submit an Event or Announcement
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Carnival & History Archives */}
      <section className="section section-tint">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Permanent Preservation</span>
              <h2>Carnival &amp; Heritage Collections</h2>
            </div>
            <Link href="/archives" className="btn btn-primary btn-sm">
              Explore Full Archive <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid-3">
            {data?.featuredArchives.map((col) => (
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
                    <span>{col.event_name}</span>
                  </div>
                  <h3>{col.title}</h3>
                  <p className="muted" style={{ fontSize: '0.88rem', margin: 0 }}>
                    {col.description}
                  </p>
                  <div className="card-footer">
                    <span>{col.item_count} public records</span>
                    <span style={{ color: 'var(--brand-green)', fontWeight: 600 }}>Open gallery &rarr;</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Educational Blog & History Series */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Learn &amp; Remember</span>
              <h2>Educational Blog &amp; History Essays</h2>
            </div>
            <Link href="/blog" className="btn btn-ghost btn-sm">
              All essays <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid-3">
            {data?.recentBlog.map((post) => (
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
                    {post.series_title ? (
                      <span className="badge badge-gold">
                        <BookOpen size={11} /> {post.series_title}
                      </span>
                    ) : (
                      <span className="badge">{post.category}</span>
                    )}
                    <span>{post.read_time_minutes} min read</span>
                  </div>
                  <h3 style={{ fontSize: '1.15rem' }}>{post.title}</h3>
                  <p className="muted" style={{ fontSize: '0.88rem', margin: 0 }}>
                    {post.summary}
                  </p>
                  <div className="card-footer">
                    <span>{post.author_name}</span>
                    <span>{formatDate(post.published_at)}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Community Sponsorship Acknowledgment (Primary Funding Model) */}
      <section className="section section-tint">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Primary Funding · Trust First</span>
              <h2>Community Sponsors Keeping the Archive Free</h2>
              <p className="muted" style={{ margin: '0.35rem 0 0', maxWidth: '62ch' }}>
                Hosting, storage, backups, and domain costs are underwritten primarily by community
                patrons and local businesses — not intrusive advertising.
              </p>
            </div>
            <Link href="/sponsorship" className="btn btn-outline btn-sm">
              <Shield size={14} /> View Transparency Ledger
            </Link>
          </div>

          {data && (
            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem', marginBottom: '0.4rem' }}>
                <strong>
                  {formatNaira(data.stats.total_sponsored)} raised of {formatNaira(hostingGoal)} annual goal
                </strong>
                <span style={{ color: 'var(--brand-green)', fontWeight: 700 }}>{coveragePct}% covered</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${coveragePct}%` }} />
              </div>
            </div>
          )}

          <div className="sponsors-grid">
            {data?.sponsors.map((sp) => (
              <div key={sp.id} className="sponsor-card">
                <div className="sponsor-monogram">{sp.logo_text || sp.name.slice(0, 3)}</div>
                <div style={{ fontWeight: 700, fontSize: '0.96rem', marginTop: '0.2rem' }}>
                  {sp.name}
                </div>
                <span className="badge badge-green" style={{ alignSelf: 'flex-start' }}>
                  {formatTier(sp.tier)}
                </span>
                {sp.covers_label && (
                  <div className="muted" style={{ fontSize: '0.8rem', marginTop: '0.15rem' }}>
                    Supports: {sp.covers_label}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Clearly Separated Secondary Ad Placement */}
      {data?.footerAd && (
        <section className="section" style={{ paddingBottom: '1.5rem' }}>
          <div className="container">
            <AdPlacementCard ad={data.footerAd} />
          </div>
        </section>
      )}
    </>
  );
}
