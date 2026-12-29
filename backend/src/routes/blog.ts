import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth';
import { processUploadedFile, upload } from '../middleware/upload';
import { normalizeTags, parsePositiveInt, slugify } from '../utils/helpers';

const router = Router();

const blogBodySchema = z.object({
  title: z.string().min(4).max(210),
  summary: z.string().min(10).max(500),
  body: z.string().min(20),
  category: z.string().min(2).max(60).default('history'),
  seriesId: z.string().uuid().optional().nullable(),
  tags: z.union([z.string(), z.array(z.string())]).optional(),
  authorName: z.string().min(2).max(110).optional(),
  authorRoleLabel: z.string().max(100).optional(),
  readTimeMinutes: z.coerce.number().int().min(1).max(60).optional(),
  status: z.enum(['draft', 'scheduled', 'published', 'archived']).default('draft'),
});

router.get('/series', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT s.id, s.title, s.slug, s.description,
              COUNT(b.id)::int AS post_count
       FROM blog_series s
       LEFT JOIN blog_posts b ON b.series_id = s.id AND b.status = 'published'
       GROUP BY s.id
       ORDER BY s.title ASC`
    );
    res.json({ series: result.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const category = String(req.query.category || '').trim();
    const seriesSlug = String(req.query.series || '').trim();
    const limit = parsePositiveInt(req.query.limit, 20, 50);
    const isStaff = req.user && ['super_admin', 'community_admin', 'editor'].includes(req.user.role);
    const requestedStatus = String(req.query.status || (isStaff ? 'all' : 'published'));

    const clauses: string[] = [];
    const params: unknown[] = [];

    if (!isStaff || requestedStatus === 'published') {
      clauses.push(`b.status = 'published'`);
    } else if (requestedStatus !== 'all') {
      params.push(requestedStatus);
      clauses.push(`b.status = $${params.length}`);
    }

    if (category && category !== 'all') {
      params.push(category);
      clauses.push(`LOWER(b.category) = LOWER($${params.length})`);
    }
    if (seriesSlug) {
      params.push(seriesSlug);
      clauses.push(`s.slug = $${params.length}`);
    }

    params.push(limit);
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const result = await query(
      `SELECT b.id, b.title, b.slug, b.summary, b.category, b.series_id, b.tags,
              b.featured_image_url, b.featured_thumbnail_url, b.author_name,
              b.author_role_label, b.read_time_minutes, b.status, b.view_count,
              b.published_at, b.created_at, s.title AS series_title, s.slug AS series_slug
       FROM blog_posts b
       LEFT JOIN blog_series s ON s.id = b.series_id
       ${whereSql}
       ORDER BY COALESCE(b.published_at, b.created_at) DESC
       LIMIT $${params.length}`,
      params
    );

    res.json({ posts: result.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/:slug', optionalAuth, async (req, res, next) => {
  try {
    const isStaff = req.user && ['super_admin', 'community_admin', 'editor'].includes(req.user.role);
    const result = await query<{ id: string; status: string; category: string; series_id: string | null }>(
      `SELECT b.*, s.title AS series_title, s.slug AS series_slug, s.description AS series_description
       FROM blog_posts b
       LEFT JOIN blog_series s ON s.id = b.series_id
       WHERE b.slug = $1 LIMIT 1`,
      [req.params.slug]
    );
    const post = result.rows[0];
    if (!post || (post.status !== 'published' && !isStaff)) {
      res.status(404).json({ error: 'Blog post not found' });
      return;
    }

    if (post.status === 'published') {
      await query(`UPDATE blog_posts SET view_count = view_count + 1 WHERE id = $1`, [post.id]);
    }

    const related = await query(
      `SELECT id, title, slug, summary, category, featured_thumbnail_url, author_name, read_time_minutes, published_at
       FROM blog_posts
       WHERE status = 'published' AND id <> $1
         AND (category = $2 OR ($3::uuid IS NOT NULL AND series_id = $3))
       ORDER BY published_at DESC LIMIT 3`,
      [post.id, post.category, post.series_id]
    );

    res.json({ post, related: related.rows });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  requireAuth,
  requireRole('community_admin', 'editor'),
  upload.single('image'),
  async (req, res, next) => {
    try {
      const data = blogBodySchema.parse(req.body);
      const slug = `${slugify(data.title) || 'blog-post'}-${Date.now().toString(36).slice(-4)}`;
      const tags = normalizeTags(data.tags);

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
      const estimatedRead = data.readTimeMinutes || Math.max(2, Math.ceil(data.body.split(/\s+/).length / 180));

      const inserted = await query(
        `INSERT INTO blog_posts
          (title, slug, summary, body, category, series_id, tags, featured_image_url, featured_thumbnail_url,
           media_asset_id, author_id, author_name, author_role_label, read_time_minutes, status, published_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         RETURNING *`,
        [
          data.title,
          slug,
          data.summary,
          data.body,
          data.category,
          data.seriesId || null,
          tags,
          imgUrl,
          thumbUrl,
          assetId,
          req.user!.id,
          data.authorName || req.user!.fullName,
          data.authorRoleLabel || 'Community Contributor',
          estimatedRead,
          data.status,
          publishedAt,
        ]
      );
      res.status(201).json({ post: inserted.rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/:id',
  requireAuth,
  requireRole('community_admin', 'editor'),
  upload.single('image'),
  async (req, res, next) => {
    try {
      const data = blogBodySchema.partial().parse(req.body);
      const existing = await query<{ id: string; published_at: string | null }>(
        `SELECT id, published_at FROM blog_posts WHERE id = $1`,
        [req.params.id]
      );
      if (!existing.rows[0]) {
        res.status(404).json({ error: 'Blog post not found' });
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
      if (data.seriesId !== undefined) push('series_id', data.seriesId || null);
      if (data.tags !== undefined) push('tags', normalizeTags(data.tags));
      if (data.authorName !== undefined) push('author_name', data.authorName);
      if (data.authorRoleLabel !== undefined) push('author_role_label', data.authorRoleLabel);
      if (data.readTimeMinutes !== undefined) push('read_time_minutes', data.readTimeMinutes);
      if (data.status !== undefined) {
        push('status', data.status);
        if (data.status === 'published' && !existing.rows[0].published_at) {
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
        `UPDATE blog_posts SET ${fields.join(', ')} WHERE id = $${params.length} RETURNING *`,
        params
      );
      res.json({ post: updated.rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:id', requireAuth, requireRole('community_admin', 'editor'), async (req, res, next) => {
  try {
    await query(`DELETE FROM blog_posts WHERE id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
