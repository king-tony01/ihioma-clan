export const API_URL = process.env.NEXT_PUBLIC_API_URL || '';
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    cache: 'no-store',
  });

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) errMsg = data.error;
    } catch {
      // keep default
    }
    throw new Error(errMsg);
  }

  return res.json() as Promise<T>;
}

export function trackEvent(payload: {
  eventType: 'page_view' | 'archive_view' | 'news_view' | 'blog_view' | 'download';
  path: string;
  entityType?: string;
  entityId?: string;
  entityTitle?: string;
}) {
  if (typeof window === 'undefined') return;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  const isDiaspora = !tz.includes('Lagos');
  const regionCode = tz.includes('London')
    ? 'GB'
    : tz.includes('America') || tz.includes('Toronto') || tz.includes('Chicago') || tz.includes('New_York')
      ? 'US'
      : tz.includes('Lagos')
        ? 'NG'
        : isDiaspora
          ? 'INTL'
          : 'NG';

  fetch(`${API_URL}/api/public/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, regionCode, isDiaspora }),
  }).catch(() => {});
}

export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return 'Draft';
  return new Date(dateStr).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatNaira(amount?: number | null): string {
  if (!amount) return '₦0';
  return `₦${amount.toLocaleString('en-NG')}`;
}

export function formatTier(tier: string): string {
  const map: Record<string, string> = {
    founding_patron: 'Founding Patron',
    annual_sponsor: 'Annual Sponsor',
    diaspora_circle: 'Diaspora Circle',
    community_supporter: 'Community Supporter',
  };
  return map[tier] || tier;
}

export function formatRole(role: string): string {
  return role
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
