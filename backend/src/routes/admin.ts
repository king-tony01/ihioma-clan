import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../config/db';
import { requireAuth, requireRole } from '../middleware/auth';
import { slugify } from '../utils/helpers';

const router = Router();

// All admin routes require authentication
router.use(requireAuth);

// Overview metrics & basic analytics (page views, archive views, top content, diaspora traffic)
router.get(
  '/overview',
  requireRole('community_admin', 'editor', 'moderator', 'archive_manager', 'sponsor_manager'),
  async (_req, res, next) => {
    try {
      const [countsRes, diasporaRes, regionsRes, topNewsRes, topArchivesRes, pendingRes, sponsorRes] =
        await Promise.all([
          query<{
            news_published: number;
            news_draft: number;
            blog_published: number;
            archive_collections: number;
            archive_items_public: number;
            archive_items_private: number;
            total_events: number;
            total_views: number;
          }>(`
            SELECT
              (SELECT COUNT(*)::int FROM news_articles WHERE status = 'published') AS news_published,
              (SELECT COUNT(*)::int FROM news_articles WHERE status <> 'published') AS news_draft,
              (SELECT COUNT(*)::int FROM blog_posts WHERE status = 'published') AS blog_published,
              (SELECT COUNT(*)::int FROM archive_collections) AS archive_collections,
              (SELECT COUNT(*)::int FROM archive_items WHERE is_public = TRUE) AS archive_items_public,
              (SELECT COUNT(*)::int FROM archive_items WHERE is_public = FALSE) AS archive_items_private,
              (SELECT COUNT(*)::int FROM analytics_events) AS total_events,
              (
                (SELECT COALESCE(SUM(view_count), 0)::int FROM news_articles) +
                (SELECT COALESCE(SUM(view_count), 0)::int FROM blog_posts) +
                (SELECT COALESCE(SUM(view_count), 0)::int FROM archive_items)
              ) AS total_views
          `),
          query<{ is_diaspora: boolean; count: number }>(
            `SELECT is_diaspora, COUNT(*)::int AS count
             FROM analytics_events
             GROUP BY is_diaspora`
          ),
          query<{ region_code: string; count: number }>(
            `SELECT region_code, COUNT(*)::int AS count
             FROM analytics_events
             GROUP BY region_code
             ORDER BY count DESC
             LIMIT 6`
          ),
          query(
            `SELECT title, slug, view_count, category FROM news_articles ORDER BY view_count DESC LIMIT 5`
          ),
          query(
            `SELECT i.title, i.view_count, i.year, i.media_type, c.slug AS collection_slug
             FROM archive_items i JOIN archive_collections c ON c.id = i.collection_id
             ORDER BY i.view_count DESC LIMIT 5`
          ),
          query<{ pending_count: number }>(
            `SELECT COUNT(*)::int AS pending_count FROM submissions WHERE status = 'pending'`
          ),
          query<{ total_sponsored: number; sponsor_count: number; ad_clicks: number; ad_impressions: number }>(
            `SELECT
               (SELECT COALESCE(SUM(annual_contribution_ngn),0)::int FROM sponsors WHERE is_active = TRUE) AS total_sponsored,
               (SELECT COUNT(*)::int FROM sponsors WHERE is_active = TRUE) AS sponsor_count,
               (SELECT COALESCE(SUM(click_count),0)::int FROM ad_placements) AS ad_clicks,
               (SELECT COALESCE(SUM(impression_count),0)::int FROM ad_placements) AS ad_impressions`
          ),
        ]);

      const settingsRes = await query<{ value: { annualHostingGoalNgn?: number } }>(
        `SELECT value FROM site_settings WHERE key = 'identity'`
      );
      const goal = settingsRes.rows[0]?.value?.annualHostingGoalNgn || 1800000;

      const diasporaRow = diasporaRes.rows.find((r) => r.is_diaspora);
      const homeRow = diasporaRes.rows.find((r) => !r.is_diaspora);
      const totalTracked = (diasporaRow?.count || 0) + (homeRow?.count || 0);

      res.json({
        counts: countsRes.rows[0],
        pendingSubmissions: pendingRes.rows[0].pending_count,
        traffic: {
          homeCount: homeRow?.count || 0,
          diasporaCount: diasporaRow?.count || 0,
          diasporaSharePercent: totalTracked ? Math.round(((diasporaRow?.count || 0) / totalTracked) * 100) : 0,
          regions: regionsRes.rows,
        },
        topNews: topNewsRes.rows,
        topArchives: topArchivesRes.rows,
        funding: {
          ...sponsorRes.rows[0],
          annualGoalNgn: goal,
          coveragePercent: Math.min(100, Math.round((sponsorRes.rows[0].total_sponsored / goal) * 100)),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// Users & Roles Management
router.get('/users', requireRole('community_admin'), async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT u.id, u.full_name, u.email, u.role, u.bio, u.location, u.is_active, u.created_at,
              s.name AS section_name
       FROM users u
       LEFT JOIN sections s ON s.id = u.section_id
       ORDER BY u.created_at ASC`
    );
    res.json({ users: result.rows });
  } catch (err) {
    next(err);
  }
});

router.post('/users', requireRole('community_admin'), async (req, res, next) => {
  try {
    const schema = z.object({
      fullName: z.string().min(2).max(110),
      email: z.string().email(),
      password: z.string().min(8),
      role: z.enum([
        'community_admin',
        'editor',
        'contributor',
        'moderator',
        'archive_manager',
        'sponsor_manager',
        'member',
      ]),
      location: z.string().max(110).optional(),
      bio: z.string().max(500).optional(),
    });
    const data = schema.parse(req.body);
    const hash = await bcrypt.hash(data.password, 10);
    const inserted = await query(
      `INSERT INTO users (full_name, email, password_hash, role, location, bio)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING id, full_name, email, role, location, is_active, created_at`,
      [data.fullName, data.email.toLowerCase(), hash, data.role, data.location || null, data.bio || null]
    );
    res.status(201).json({ user: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id', requireRole('community_admin'), async (req, res, next) => {
  try {
    const schema = z.object({
      role: z
        .enum([
          'super_admin',
          'community_admin',
          'editor',
          'contributor',
          'moderator',
          'archive_manager',
          'sponsor_manager',
          'member',
        ])
        .optional(),
      isActive: z.boolean().optional(),
    });
    const data = schema.parse(req.body);
    const fields: string[] = [];
    const params: unknown[] = [];
    if (data.role !== undefined) {
      params.push(data.role);
      fields.push(`role = $${params.length}`);
    }
    if (data.isActive !== undefined) {
      params.push(data.isActive);
      fields.push(`is_active = $${params.length}`);
    }
    params.push(req.params.id);
    const updated = await query(
      `UPDATE users SET ${fields.join(', ')}, updated_at = NOW()
       WHERE id = $${params.length}
       RETURNING id, full_name, email, role, is_active`,
      params
    );
    res.json({ user: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

// Community Sponsors CRUD
router.get('/sponsors', requireRole('community_admin', 'sponsor_manager'), async (_req, res, next) => {
  try {
    const result = await query(`SELECT * FROM sponsors ORDER BY annual_contribution_ngn DESC, created_at DESC`);
    res.json({ sponsors: result.rows });
  } catch (err) {
    next(err);
  }
});

router.post('/sponsors', requireRole('community_admin', 'sponsor_manager'), async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(2).max(150),
      tier: z.enum(['founding_patron', 'annual_sponsor', 'community_supporter', 'diaspora_circle']),
      description: z.string().max(400).optional(),
      websiteUrl: z.string().optional(),
      logoText: z.string().max(12).optional(),
      annualContributionNgn: z.coerce.number().int().min(0).default(0),
      coversLabel: z.string().max(150).optional(),
    });
    const data = schema.parse(req.body);
    const inserted = await query(
      `INSERT INTO sponsors (name, tier, description, website_url, logo_text, annual_contribution_ngn, covers_label)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING *`,
      [
        data.name,
        data.tier,
        data.description || null,
        data.websiteUrl || null,
        data.logoText || data.name.slice(0, 4).toUpperCase(),
        data.annualContributionNgn,
        data.coversLabel || 'Hosting & Maintenance',
      ]
    );
    res.status(201).json({ sponsor: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/sponsors/:id', requireRole('community_admin', 'sponsor_manager'), async (req, res, next) => {
  try {
    await query(`DELETE FROM sponsors WHERE id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Secondary Ad Placements CRUD (strictly labeled, developer support)
router.get('/ads', requireRole('community_admin', 'sponsor_manager'), async (_req, res, next) => {
  try {
    const result = await query(`SELECT * FROM ad_placements ORDER BY created_at DESC`);
    res.json({ ads: result.rows });
  } catch (err) {
    next(err);
  }
});

router.post('/ads', requireRole('community_admin', 'sponsor_manager'), async (req, res, next) => {
  try {
    const schema = z.object({
      slot: z.enum(['homepage_footer_banner', 'news_inline_labeled', 'blog_sidebar_labeled']),
      advertiserName: z.string().min(2).max(130),
      headline: z.string().min(4).max(130),
      description: z.string().min(8).max(230),
      ctaLabel: z.string().min(2).max(38).default('Learn more'),
      targetUrl: z.string().url(),
      labelText: z.string().max(75).optional(),
    });
    const data = schema.parse(req.body);
    const inserted = await query(
      `INSERT INTO ad_placements (slot, advertiser_name, headline, description, cta_label, target_url, label_text)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING *`,
      [
        data.slot,
        data.advertiserName,
        data.headline,
        data.description,
        data.ctaLabel,
        data.targetUrl,
        data.labelText || 'Advertisement · Supports Platform Maintenance',
      ]
    );
    res.status(201).json({ ad: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.patch('/ads/:id', requireRole('community_admin', 'sponsor_manager'), async (req, res, next) => {
  try {
    const updated = await query(
      `UPDATE ad_placements SET is_active = $1 WHERE id = $2 RETURNING *`,
      [Boolean(req.body.isActive), req.params.id]
    );
    res.json({ ad: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/ads/:id', requireRole('community_admin', 'sponsor_manager'), async (req, res, next) => {
  try {
    await query(`DELETE FROM ad_placements WHERE id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Events management
router.get('/events', requireRole('community_admin', 'editor'), async (_req, res, next) => {
  try {
    const result = await query(`SELECT * FROM events ORDER BY event_date ASC`);
    res.json({ events: result.rows });
  } catch (err) {
    next(err);
  }
});

router.post('/events', requireRole('community_admin', 'editor'), async (req, res, next) => {
  try {
    const schema = z.object({
      title: z.string().min(3).max(170),
      description: z.string().max(400).optional(),
      eventDate: z.string(),
      location: z.string().min(2).max(170),
      category: z.string().max(50).default('community'),
    });
    const data = schema.parse(req.body);
    const inserted = await query(
      `INSERT INTO events (title, description, event_date, location, category)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING *`,
      [data.title, data.description || null, data.eventDate, data.location, data.category]
    );
    res.status(201).json({ event: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

// Sections (structural hook for future multi-community / LGA / state expansion)
router.get('/sections', requireRole('community_admin', 'archive_manager'), async (_req, res, next) => {
  try {
    const result = await query(`SELECT * FROM sections ORDER BY is_active DESC, created_at ASC`);
    res.json({ sections: result.rows });
  } catch (err) {
    next(err);
  }
});

router.post('/sections', requireRole('super_admin'), async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().min(3).max(110),
      sectionType: z.enum(['community', 'lga', 'state']),
      description: z.string().max(400).optional(),
    });
    const data = schema.parse(req.body);
    const slug = slugify(data.name);
    const inserted = await query(
      `INSERT INTO sections (name, slug, section_type, description, is_active)
       VALUES ($1,$2,$3,$4,FALSE)
       RETURNING *`,
      [data.name, slug, data.sectionType, data.description || null]
    );
    res.status(201).json({ section: inserted.rows[0] });
  } catch (err) {
    next(err);
  }
});

// Site settings update
router.put('/settings/:key', requireRole('community_admin'), async (req, res, next) => {
  try {
    const updated = await query(
      `INSERT INTO site_settings (key, value, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
       RETURNING key, value, updated_at`,
      [req.params.key, JSON.stringify(req.body.value ?? req.body)]
    );
    res.json({ setting: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

export default router;
