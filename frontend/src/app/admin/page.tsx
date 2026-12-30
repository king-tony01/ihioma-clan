'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Newspaper,
  BookOpen,
  Images,
  Inbox,
  HeartHandshake,
  Users,
  LogOut,
  Check,
  X,
  Trash2,
  Plus,
  Globe2,
  Lock,
  Unlock,
} from 'lucide-react';
import { apiFetch, formatDate, formatNaira, formatRole, formatTier } from '@/lib/api';
import { useApp } from '@/lib/context';

type Tab = 'overview' | 'news' | 'blog' | 'archives' | 'submissions' | 'sponsors' | 'users';

interface OverviewData {
  counts: {
    news_published: number;
    news_draft: number;
    blog_published: number;
    archive_collections: number;
    archive_items_public: number;
    archive_items_private: number;
    total_events: number;
    total_views: number;
  };
  pendingSubmissions: number;
  traffic: {
    homeCount: number;
    diasporaCount: number;
    diasporaSharePercent: number;
    regions: Array<{ region_code: string; count: number }>;
  };
  topNews: Array<{ title: string; slug: string; view_count: number; category: string }>;
  topArchives: Array<{ title: string; view_count: number; year: number; media_type: string }>;
  funding: {
    total_sponsored: number;
    sponsor_count: number;
    annualGoalNgn: number;
    coveragePercent: number;
    ad_clicks: number;
    ad_impressions: number;
  };
}

