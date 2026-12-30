'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Upload, CheckCircle2 } from 'lucide-react';
import { apiFetch, trackEvent } from '@/lib/api';

interface CollectionOption {
  id: string;
  title: string;
  year: number;
}

function SubmitFormContent() {
  const searchParams = useSearchParams();
  const initialType = searchParams.get('type') || 'archive_media';

  const [collections, setCollections] = useState<CollectionOption[]>([]);
  const [submissionType, setSubmissionType] = useState(
    ['news_tip', 'blog_post', 'archive_media', 'event_coverage'].includes(initialType)
      ? initialType
      : 'archive_media'
  );
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitterName, setSubmitterName] = useState('');
  const [submitterEmail, setSubmitterEmail] = useState('');
  const [submitterLocation, setSubmitterLocation] = useState('');
  const [suggestedYear, setSuggestedYear] = useState(String(new Date().getFullYear()));
  const [suggestedEvent, setSuggestedEvent] = useState('');
  const [suggestedCollectionId, setSuggestedCollectionId] = useState('');
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    trackEvent({ eventType: 'page_view', path: '/submit' });
    apiFetch<{ collections: CollectionOption[] }>('/api/archives/collections')
      .then((res) => setCollections(res.collections))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!rightsConfirmed) {
      setError('Please confirm that you have permission to share this story or media.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('submissionType', submissionType);
      formData.append('title', title);
      formData.append('body', body);
      formData.append('submitterName', submitterName);
      if (submitterEmail) formData.append('submitterEmail', submitterEmail);
      if (submitterLocation) formData.append('submitterLocation', submitterLocation);
      if (suggestedYear) formData.append('suggestedYear', suggestedYear);
      if (suggestedEvent) formData.append('suggestedEvent', suggestedEvent);
      if (suggestedCollectionId) formData.append('suggestedCollectionId', suggestedCollectionId);
      formData.append('rightsConfirmed', String(rightsConfirmed));
      if (file) formData.append('media', file);

      const res = await apiFetch<{ message: string }>('/api/submissions', {
        method: 'POST',
        body: formData,
      });
      setSuccess(res.message);
      setTitle('');
      setBody('');
      setFile(null);
      setSuggestedEvent('');
      setRightsConfirmed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: '760px' }}>
        <span className="eyebrow">Community Participation</span>
        <h1>Submit a Story, News Tip, or Archive Photo</h1>
        <p className="lead" style={{ marginTop: '0.5rem', marginBottom: '1.75rem' }}>
          Help preserve our community’s history and keep everyone informed. Every submission goes
          through a quick editor or archive moderator review before going live.
        </p>

        {success && (
          <div className="alert alert-success">
            <CheckCircle2 size={16} style={{ verticalAlign: 'middle', marginRight: '0.4rem' }} />
            {success}{' '}
            <Link href="/archives" style={{ textDecoration: 'underline', fontWeight: 600 }}>
              Browse archives &rarr;
            </Link>
          </div>
        )}
        {error && <div className="alert alert-error">{error}</div>}

        <form className="form-card" onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="sub-type">What are you submitting?</label>
            <select
              id="sub-type"
              className="select"
              value={submissionType}
              onChange={(e) => setSubmissionType(e.target.value)}
            >
              <option value="archive_media">Archive Photo / Video / Document / Audio</option>
              <option value="news_tip">Community News Tip or Announcement</option>
              <option value="blog_post">Educational Blog Post or Historical Essay</option>
              <option value="event_coverage">Event or Carnival Coverage</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="sub-title">Title / Headline *</label>
            <input
              id="sub-title"
              type="text"
              className="input"
              required
              minLength={4}
              placeholder="e.g. 1992 Carnival Dance Troupe at Market Square"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="sub-body">Story, Context, or Caption *</label>
            <textarea
              id="sub-body"
              className="textarea"
              required
              minLength={15}
              placeholder="Who is pictured? When did this happen? Share background details so future generations understand its significance..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="sub-name">Your Name (for credit) *</label>
              <input
                id="sub-name"
                type="text"
                className="input"
                required
                placeholder="e.g. Chinedu Okorie"
                value={submitterName}
                onChange={(e) => setSubmitterName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="sub-email">Email (optional, private)</label>
              <input
                id="sub-email"
                type="email"
                className="input"
                placeholder="For moderator follow-up only"
                value={submitterEmail}
                onChange={(e) => setSubmitterEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="sub-location">Location</label>
              <input
                id="sub-location"
                type="text"
                className="input"
                placeholder="e.g. Ihioma Clan or London, UK (Diaspora)"
                value={submitterLocation}
                onChange={(e) => setSubmitterLocation(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="sub-year">Year of Event / Photo</label>
              <input
                id="sub-year"
                type="number"
                className="input"
                min={1900}
                max={2100}
                value={suggestedYear}
                onChange={(e) => setSuggestedYear(e.target.value)}
              />
            </div>
          </div>

          {submissionType === 'archive_media' && (
            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="sub-event">Event / Occasion</label>
                <input
                  id="sub-event"
                  type="text"
                  className="input"
                  placeholder="e.g. Carnival 2024, Harvest Day"
                  value={suggestedEvent}
                  onChange={(e) => setSuggestedEvent(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sub-collection">Suggested Collection</label>
                <select
                  id="sub-collection"
                  className="select"
                  value={suggestedCollectionId}
                  onChange={(e) => setSuggestedCollectionId(e.target.value)}
                >
                  <option value="">Let moderator assign</option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>{c.title} ({c.year})</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="sub-file">
              Attach Photo, Video, Audio, or PDF Document (optional, max 25MB)
            </label>
            <input
              id="sub-file"
              type="file"
              className="input"
              accept="image/*,video/mp4,video/webm,audio/*,application/pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
            <span className="form-hint">
              Uploaded photos are automatically compressed into lightweight previews for diaspora
              members while keeping your original preserved.
            </span>
          </div>

          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', cursor: 'pointer', fontSize: '0.88rem' }}>
              <input
                type="checkbox"
                id="sub-rights"
                checked={rightsConfirmed}
                onChange={(e) => setRightsConfirmed(e.target.checked)}
                style={{ marginTop: '0.25rem' }}
              />
              <span>
                I confirm that I own or have permission to share this content and media with the
                community archive, and that it is respectful of community privacy.
              </span>
            </label>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting} id="btn-submit-contribution">
            <Upload size={16} />
            {submitting ? 'Uploading & Submitting…' : 'Submit for Moderator Review'}
          </button>
        </form>
      </div>
    </section>
  );
}

export default function SubmitPage() {
  return (
    <Suspense fallback={<div className="container section">Loading form…</div>}>
      <SubmitFormContent />
    </Suspense>
  );
}
