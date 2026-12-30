'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, CheckCircle2, FileText, HeartHandshake } from 'lucide-react';
import { apiFetch, formatNaira, formatTier, trackEvent } from '@/lib/api';

interface TransparencyData {
  settings: {
    identity?: {
      annualHostingGoalNgn?: number;
      adPolicyNote?: string;
      contactEmail?: string;
    };
    governance?: {
      ownershipSummary?: string;
      backupSchedule?: string;
      moderationStandard?: string;
    };
  };
  sponsors: Array<{
    id: string;
    name: string;
    tier: string;
    description?: string;
    logo_text?: string;
    annual_contribution_ngn: number;
    covers_label?: string;
  }>;
  activeAds: Array<{
    id: string;
    slot: string;
    advertiser_name: string;
    headline: string;
    label_text: string;
  }>;
  summary: {
    total_sponsored: number;
    sponsor_count: number;
    archived_count: number;
  };
}

export default function SponsorshipPage() {
  const [data, setData] = useState<TransparencyData | null>(null);

  useEffect(() => {
    trackEvent({ eventType: 'page_view', path: '/sponsorship' });
    apiFetch<TransparencyData>('/api/public/transparency').then(setData).catch(() => {});
  }, []);

  const goal = data?.settings?.identity?.annualHostingGoalNgn || 1800000;
  const pct = data ? Math.min(100, Math.round((data.summary.total_sponsored / goal) * 100)) : 0;

  return (
    <section className="section">
      <div className="container">
        <div style={{ maxWidth: '72ch', marginBottom: '2.25rem' }}>
          <span className="eyebrow">Trust &amp; Transparency</span>
          <h1>How This Community Platform Is Funded</h1>
          <p className="lead" style={{ marginTop: '0.6rem' }}>
            Revenue is never the primary goal. This platform is primarily community-sponsored to
            cover hosting, backups, storage, and maintenance. Lightweight, clearly labeled
            advertising is strictly secondary developer maintenance support.
          </p>
        </div>

        {/* Funding Coverage Ledger */}
        {data && (
          <div className="form-card" style={{ marginBottom: '2.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginBottom: '0.85rem' }}>
              <div>
                <div className="muted" style={{ fontSize: '0.82rem', fontWeight: 600, textTransform: 'uppercase' }}>
                  2026 Annual Infrastructure &amp; Archive Budget
                </div>
                <div style={{ fontFamily: 'var(--font-serif)', fontSize: '2.1rem', fontWeight: 700, color: 'var(--brand-green)' }}>
                  {formatNaira(data.summary.total_sponsored)}{' '}
                  <span style={{ fontSize: '1.1rem', color: 'var(--ink-muted)', fontWeight: 400 }}>
                    of {formatNaira(goal)} goal
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.35rem' }}>{pct}%</div>
                  <div className="muted" style={{ fontSize: '0.78rem' }}>Covered</div>
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.35rem' }}>{data.summary.sponsor_count}</div>
                  <div className="muted" style={{ fontSize: '0.78rem' }}>Active Sponsors</div>
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.35rem' }}>{data.summary.archived_count}</div>
                  <div className="muted" style={{ fontSize: '0.78rem' }}>Items Preserved</div>
                </div>
              </div>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <p className="muted" style={{ fontSize: '0.84rem', marginTop: '0.8rem', marginBottom: 0 }}>
              Budget covers cloud hosting, PostgreSQL backups, object storage, domain renewal,
              low-bandwidth compression tooling, and archive digitization clinics.
            </p>
          </div>
        )}

        {/* Active Community Sponsors */}
        <h2 style={{ marginBottom: '1rem' }}>Active Community Sponsors</h2>
        <div className="grid-2" style={{ marginBottom: '3rem' }}>
          {data?.sponsors.map((sp) => (
            <div key={sp.id} className="sponsor-card" style={{ padding: '1.4rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <div className="sponsor-monogram">{sp.logo_text || sp.name.slice(0, 3)}</div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.04rem' }}>{sp.name}</div>
                  <span className="badge badge-green">{formatTier(sp.tier)}</span>
                </div>
                <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, color: 'var(--brand-green)' }}>
                    {formatNaira(sp.annual_contribution_ngn)}
                  </div>
                  <div className="muted" style={{ fontSize: '0.75rem' }}>annual pledge</div>
                </div>
              </div>
              {sp.description && (
                <p className="muted" style={{ fontSize: '0.88rem', margin: '0.5rem 0 0' }}>
                  {sp.description}
                </p>
              )}
              {sp.covers_label && (
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: '0.35rem' }}>
                  <strong>Designated support:</strong> {sp.covers_label}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Governance, Ownership & Ad Rules */}
        <div id="governance" className="grid-3" style={{ marginBottom: '2.5rem' }}>
          <div className="form-card">
            <ShieldCheck size={24} style={{ color: 'var(--brand-green)', marginBottom: '0.6rem' }} />
            <h3 style={{ marginBottom: '0.45rem' }}>Ownership &amp; Stewardship</h3>
            <p className="muted" style={{ fontSize: '0.88rem', margin: 0 }}>
              {data?.settings?.governance?.ownershipSummary ||
                'The community owns the domain name, stories, and archive records. The developer maintains the software platform under a transparent written agreement.'}
            </p>
          </div>

          <div className="form-card">
            <FileText size={24} style={{ color: 'var(--brand-green)', marginBottom: '0.6rem' }} />
            <h3 style={{ marginBottom: '0.45rem' }}>Editorial &amp; Backups</h3>
            <p className="muted" style={{ fontSize: '0.88rem', margin: '0 0 0.5rem' }}>
              {data?.settings?.governance?.moderationStandard}
            </p>
            <p className="muted" style={{ fontSize: '0.84rem', margin: 0 }}>
              <strong>Backups:</strong> {data?.settings?.governance?.backupSchedule}
            </p>
          </div>

          <div className="form-card">
            <HeartHandshake size={24} style={{ color: 'var(--brand-terra)', marginBottom: '0.6rem' }} />
            <h3 style={{ marginBottom: '0.45rem' }}>Secondary Advertising Policy</h3>
            <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.86rem', color: 'var(--ink-muted)', lineHeight: 1.65 }}>
              <li>Zero pop-ups or aggressive interstitials.</li>
              <li>Every ad is clearly labeled as non-editorial.</li>
              <li>No ads inside private or sensitive archives.</li>
              <li>Direct local sponsors preferred over ad networks.</li>
            </ul>
          </div>
        </div>

        {/* Public Disclosure of Active Secondary Ads */}
        {data && data.activeAds.length > 0 && (
          <div className="form-card" style={{ background: 'var(--bg-tint)' }}>
            <h3 style={{ marginBottom: '0.4rem' }}>Currently Active Secondary Ad Placements</h3>
            <p className="muted" style={{ fontSize: '0.86rem', marginBottom: '1rem' }}>
              {data.settings?.identity?.adPolicyNote}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {data.activeAds.map((a) => (
                <div
                  key={a.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    flexWrap: 'wrap',
                    padding: '0.7rem 0.9rem',
                    background: '#fff',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    fontSize: '0.86rem',
                  }}
                >
                  <div>
                    <CheckCircle2 size={14} style={{ color: 'var(--brand-green)', verticalAlign: 'middle', marginRight: '0.4rem' }} />
                    <strong>{a.advertiser_name}</strong> — {a.headline}
                  </div>
                  <span className="badge">{a.slot.replace(/_/g, ' ')}</span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: '1.25rem', fontSize: '0.86rem' }}>
              Interested in sponsoring archive storage or digitization workshops? Contact{' '}
              <strong>{data.settings?.identity?.contactEmail || 'hello@ihiomaclan-archive.org'}</strong>.
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
