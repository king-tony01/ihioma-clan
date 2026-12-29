import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth';
import { processUploadedFile, upload } from '../middleware/upload';
import { normalizeTags, parsePositiveInt, slugify } from '../utils/helpers';

const router = Router();

const newsBodySchema = z.object({
  title: z.string().min(4).max(210),
  summary: z.string().min(10).max(500),
  body: z.string().min(20),
  category: z.string().min(2).max(60).default('community'),
  tags: z.union([z.string(), z.array(z.string())]).optional(),
  authorName: z.string().min(2).max(110).optional(),
  editorName: z.string().max(110).optional(),
  status: z.enum(['draft', 'scheduled', 'published', 'archived']).default('draft'),
  isBreaking: z.union([z.boolean(), z.string()]).optional(),
  scheduledFor: z.string().optional().nullable(),
  eventDate: z.string().optional().nullable(),
  eventLocation: z.string().max(170).optional().nullable(),
});

// List news articles (public sees only published; staff can pass status=all)
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const category = String(req.query.category || '').trim();
    const q = String(req.query.q || '').trim();
    const limit = parsePositiveInt(req.query.limit, 20, 50);
    const isStaff = req.user && ['super_admin', 'community_admin', 'editor', 'moderator'].includes(req.user.role);
    const requestedStatus = String(req.query.status || (isStaff ? 'all' : 'published'));

    const clauses: string[] = [];
    const params: unknown[] = [];

    if (!isStaff || requestedStatus === 'published') {
      clauses.push(`status = 'published'`);
    } else if (requestedStatus !== 'all') {
      params.push(requestedStatus);
      clauses.push(`status = $${params.length}`);
    }

    if (category && category !== 'all') {
      params.push(category);
      clauses.push(`LOWER(category) = LOWER($${params.length})`);
    }
    if (q) {
      params.push(`%${q}%`);
      clauses.push(`(title ILIKE $${params.length} OR summary ILIKE $${params.length})`);
    }

    params.push(limit);
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const result = await query(
      `SELECT id, title, slug, summary, category, tags, featured_image_url, featured_thumbnail_url,
              author_name, editor_name, status, is_breaking, event_date, event_location,
              view_count, published_at, scheduled_for, created_at, updated_at
       FROM news_articles
       ${whereSql}
       ORDER BY is_breaking DESC, COALESCE(published_at, created_at) DESC
       LIMIT $${params.length}`,
      params
    );

    res.json({ articles: result.rows });
  } catch (err) {
    next(err);
  }
});

// Get single news article by slug (and increment view counter)
router.get('/:slug', optionalAuth, async (req, res, next) => {
  try {
    const isStaff = req.user && ['super_admin', 'community_admin', 'editor', 'moderator'].includes(req.user.role);
    const result = await query<{ id: string; status: string; category: string }>(
      `SELECT * FROM news_articles WHERE slug = $1 LIMIT 1`,
      [req.params.slug]
    );
    const article = result.rows[0];
    if (!article || (article.status !== 'published' && !isStaff)) {
      res.status(404).json({ error: 'News article not found' });
      return;
    }

    if (article.status === 'published') {
      await query(`UPDATE news_articles SET view_count = view_count + 1 WHERE id = $1`, [article.id]);
    }

    const relatedRes = await query(
      `SELECT id, title, slug, summary, category, featured_thumbnail_url, published_at
       FROM news_articles
       WHERE status = 'published' AND id <> $1 AND category = $2
       ORDER BY published_at DESC LIMIT 3`,
      [article.id, article.category]
    );

    res.json({ article, related: relatedRes.rows });
  } catch (err) {
    next(err);
  }
});

// Create news article (supports optional Multer featured image upload)
router.post(
  '/',
  requireAuth,
  requireRole('community_admin', 'editor'),
  upload.single('image'),
  async (req, res, next) => {
    try {
      const data = newsBodySchema.parse(req.body);
      const baseSlug = slugify(data.title) || 'news-article';
      const slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
      const tags = normalizeTags(data.tags);
      const isBreaking = data.isBreaking === true || data.isBreaking === 'true';

      let imgUrl: string | null = null;
      let thumbUrl: string | null = null;
      let assetId: string | null = null;

      if (req.file) {
        const asset = await processUploadedFile(req.file, req.user!.id);
        imgUrl = asset.fileUrl;
        thumbUrl = asset.thumbnailUrl;
        assetId = asset.id;
      }

      const publishedAt = data.status === 'published' ? new Date().toISOString() : null;
      const inserted = await query(
        `INSERT INTO news_articles
          (title, slug, summary, body, category, tags, featured_image_url, featured_thumbnail_url,
           media_asset_id, author_id, author_name, editor_name, status, is_breaking,
           event_date, event_location, published_at, scheduled_for)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
         RETURNING *`,
        [
          data.title,
          slug,
          data.summary,
          data.body,
          data.category,
          tags,
          imgUrl,
          thumbUrl,
          assetId,
          req.user!.id,
          data.authorName || req.user!.fullName,
          data.editorName || req.user!.fullName,
          data.status,
          isBreaking,
          data.eventDate || null,
          data.eventLocation || null,
          publishedAt,
          data.scheduledFor || null,
        ]
      );

      res.status(201).json({ article: inserted.rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

// Update news article
router.put(
  '/:id',
  requireAuth,
  requireRole('community_admin', 'editor'),
  upload.single('image'),
  async (req, res, next) => {
    try {
      const data = newsBodySchema.partial().parse(req.body);
      const existingRes = await query<{ id: string; status: string; published_at: string | null }>(
        `SELECT id, status, published_at FROM news_articles WHERE id = $1`,
        [req.params.id]
      );
      if (!existingRes.rows[0]) {
        res.status(404).json({ error: 'News article not found' });
        return;
      }

      const fields: string[] = [];
      const params: unknown[] = [];

      const push = (col: string, val: unknown) => {
        params.push(val);
        fields.push(`${col} = $${params.length}`);
      };

      if (data.title !== undefined) push('title', data.title);
      if (data.summary !== undefined) push('summary', data.summary);
      if (data.body !== undefined) push('body', data.body);
      if (data.category !== undefined) push('category', data.category);
      if (data.tags !== undefined) push('tags', normalizeTags(data.tags));
      if (data.authorName !== undefined) push('author_name', data.authorName);
      if (data.editorName !== undefined) push('editor_name', data.editorName);
      if (data.isBreaking !== undefined) push('is_breaking', data.isBreaking === true || data.isBreaking === 'true');
      if (data.status !== undefined) {
        push('status', data.status);
        if (data.status === 'published' && !existingRes.rows[0].published_at) {
          push('published_at', new Date().toISOString());
        }
      }

      if (req.file) {
        const asset = await processUploadedFile(req.file, req.user!.id);
        push('featured_image_url', asset.fileUrl);
        push('featured_thumbnail_url', asset.thumbnailUrl);
        push('media_asset_id', asset.id);
      }

      push('updated_at', new Date().toISOString());
      params.push(req.params.id);

      const updated = await query(
        `UPDATE news_articles SET ${fields.join(', ')} WHERE id = $${params.length} RETURNING *`,
        params
      );
      res.json({ article: updated.rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:id', requireAuth, requireRole('community_admin', 'editor'), async (req, res, next) => {
  try {
    await query(`DELETE FROM news_articles WHERE id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