export default function AdminPage() {
  const { user, token, authLoading, login, logout } = useApp();
  const [email, setEmail] = useState('admin@ihiomaclan-archive.org');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [tab, setTab] = useState<Tab>('overview');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Data slices
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [newsList, setNewsList] = useState<Array<Record<string, unknown>>>([]);
  const [blogList, setBlogList] = useState<Array<Record<string, unknown>>>([]);
  const [collections, setCollections] = useState<Array<Record<string, unknown>>>([]);
  const [archiveItems, setArchiveItems] = useState<Array<Record<string, unknown>>>([]);
  const [submissions, setSubmissions] = useState<Array<Record<string, unknown>>>([]);
  const [sponsors, setSponsors] = useState<Array<Record<string, unknown>>>([]);
  const [ads, setAds] = useState<Array<Record<string, unknown>>>([]);
  const [usersList, setUsersList] = useState<Array<Record<string, unknown>>>([]);
  const [sectionsList, setSectionsList] = useState<Array<Record<string, unknown>>>([]);

  const flash = (msg: string) => {
    setError('');
    setNotice(msg);
    setTimeout(() => setNotice(''), 4000);
  };

  const loadTabData = useCallback(
    async (activeTab: Tab) => {
      if (!token) return;
      try {
        if (activeTab === 'overview') {
          const data = await apiFetch<OverviewData>('/api/admin/overview', {}, token);
          setOverview(data);
        } else if (activeTab === 'news') {
          const res = await apiFetch<{ articles: Array<Record<string, unknown>> }>('/api/news?status=all&limit=50', {}, token);
          setNewsList(res.articles);
        } else if (activeTab === 'blog') {
          const res = await apiFetch<{ posts: Array<Record<string, unknown>> }>('/api/blog?status=all&limit=50', {}, token);
          setBlogList(res.posts);
        } else if (activeTab === 'archives') {
          const [cRes, iRes] = await Promise.all([
            apiFetch<{ collections: Array<Record<string, unknown>> }>('/api/archives/collections?includePrivate=true', {}, token),
            apiFetch<{ items: Array<Record<string, unknown>> }>('/api/archives/items?includePrivate=true', {}, token),
          ]);
          setCollections(cRes.collections);
          setArchiveItems(iRes.items);
        } else if (activeTab === 'submissions') {
          const res = await apiFetch<{ submissions: Array<Record<string, unknown>> }>('/api/submissions', {}, token);
          setSubmissions(res.submissions);
        } else if (activeTab === 'sponsors') {
          const [sRes, aRes] = await Promise.all([
            apiFetch<{ sponsors: Array<Record<string, unknown>> }>('/api/admin/sponsors', {}, token),
            apiFetch<{ ads: Array<Record<string, unknown>> }>('/api/admin/ads', {}, token),
          ]);
          setSponsors(sRes.sponsors);
          setAds(aRes.ads);
        } else if (activeTab === 'users') {
          const [uRes, secRes] = await Promise.all([
            apiFetch<{ users: Array<Record<string, unknown>> }>('/api/admin/users', {}, token),
            apiFetch<{ sections: Array<Record<string, unknown>> }>('/api/admin/sections', {}, token),
          ]);
          setUsersList(uRes.users);
          setSectionsList(secRes.sections);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load data');
      }
    },
    [token]
  );

  useEffect(() => {
    if (token) {
      loadTabData(tab);
      if (tab !== 'overview') {
        apiFetch<OverviewData>('/api/admin/overview', {}, token).then(setOverview).catch(() => {});
      }
    }
  }, [token, tab, loadTabData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setSigningIn(true);
    try {
      const res = await apiFetch<{ token: string; user: { id: string; email: string; fullName: string; role: string } }>(
        '/api/auth/login',
        { method: 'POST', body: JSON.stringify({ email, password }) }
      );
      login(res.token, res.user);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSigningIn(false);
    }
  };

  // News create form
  const [newNewsTitle, setNewNewsTitle] = useState('');
  const [newNewsSummary, setNewNewsSummary] = useState('');
  const [newNewsBody, setNewNewsBody] = useState('');
  const [newNewsCat, setNewNewsCat] = useState('community');
  const [newNewsStatus, setNewNewsStatus] = useState('published');
  const [newNewsBreaking, setNewNewsBreaking] = useState(false);
  const [newNewsImg, setNewNewsImg] = useState<File | null>(null);

  const handleCreateNews = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('title', newNewsTitle);
      fd.append('summary', newNewsSummary);
      fd.append('body', newNewsBody);
      fd.append('category', newNewsCat);
      fd.append('status', newNewsStatus);
      fd.append('isBreaking', String(newNewsBreaking));
      if (newNewsImg) fd.append('image', newNewsImg);
      await apiFetch('/api/news', { method: 'POST', body: fd }, token);
      setNewNewsTitle('');
      setNewNewsSummary('');
      setNewNewsBody('');
      setNewNewsImg(null);
      setNewNewsBreaking(false);
      flash('News article saved.');
      loadTabData('news');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save news');
    }
  };

  // Blog create form
  const [newBlogTitle, setNewBlogTitle] = useState('');
  const [newBlogSummary, setNewBlogSummary] = useState('');
  const [newBlogBody, setNewBlogBody] = useState('');
  const [newBlogCat, setNewBlogCat] = useState('history');
  const [newBlogStatus, setNewBlogStatus] = useState('published');
  const [newBlogImg, setNewBlogImg] = useState<File | null>(null);

  const handleCreateBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('title', newBlogTitle);
      fd.append('summary', newBlogSummary);
      fd.append('body', newBlogBody);
      fd.append('category', newBlogCat);
      fd.append('status', newBlogStatus);
      if (newBlogImg) fd.append('image', newBlogImg);
      await apiFetch('/api/blog', { method: 'POST', body: fd }, token);
      setNewBlogTitle('');
      setNewBlogSummary('');
      setNewBlogBody('');
      setNewBlogImg(null);
      flash('Blog essay saved.');
      loadTabData('blog');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save blog');
    }
  };

  // Archive Collection & Item forms
  const [colTitle, setColTitle] = useState('');
  const [colDesc, setColDesc] = useState('');
  const [colYear, setColYear] = useState('2026');
  const [colEvent, setColEvent] = useState('Annual Cultural Carnival');
  const [colPublic, setColPublic] = useState(true);

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('title', colTitle);
      fd.append('description', colDesc);
      fd.append('year', colYear);
      fd.append('eventName', colEvent);
      fd.append('isPublic', String(colPublic));
      await apiFetch('/api/archives/collections', { method: 'POST', body: fd }, token);
      setColTitle('');
      setColDesc('');
      flash('Archive collection created.');
      loadTabData('archives');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create collection');
    }
  };

  const [itemColId, setItemColId] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [itemContributor, setItemContributor] = useState('');
  const [itemYear, setItemYear] = useState('2026');
  const [itemEvent, setItemEvent] = useState('Annual Cultural Carnival');
  const [itemRights, setItemRights] = useState('Community Archive License — credit contributor.');
  const [itemPublic, setItemPublic] = useState(true);
  const [itemFile, setItemFile] = useState<File | null>(null);

  const handleUploadArchiveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const colId = itemColId || String(collections[0]?.id || '');
      if (!colId) {
        setError('Create an archive collection first.');
        return;
      }
      const fd = new FormData();
      fd.append('collectionId', colId);
      fd.append('title', itemTitle);
      fd.append('contributorName', itemContributor || user?.fullName || 'Archive Desk');
      fd.append('year', itemYear);
      fd.append('eventName', itemEvent);
      fd.append('rightsNote', itemRights);
      fd.append('isPublic', String(itemPublic));
      if (itemFile) fd.append('media', itemFile);
      await apiFetch('/api/archives/items', { method: 'POST', body: fd }, token);
      setItemTitle('');
      setItemContributor('');
      setItemFile(null);
      flash('Archive item uploaded with automatic low-bandwidth thumbnail.');
      loadTabData('archives');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  // Sponsor form
  const [spName, setSpName] = useState('');
  const [spTier, setSpTier] = useState('annual_sponsor');
  const [spAmount, setSpAmount] = useState('250000');
  const [spCovers, setSpCovers] = useState('Hosting & Backups');

  const handleAddSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(
        '/api/admin/sponsors',
        {
          method: 'POST',
          body: JSON.stringify({
            name: spName,
            tier: spTier,
            annualContributionNgn: Number(spAmount),
            coversLabel: spCovers,
          }),
        },
        token
      );
      setSpName('');
      flash('Community sponsor added.');
      loadTabData('sponsors');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add sponsor');
    }
  };

  // Ad form
  const [adName, setAdName] = useState('');
  const [adHeadline, setAdHeadline] = useState('');
  const [adDesc, setAdDesc] = useState('');
  const [adUrl, setAdUrl] = useState('https://example.com');
  const [adSlot, setAdSlot] = useState('homepage_footer_banner');

  const handleAddAd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(
        '/api/admin/ads',
        {
          method: 'POST',
          body: JSON.stringify({
            advertiserName: adName,
            headline: adHeadline,
            description: adDesc,
            targetUrl: adUrl,
            slot: adSlot,
          }),
        },
        token
      );
      setAdName('');
      setAdHeadline('');
      setAdDesc('');
      flash('Labeled ad placement saved.');
      loadTabData('sponsors');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add ad');
    }
  };

  const reviewSubmission = async (id: string, action: 'approve' | 'reject', publishNow = false) => {
    try {
      await apiFetch(
        `/api/submissions/${id}/review`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            action,
            publishNow,
            moderatorNotes: action === 'approve' ? 'Approved by moderator desk.' : 'Does not meet community guidelines.',
          }),
        },
        token
      );
      flash(action === 'approve' ? 'Submission approved.' : 'Submission rejected.');
      loadTabData('submissions');
      apiFetch<OverviewData>('/api/admin/overview', {}, token).then(setOverview).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review failed');
    }
  };

  if (authLoading) {
    return (
      <div className="container section">
        <p className="muted">Checking session…</p>
      </div>
    );
  }

  if (!user || !token) {
    return (
      <section className="section">
        <div className="container" style={{ maxWidth: '460px' }}>
          <div className="form-card">
            <span className="eyebrow">Staff &amp; Editor Desk</span>
            <h1 style={{ fontSize: '1.8rem', marginBottom: '0.4rem' }}>Admin Sign In</h1>
            <p className="muted" style={{ fontSize: '0.88rem', marginBottom: '1.25rem' }}>
              Manage news, educational blog posts, carnival archives, moderation queues, sponsors,
              and analytics.
            </p>

            {loginError && <div className="alert alert-error">{loginError}</div>}

            <form onSubmit={handleLogin}>
              <div className="form-group">
                <label className="form-label" htmlFor="login-email">Email</label>
                <input
                  id="login-email"
                  type="email"
                  className="input"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="login-password">Password</label>
                <input
                  id="login-password"
                  type="password"
                  className="input"
                  required
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={signingIn} id="btn-login">
                {signingIn ? 'Signing in…' : 'Sign in to Dashboard'}
              </button>
            </form>

            <div className="alert alert-info" style={{ marginTop: '1.25rem', marginBottom: 0, fontSize: '0.8rem' }}>
              <strong>Demo Accounts (local seed):</strong><br />
              Super Admin: <code>admin@ihiomaclan-archive.org</code> / <code>AdminPass2026!</code><br />
              Editor: <code>editor@ihiomaclan-archive.org</code> / <code>EditorPass2026!</code><br />
              Archive Mgr: <code>archive@ihiomaclan-archive.org</code> / <code>ArchivePass2026!</code>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="container">
      <div className="admin-shell">
        <aside className="admin-sidebar" aria-label="Admin sections">
          <div style={{ padding: '0.5rem 0.7rem 0.85rem', borderBottom: '1px solid var(--border)', marginBottom: '0.6rem', width: '100%' }}>
            <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{user.fullName}</div>
            <span className="badge badge-green" style={{ marginTop: '0.25rem' }}>{formatRole(user.role)}</span>
          </div>

          <button type="button" className={`admin-nav-btn ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>
            <span style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}><LayoutDashboard size={16} /> Overview</span>
          </button>
          <button type="button" className={`admin-nav-btn ${tab === 'news' ? 'active' : ''}`} onClick={() => setTab('news')}>
            <span style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}><Newspaper size={16} /> News</span>
          </button>
          <button type="button" className={`admin-nav-btn ${tab === 'blog' ? 'active' : ''}`} onClick={() => setTab('blog')}>
            <span style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}><BookOpen size={16} /> Blog</span>
          </button>
          <button type="button" className={`admin-nav-btn ${tab === 'archives' ? 'active' : ''}`} onClick={() => setTab('archives')}>
            <span style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}><Images size={16} /> Archives</span>
          </button>
          <button type="button" className={`admin-nav-btn ${tab === 'submissions' ? 'active' : ''}`} onClick={() => setTab('submissions')}>
            <span style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}><Inbox size={16} /> Submissions</span>
            {overview && overview.pendingSubmissions > 0 && (
              <span className="badge badge-terra">{overview.pendingSubmissions}</span>
            )}
          </button>
          <button type="button" className={`admin-nav-btn ${tab === 'sponsors' ? 'active' : ''}`} onClick={() => setTab('sponsors')}>
            <span style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}><HeartHandshake size={16} /> Sponsors &amp; Ads</span>
          </button>
          <button type="button" className={`admin-nav-btn ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
            <span style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}><Users size={16} /> Users &amp; Scope</span>
          </button>

          <div style={{ marginTop: '0.85rem', paddingTop: '0.65rem', borderTop: '1px solid var(--border)', width: '100%' }}>
            <button type="button" className="admin-nav-btn" onClick={logout} style={{ color: '#a4261c' }}>
              <span style={{ display: 'inline-flex', gap: '0.5rem', alignItems: 'center' }}><LogOut size={16} /> Sign out</span>
            </button>
          </div>
        </aside>

        <div>
          {notice && <div className="alert alert-success">{notice}</div>}
          {error && <div className="alert alert-error">{error}</div>}

          {/* OVERVIEW & ANALYTICS */}
          {tab === 'overview' && overview && (
            <div>
              <div className="section-head">
                <div>
                  <span className="eyebrow">Operations &amp; Basic Analytics</span>
                  <h1 style={{ fontSize: '2rem' }}>Platform Overview</h1>
                </div>
              </div>

              <div className="grid-4" style={{ marginBottom: '1.75rem' }}>
                <div className="kpi-card">
                  <div className="kpi-label">Public Archive Items</div>
                  <div className="kpi-value">{overview.counts.archive_items_public}</div>
                  <div className="muted" style={{ fontSize: '0.76rem' }}>
                    {overview.counts.archive_collections} collections · {overview.counts.archive_items_private} private
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Total Content Views</div>
                  <div className="kpi-value">{overview.counts.total_views.toLocaleString()}</div>
                  <div className="muted" style={{ fontSize: '0.76rem' }}>News, blog &amp; archives</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Diaspora Traffic Share</div>
                  <div className="kpi-value">{overview.traffic.diasporaSharePercent}%</div>
                  <div className="muted" style={{ fontSize: '0.76rem' }}>
                    {overview.traffic.diasporaCount} diaspora vs {overview.traffic.homeCount} home
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">Sponsorship Coverage</div>
                  <div className="kpi-value">{overview.funding.coveragePercent}%</div>
                  <div className="muted" style={{ fontSize: '0.76rem' }}>
                    {formatNaira(overview.funding.total_sponsored)} / {formatNaira(overview.funding.annualGoalNgn)}
                  </div>
                </div>
              </div>

              <div className="grid-2" style={{ marginBottom: '1.75rem' }}>
                <div className="form-card">
                  <h3 style={{ marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Globe2 size={18} style={{ color: 'var(--brand-green)' }} /> Audience by Region
                  </h3>
                  {overview.traffic.regions.map((r) => {
                    const max = overview.traffic.regions[0]?.count || 1;
                    return (
                      <div key={r.region_code} className="bar-row">
                        <strong style={{ width: '48px' }}>{r.region_code}</strong>
                        <div className="bar-track">
                          <div
                            className={`bar-fill ${r.region_code !== 'NG' ? 'bar-fill-terra' : ''}`}
                            style={{ width: `${Math.max(6, Math.round((r.count / max) * 100))}%` }}
                          />
                        </div>
                        <span className="muted" style={{ width: '36px', textAlign: 'right' }}>{r.count}</span>
                      </div>
                    );
                  })}
                  <p className="muted" style={{ fontSize: '0.78rem', marginTop: '0.8rem', marginBottom: 0 }}>
                    Terracotta bars indicate diaspora sessions. Secondary ad clicks:{' '}
                    <strong>{overview.funding.ad_clicks}</strong> ({overview.funding.ad_impressions} impressions).
                  </p>
                </div>

                <div className="form-card">
                  <h3 style={{ marginBottom: '0.75rem' }}>Top Preserved Archive Items</h3>
                  {overview.topArchives.map((a, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.48rem 0', borderBottom: '1px solid var(--border)', fontSize: '0.86rem' }}>
                      <span>{a.title}</span>
                      <strong style={{ color: 'var(--brand-green)' }}>{a.view_count}</strong>
                    </div>
                  ))}
                  <h3 style={{ margin: '1.15rem 0 0.5rem' }}>Top News Articles</h3>
                  {overview.topNews.slice(0, 3).map((n) => (
                    <div key={n.slug} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.42rem 0', borderBottom: '1px solid var(--border)', fontSize: '0.86rem' }}>
                      <span>{n.title}</span>
                      <strong style={{ color: 'var(--brand-green)' }}>{n.view_count}</strong>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* NEWS MANAGER */}
          {tab === 'news' && (
            <div>
              <h1 style={{ fontSize: '1.9rem', marginBottom: '1.25rem' }}>News Manager</h1>
              <form className="form-card" onSubmit={handleCreateNews} style={{ marginBottom: '1.75rem' }}>
                <h3 style={{ marginBottom: '0.9rem' }}>Publish or Draft News Article</h3>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Headline *</label>
                    <input className="input" required value={newNewsTitle} onChange={(e) => setNewNewsTitle(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <select className="select" value={newNewsCat} onChange={(e) => setNewNewsCat(e.target.value)}>
                      <option value="community">Community</option>
                      <option value="carnival">Carnival</option>
                      <option value="development">Development</option>
                      <option value="diaspora">Diaspora</option>
                      <option value="announcements">Announcements</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Summary *</label>
                  <input className="input" required value={newNewsSummary} onChange={(e) => setNewNewsSummary(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Article Body *</label>
                  <textarea className="textarea" required value={newNewsBody} onChange={(e) => setNewNewsBody(e.target.value)} />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Status</label>
                    <select className="select" value={newNewsStatus} onChange={(e) => setNewNewsStatus(e.target.value)}>
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                      <option value="scheduled">Scheduled</option>
                      <option value="archived">Archived</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Featured Image (Multer upload)</label>
                    <input type="file" className="input" accept="image/*" onChange={(e) => setNewNewsImg(e.target.files?.[0] || null)} />
                  </div>
                </div>
                <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '1rem', fontSize: '0.88rem' }}>
                  <input type="checkbox" checked={newNewsBreaking} onChange={(e) => setNewNewsBreaking(e.target.checked)} />
                  Pin as Breaking / Live Notice banner on homepage
                </label>
                <button type="submit" className="btn btn-primary btn-sm"><Plus size={15} /> Save News Article</button>
              </form>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>Headline</th><th>Category</th><th>Status</th><th>Views</th><th>Date</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {newsList.map((n) => (
                      <tr key={String(n.id)}>
                        <td><strong>{String(n.title)}</strong></td>
                        <td><span className="badge">{String(n.category)}</span></td>
                        <td><span className={`badge ${n.status === 'published' ? 'badge-green' : 'badge-gold'}`}>{String(n.status)}</span></td>
                        <td>{String(n.view_count)}</td>
                        <td>{formatDate(String(n.published_at || n.created_at))}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={async () => {
                              await apiFetch(`/api/news/${n.id}`, { method: 'DELETE' }, token);
                              flash('Deleted article.');
                              loadTabData('news');
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* BLOG MANAGER */}
          {tab === 'blog' && (
            <div>
              <h1 style={{ fontSize: '1.9rem', marginBottom: '1.25rem' }}>Blog &amp; Education Manager</h1>
              <form className="form-card" onSubmit={handleCreateBlog} style={{ marginBottom: '1.75rem' }}>
                <h3 style={{ marginBottom: '0.9rem' }}>Create Educational Blog Post</h3>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Title *</label>
                    <input className="input" required value={newBlogTitle} onChange={(e) => setNewBlogTitle(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <select className="select" value={newBlogCat} onChange={(e) => setNewBlogCat(e.target.value)}>
                      <option value="history">History</option>
                      <option value="culture">Culture &amp; Heritage</option>
                      <option value="education">Education</option>
                      <option value="community">Community</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Summary *</label>
                  <input className="input" required value={newBlogSummary} onChange={(e) => setNewBlogSummary(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Essay Body *</label>
                  <textarea className="textarea" required value={newBlogBody} onChange={(e) => setNewBlogBody(e.target.value)} />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Status</label>
                    <select className="select" value={newBlogStatus} onChange={(e) => setNewBlogStatus(e.target.value)}>
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Cover Image (optional)</label>
                    <input type="file" className="input" accept="image/*" onChange={(e) => setNewBlogImg(e.target.files?.[0] || null)} />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary btn-sm"><Plus size={15} /> Save Essay</button>
              </form>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>Title</th><th>Series / Category</th><th>Status</th><th>Views</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {blogList.map((b) => (
                      <tr key={String(b.id)}>
                        <td><strong>{String(b.title)}</strong></td>
                        <td><span className="badge badge-gold">{String(b.series_title || b.category)}</span></td>
                        <td><span className="badge badge-green">{String(b.status)}</span></td>
                        <td>{String(b.view_count)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={async () => {
                              await apiFetch(`/api/blog/${b.id}`, { method: 'DELETE' }, token);
                              flash('Deleted essay.');
                              loadTabData('blog');
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ARCHIVES MANAGER */}
          {tab === 'archives' && (
            <div>
              <h1 style={{ fontSize: '1.9rem', marginBottom: '1.25rem' }}>Archive Collections &amp; Media</h1>
              <div className="grid-2" style={{ marginBottom: '1.75rem' }}>
                <form className="form-card" onSubmit={handleCreateCollection}>
                  <h3 style={{ marginBottom: '0.85rem' }}>New Archive Collection</h3>
                  <div className="form-group">
                    <label className="form-label">Collection Title *</label>
                    <input className="input" required placeholder="e.g. Carnival 2026" value={colTitle} onChange={(e) => setColTitle(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Description *</label>
                    <textarea className="textarea" style={{ minHeight: '75px' }} required value={colDesc} onChange={(e) => setColDesc(e.target.value)} />
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Year</label>
                      <input type="number" className="input" value={colYear} onChange={(e) => setColYear(e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Event Name</label>
                      <input className="input" value={colEvent} onChange={(e) => setColEvent(e.target.value)} />
                    </div>
                  </div>
                  <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.9rem', fontSize: '0.86rem' }}>
                    <input type="checkbox" checked={colPublic} onChange={(e) => setColPublic(e.target.checked)} />
                    Public collection (uncheck for restricted members-only records)
                  </label>
                  <button type="submit" className="btn btn-primary btn-sm"><Plus size={14} /> Create Collection</button>
                </form>

                <form className="form-card" onSubmit={handleUploadArchiveItem}>
                  <h3 style={{ marginBottom: '0.85rem' }}>Upload Archive Media (Multer)</h3>
                  <div className="form-group">
                    <label className="form-label">Target Collection</label>
                    <select className="select" value={itemColId} onChange={(e) => setItemColId(e.target.value)}>
                      {collections.map((c) => (
                        <option key={String(c.id)} value={String(c.id)}>{String(c.title)} ({String(c.year)})</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Item Title *</label>
                    <input className="input" required value={itemTitle} onChange={(e) => setItemTitle(e.target.value)} />
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Contributor / Source *</label>
                      <input className="input" required value={itemContributor} onChange={(e) => setItemContributor(e.target.value)} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Year</label>
                      <input type="number" className="input" value={itemYear} onChange={(e) => setItemYear(e.target.value)} />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">File (photo, video, audio, or PDF) *</label>
                    <input type="file" className="input" required onChange={(e) => setItemFile(e.target.files?.[0] || null)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Rights / Permission Note</label>
                    <input className="input" value={itemRights} onChange={(e) => setItemRights(e.target.value)} />
                  </div>
                  <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.9rem', fontSize: '0.86rem' }}>
                    <input type="checkbox" checked={itemPublic} onChange={(e) => setItemPublic(e.target.checked)} />
                    Publicly visible
                  </label>
                  <button type="submit" className="btn btn-accent btn-sm"><Plus size={14} /> Upload &amp; Preserve</button>
                </form>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>Item</th><th>Collection</th><th>Year</th><th>Type</th><th>Access</th><th>Toggle</th></tr>
                  </thead>
                  <tbody>
                    {archiveItems.map((it) => (
                      <tr key={String(it.id)}>
                        <td>
                          <strong>{String(it.title)}</strong>
                          <div className="muted" style={{ fontSize: '0.78rem' }}>{String(it.contributor_name)}</div>
                        </td>
                        <td>{String(it.collection_title)}</td>
                        <td>{String(it.year)}</td>
                        <td><span className="badge">{String(it.media_type)}</span></td>
                        <td>
                          {it.is_public ? (
                            <span className="badge badge-green">Public</span>
                          ) : (
                            <span className="badge badge-private">Private</span>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={async () => {
                              await apiFetch(
                                `/api/archives/items/${it.id}/visibility`,
                                { method: 'PATCH', body: JSON.stringify({ isPublic: !it.is_public }) },
                                token
                              );
                              flash('Updated visibility.');
                              loadTabData('archives');
                            }}
                          >
                            {it.is_public ? <Lock size={13} /> : <Unlock size={13} />}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SUBMISSIONS MODERATION */}
          {tab === 'submissions' && (
            <div>
              <h1 style={{ fontSize: '1.9rem', marginBottom: '1.25rem' }}>Submissions Moderation Queue</h1>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {submissions.map((sub) => (
                  <div key={String(sub.id)} className="form-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
                      <div>
                        <div className="card-meta" style={{ marginBottom: '0.4rem' }}>
                          <span className={`badge ${sub.status === 'pending' ? 'badge-terra' : sub.status === 'approved' ? 'badge-green' : ''}`}>
                            {String(sub.status)}
                          </span>
                          <span className="badge">{String(sub.submission_type).replace('_', ' ')}</span>
                          <span>From <strong>{String(sub.submitter_name)}</strong></span>
                          {Boolean(sub.submitter_location) && <span>· {String(sub.submitter_location)}</span>}
                        </div>
                        <h3 style={{ marginBottom: '0.35rem' }}>{String(sub.title)}</h3>
                        <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>{String(sub.body)}</p>
                      </div>
                      {Boolean(sub.thumbnail_url || sub.media_url) && (
                        <img
                          src={String(sub.thumbnail_url || sub.media_url)}
                          alt=""
                          style={{ width: '120px', height: '84px', objectFit: 'cover', borderRadius: '6px', border: '1px solid var(--border)' }}
                        />
                      )}
                    </div>

                    {sub.status === 'pending' && (
                      <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1rem', flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => reviewSubmission(String(sub.id), 'approve', true)}>
                          <Check size={14} /> Approve &amp; Publish
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => reviewSubmission(String(sub.id), 'approve', false)}>
                          Approve (Keep Offline)
                        </button>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => reviewSubmission(String(sub.id), 'reject', false)}>
                          <X size={14} /> Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SPONSORS & ADS MANAGER */}
          {tab === 'sponsors' && (
            <div>
              <h1 style={{ fontSize: '1.9rem', marginBottom: '0.4rem' }}>Sponsors &amp; Secondary Ads</h1>
              <p className="muted" style={{ marginBottom: '1.25rem' }}>
                Community sponsorship is primary funding. Advertising is strictly separated, clearly
                labeled, and never shown inside private archives.
              </p>

              <div className="grid-2" style={{ marginBottom: '1.75rem' }}>
                <form className="form-card" onSubmit={handleAddSponsor}>
                  <h3 style={{ marginBottom: '0.8rem' }}>Add Community Sponsor</h3>
                  <div className="form-group">
                    <label className="form-label">Sponsor Name *</label>
                    <input className="input" required value={spName} onChange={(e) => setSpName(e.target.value)} />
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Tier</label>
                      <select className="select" value={spTier} onChange={(e) => setSpTier(e.target.value)}>
                        <option value="founding_patron">Founding Patron</option>
                        <option value="annual_sponsor">Annual Sponsor</option>
                        <option value="diaspora_circle">Diaspora Circle</option>
                        <option value="community_supporter">Community Supporter</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Annual Pledge (NGN)</label>
                      <input type="number" className="input" value={spAmount} onChange={(e) => setSpAmount(e.target.value)} />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Covers</label>
                    <input className="input" value={spCovers} onChange={(e) => setSpCovers(e.target.value)} />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm"><Plus size={14} /> Add Sponsor</button>
                </form>

                <form className="form-card" onSubmit={handleAddAd}>
                  <h3 style={{ marginBottom: '0.8rem' }}>Add Labeled Ad Placement</h3>
                  <div className="form-group">
                    <label className="form-label">Advertiser Name *</label>
                    <input className="input" required value={adName} onChange={(e) => setAdName(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Headline *</label>
                    <input className="input" required value={adHeadline} onChange={(e) => setAdHeadline(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Short Description *</label>
                    <input className="input" required value={adDesc} onChange={(e) => setAdDesc(e.target.value)} />
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Slot</label>
                      <select className="select" value={adSlot} onChange={(e) => setAdSlot(e.target.value)}>
                        <option value="homepage_footer_banner">Homepage Footer</option>
                        <option value="news_inline_labeled">News Article Inline</option>
                        <option value="blog_sidebar_labeled">Blog Footer / Sidebar</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Target URL</label>
                      <input type="url" className="input" required value={adUrl} onChange={(e) => setAdUrl(e.target.value)} />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-accent btn-sm"><Plus size={14} /> Save Ad Placement</button>
                </form>
              </div>

              <h3 style={{ marginBottom: '0.6rem' }}>Active Community Sponsors</h3>
              <div className="table-wrap" style={{ marginBottom: '1.75rem' }}>
                <table className="data-table">
                  <thead>
                    <tr><th>Name</th><th>Tier</th><th>Covers</th><th>Annual Pledge</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {sponsors.map((s) => (
                      <tr key={String(s.id)}>
                        <td><strong>{String(s.name)}</strong></td>
                        <td><span className="badge badge-green">{formatTier(String(s.tier))}</span></td>
                        <td>{String(s.covers_label || '')}</td>
                        <td>{formatNaira(Number(s.annual_contribution_ngn))}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={async () => {
                              await apiFetch(`/api/admin/sponsors/${s.id}`, { method: 'DELETE' }, token);
                              loadTabData('sponsors');
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3 style={{ marginBottom: '0.6rem' }}>Secondary Labeled Ad Placements</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>Advertiser</th><th>Slot</th><th>Metrics</th><th>Status</th><th>Action</th></tr>
                  </thead>
                  <tbody>
                    {ads.map((a) => (
                      <tr key={String(a.id)}>
                        <td>
                          <strong>{String(a.advertiser_name)}</strong>
                          <div className="muted" style={{ fontSize: '0.78rem' }}>{String(a.headline)}</div>
                        </td>
                        <td><span className="badge">{String(a.slot)}</span></td>
                        <td>{String(a.impression_count)} views · {String(a.click_count)} clicks</td>
                        <td><span className={`badge ${a.is_active ? 'badge-green' : ''}`}>{a.is_active ? 'Active' : 'Paused'}</span></td>
                        <td style={{ display: 'flex', gap: '0.4rem' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={async () => {
                              await apiFetch(`/api/admin/ads/${a.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !a.is_active }) }, token);
                              loadTabData('sponsors');
                            }}
                          >
                            {a.is_active ? 'Pause' : 'Enable'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* USERS, ROLES & EXPANSION SECTIONS */}
          {tab === 'users' && (
            <div>
              <h1 style={{ fontSize: '1.9rem', marginBottom: '1.25rem' }}>Users, Roles &amp; Expansion Sections</h1>

              <div className="table-wrap" style={{ marginBottom: '2rem' }}>
                <table className="data-table">
                  <thead>
                    <tr><th>Name</th><th>Email</th><th>Role</th><th>Location</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {usersList.map((u) => (
                      <tr key={String(u.id)}>
                        <td><strong>{String(u.full_name)}</strong></td>
                        <td>{String(u.email)}</td>
                        <td><span className="badge badge-green">{formatRole(String(u.role))}</span></td>
                        <td>{String(u.location || '—')}</td>
                        <td>{u.is_active ? 'Active' : 'Disabled'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="form-card">
                <span className="eyebrow">Future Multi-Community / LGA Architecture</span>
                <h3 style={{ marginBottom: '0.5rem' }}>Configured Platform Sections</h3>
                <p className="muted" style={{ fontSize: '0.86rem', marginBottom: '1rem' }}>
                  Single-community launch is active today. Additional communities, LGAs, and
                  state-level sections are already modeled in PostgreSQL (`sections` table) for
                  Phase 3 expansion without rebuilding.
                </p>
                <div className="grid-2">
                  {sectionsList.map((sec) => (
                    <div key={String(sec.id)} style={{ padding: '0.9rem', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)' }}>
                      <div className="card-meta" style={{ marginBottom: '0.3rem' }}>
                        <span className={`badge ${sec.is_active ? 'badge-green' : 'badge-gold'}`}>
                          {sec.is_active ? 'Active' : 'Reserved'}
                        </span>
                        <span className="badge">{String(sec.section_type)}</span>
                      </div>
                      <strong>{String(sec.name)}</strong>
                      <div className="muted" style={{ fontSize: '0.82rem', marginTop: '0.2rem' }}>{String(sec.description || '')}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
