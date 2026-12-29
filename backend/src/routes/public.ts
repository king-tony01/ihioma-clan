import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db';
import { isValidExternalUrl } from '../utils/helpers';

const router = Router();

// Aggregated public homepage data for fast, single-round-trip diaspora loading
router.get('/home', async (_req, res, next) => {
  try {
    const [
      settingsRes,
      latestNewsRes,
      breakingRes,
      featuredArchivesRes,
      recentBlogRes,
      eventsRes,
      sponsorsRes,
      adRes,
      statsRes,
    ] = await Promise.all([
      query<{ key: string; value: unknown }>(`SELECT key, value FROM site_settings`),
      query(
        `SELECT id, title, slug, summary, category, tags, featured_image_url, featured_thumbnail_url,
                author_name, is_breaking, view_count, published_at
         FROM news_articles
         WHERE status = 'published'
         ORDER BY is_breaking DESC, published_at DESC NULLS LAST
         LIMIT 4`
      ),
      query(
        `SELECT id, title, slug, summary, published_at
         FROM news_articles
         WHERE status = 'published' AND is_breaking = TRUE
         ORDER BY published_at DESC
         LIMIT 1`
      ),
      query(
        `SELECT c.id, c.title, c.slug, c.description, c.year, c.event_name, c.location,
                c.cover_image_url, c.cover_thumbnail_url, c.view_count,
                COUNT(i.id)::int AS item_count
         FROM archive_collections c
         LEFT JOIN archive_items i ON i.collection_id = c.id AND i.is_public = TRUE
         WHERE c.is_public = TRUE
         GROUP BY c.id
         ORDER BY c.is_featured DESC, c.year DESC
         LIMIT 3`
      ),
      query(
        `SELECT b.id, b.title, b.slug, b.summary, b.category, b.featured_image_url,
                b.featured_thumbnail_url, b.author_name, b.author_role_label, b.read_time_minutes,
                b.published_at, s.title AS series_title, s.slug AS series_slug
         FROM blog_posts b
         LEFT JOIN blog_series s ON s.id = b.series_id
         WHERE b.status = 'published'
         ORDER BY b.published_at DESC NULLS LAST
         LIMIT 3`
      ),
      query(
        `SELECT id, title, description, event_date, location, category, is_featured
         FROM events
         WHERE event_date >= NOW() - interval '1 day'
         ORDER BY event_date ASC
         LIMIT 4`
      ),
      query(
        `SELECT id, name, tier, description, website_url, logo_text, annual_contribution_ngn, covers_label
         FROM sponsors
         WHERE is_active = TRUE
         ORDER BY annual_contribution_ngn DESC, name ASC`
      ),
      query(
        `SELECT id, slot, advertiser_name, headline, description, cta_label, target_url, label_text
         FROM ad_placements
         WHERE is_active = TRUE AND slot = 'homepage_footer_banner'
         ORDER BY created_at DESC
         LIMIT 1`
      ),
      query<{
        archive_items: number;
        collections: number;
        news_count: number;
        blog_count: number;
        total_sponsored: number;
      }>(
        `SELECT
           (SELECT COUNT(*)::int FROM archive_items WHERE is_public = TRUE) AS archive_items,
           (SELECT COUNT(*)::int FROM archive_collections WHERE is_public = TRUE) AS collections,
           (SELECT COUNT(*)::int FROM news_articles WHERE status = 'published') AS news_count,
           (SELECT COUNT(*)::int FROM blog_posts WHERE status = 'published') AS blog_count,
           (SELECT COALESCE(SUM(annual_contribution_ngn), 0)::int FROM sponsors WHERE is_active = TRUE) AS total_sponsored`
      ),
    ]);

    const settings: Record<string, unknown> = {};
    for (const row of settingsRes.rows) {
      settings[row.key] = row.value;
    }

    res.json({
      settings,
      breaking: breakingRes.rows[0] || null,
      latestNews: latestNewsRes.rows,
      featuredArchives: featuredArchivesRes.rows,
      recentBlog: recentBlogRes.rows,
      upcomingEvents: eventsRes.rows,
      sponsors: sponsorsRes.rows,
      footerAd: adRes.rows[0] || null,
      stats: statsRes.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// Unified search across news, blog, and public archives
router.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      res.json({ query: '', news: [], blog: [], archives: [], collections: [] });
      return;
    }
    const pattern = `%${q}%`;
    const [newsRes, blogRes, itemsRes, colsRes] = await Promise.all([
      query(
        `SELECT id, title, slug, summary, category, featured_thumbnail_url, author_name, published_at
         FROM news_articles
         WHERE status = 'published' AND (title ILIKE $1 OR summary ILIKE $1 OR body ILIKE $1 OR $2 = ANY(tags))
         ORDER BY published_at DESC LIMIT 12`,
        [pattern, q.toLowerCase()]
      ),
      query(
        `SELECT id, title, slug, summary, category, featured_thumbnail_url, author_name, read_time_minutes, published_at
         FROM blog_posts
         WHERE status = 'published' AND (title ILIKE $1 OR summary ILIKE $1 OR body ILIKE $1 OR $2 = ANY(tags))
         ORDER BY published_at DESC LIMIT 12`,
        [pattern, q.toLowerCase()]
      ),
      query(
        `SELECT i.id, i.title, i.description, i.year, i.event_name, i.media_type, i.thumbnail_url,
                i.media_url, i.contributor_name, c.slug AS collection_slug, c.title AS collection_title
         FROM archive_items i
         JOIN archive_collections c ON c.id = i.collection_id
         WHERE i.is_public = TRUE AND c.is_public = TRUE
           AND (i.title ILIKE $1 OR i.description ILIKE $1 OR i.event_name ILIKE $1 OR i.contributor_name ILIKE $1 OR $2 = ANY(i.tags))
         ORDER BY i.year DESC, i.created_at DESC LIMIT 16`,
        [pattern, q.toLowerCase()]
      ),
      query(
        `SELECT id, title, slug, description, year, event_name, cover_thumbnail_url
         FROM archive_collections
         WHERE is_public = TRUE AND (title ILIKE $1 OR description ILIKE $1 OR event_name ILIKE $1)
         ORDER BY year DESC LIMIT 8`,
        [pattern]
      ),
    ]);

    res.json({
      query: q,
      news: newsRes.rows,
      blog: blogRes.rows,
      archives: itemsRes.rows,
      collections: colsRes.rows,
    });
  } catch (err) {
    next(err);
  }
});

// Sponsorship & Transparency page payload
router.get('/transparency', async (_req, res, next) => {
  try {
    const [settingsRes, sponsorsRes, adsRes, countsRes] = await Promise.all([
      query<{ key: string; value: unknown }>(`SELECT key, value FROM site_settings`),
      query(
        `SELECT id, name, tier, description, website_url, logo_text, annual_contribution_ngn, covers_label
         FROM sponsors
         WHERE is_active = TRUE
         ORDER BY annual_contribution_ngn DESC, name ASC`
      ),
      query(
        `SELECT id, slot, advertiser_name, headline, description, label_text
         FROM ad_placements
         WHERE is_active = TRUE
         ORDER BY created_at DESC`
      ),
      query<{ total_sponsored: number; sponsor_count: number; archived_count: number }>(
        `SELECT
           (SELECT COALESCE(SUM(annual_contribution_ngn), 0)::int FROM sponsors WHERE is_active = TRUE) AS total_sponsored,
           (SELECT COUNT(*)::int FROM sponsors WHERE is_active = TRUE) AS sponsor_count,
           (SELECT COUNT(*)::int FROM archive_items WHERE is_public = TRUE) AS archived_count`
      ),
    ]);
    const settings: Record<string, unknown> = {};
    for (const row of settingsRes.rows) settings[row.key] = row.value;

    res.json({
      settings,
      sponsors: sponsorsRes.rows,
      activeAds: adsRes.rows,
      summary: countsRes.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// Public active ads by slot (never shown on private archive routes)
router.get('/ads/:slot', async (req, res, next) => {
  try {
    const adRes = await query<{ id: string }>(
      `UPDATE ad_placements
       SET impression_count = impression_count + 1
       WHERE id = (
         SELECT id FROM ad_placements
         WHERE slot = $1 AND is_active = TRUE
         ORDER BY created_at DESC
         LIMIT 1
       )
       RETURNING id, slot, advertiser_name, headline, description, cta_label, target_url, label_text`,
      [req.params.slot]
    );
    res.json({ ad: adRes.rows[0] || null });
  } catch (err) {
    next(err);
  }
});

// Track ad click safely
router.post('/ads/:id/click', async (req, res, next) => {
  try {
    const updated = await query<{ target_url: string }>(
      `UPDATE ad_placements SET click_count = click_count + 1 WHERE id = $1 RETURNING target_url`,
      [req.params.id]
    );
    const url = updated.rows[0]?.target_url;
    if (url && isValidExternalUrl(url)) {
      await query(
        `INSERT INTO analytics_events (event_type, path, entity_type, entity_id, region_code, is_diaspora)
         VALUES ('ad_click', '/ad-click', 'ad', $1, $2, $3)`,
        [req.params.id, String(req.body?.regionCode || 'NG').slice(0, 8), Boolean(req.body?.isDiaspora)]
      );
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Lightweight privacy-friendly analytics beacon
const trackSchema = z.object({
  eventType: z.enum(['page_view', 'archive_view', 'news_view', 'blog_view', 'download']),
  path: z.string().min(1).max(240),
  entityType: z.string().max(40).optional(),
  entityId: z.string().uuid().optional(),
  entityTitle: z.string().max(190).optional(),
  regionCode: z.string().max(8).optional(),
  isDiaspora: z.boolean().optional(),
});

router.post('/track', async (req, res, next) => {
  try {
    const data = trackSchema.parse(req.body);
    await query(
      `INSERT INTO analytics_events (event_type, path, entity_type, entity_id, entity_title, region_code, is_diaspora)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        data.eventType,
        data.path,
        data.entityType || null,
        data.entityId || null,
        data.entityTitle || null,
        (data.regionCode || 'NG').toUpperCase(),
        Boolean(data.isDiaspora),
      ]
    );
    res.status(201).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Public site settings summary (header/footer identity)
router.get('/settings', async (_req, res, next) => {
  try {
    const rows = await query<{ key: string; value: unknown }>(`SELECT key, value FROM site_settings`);
    const settings: Record<string, unknown> = {};
    for (const r of rows.rows) settings[r.key] = r.value;
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

export default router;
