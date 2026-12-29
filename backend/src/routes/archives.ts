import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth';
import { processUploadedFile, upload } from '../middleware/upload';
import { normalizeTags, slugify } from '../utils/helpers';

const router = Router();

const collectionSchema = z.object({
  title: z.string().min(3).max(170),
  description: z.string().min(10).max(1000),
  year: z.coerce.number().int().min(1900).max(2100),
  eventName: z.string().min(2).max(150),
  location: z.string().max(150).optional().nullable(),
  isFeatured: z.union([z.boolean(), z.string()]).optional(),
  isPublic: z.union([z.boolean(), z.string()]).optional(),
});

const itemSchema = z.object({
  collectionId: z.string().uuid(),
  title: z.string().min(3).max(190),
  description: z.string().max(1500).optional().nullable(),
  year: z.coerce.number().int().min(1900).max(2100),
  eventName: z.string().min(2).max(150),
  location: z.string().max(150).optional().nullable(),
  contributorName: z.string().min(2).max(130),
  mediaType: z.enum(['photo', 'video', 'document', 'audio']).optional(),
  externalVideoUrl: z.string().url().optional().nullable().or(z.literal('')),
  tags: z.union([z.string(), z.array(z.string())]).optional(),
  rightsNote: z.string().max(500).optional().nullable(),
  isPublic: z.union([z.boolean(), z.string()]).optional(),
  allowDownload: z.union([z.boolean(), z.string()]).optional(),
});

// List archive collections with counts
router.get('/collections', optionalAuth, async (req, res, next) => {
  try {
    const canViewPrivate =
      req.user && ['super_admin', 'community_admin', 'archive_manager', 'member'].includes(req.user.role);
    const includePrivate = canViewPrivate && req.query.includePrivate === 'true';

    const whereSql = includePrivate ? '' : 'WHERE c.is_public = TRUE';
    const result = await query(
      `SELECT c.*, COUNT(i.id)::int AS item_count
       FROM archive_collections c
       LEFT JOIN archive_items i ON i.collection_id = c.id ${includePrivate ? '' : 'AND i.is_public = TRUE'}
       ${whereSql}
       GROUP BY c.id
       ORDER BY c.is_featured DESC, c.year DESC, c.created_at DESC`
    );

    res.json({ collections: result.rows });
  } catch (err) {
    next(err);
  }
});

// Get distinct filter facets (years, events, media types) for archive explorer
router.get('/facets', async (_req, res, next) => {
  try {
    const [yearsRes, eventsRes, typesRes] = await Promise.all([
      query<{ year: number }>(
        `SELECT DISTINCT year FROM archive_items WHERE is_public = TRUE ORDER BY year DESC`
      ),
      query<{ event_name: string }>(
        `SELECT DISTINCT event_name FROM archive_items WHERE is_public = TRUE ORDER BY event_name ASC`
      ),
      query<{ media_type: string; count: number }>(
        `SELECT media_type, COUNT(*)::int AS count FROM archive_items WHERE is_public = TRUE GROUP BY media_type ORDER BY count DESC`
      ),
    ]);
    res.json({
      years: yearsRes.rows.map((r) => r.year),
      events: eventsRes.rows.map((r) => r.event_name),
      mediaTypes: typesRes.rows,
    });
  } catch (err) {
    next(err);
  }
});

// Search & filter archive items
router.get('/items', optionalAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const year = req.query.year ? parseInt(String(req.query.year), 10) : null;
    const event = String(req.query.event || '').trim();
    const mediaType = String(req.query.mediaType || '').trim();
    const collectionId = String(req.query.collectionId || '').trim();
    const canViewPrivate =
      req.user && ['super_admin', 'community_admin', 'archive_manager', 'member'].includes(req.user.role);
    const includePrivate = canViewPrivate && req.query.includePrivate === 'true';

    const clauses: string[] = [];
    const params: unknown[] = [];

    if (!includePrivate) {
      clauses.push(`i.is_public = TRUE AND c.is_public = TRUE`);
    }
    if (year && !Number.isNaN(year)) {
      params.push(year);
      clauses.push(`i.year = $${params.length}`);
    }
    if (event && event !== 'all') {
      params.push(event);
      clauses.push(`LOWER(i.event_name) = LOWER($${params.length})`);
    }
    if (mediaType && mediaType !== 'all') {
      params.push(mediaType);
      clauses.push(`i.media_type = $${params.length}`);
    }
    if (collectionId) {
      params.push(collectionId);
      clauses.push(`i.collection_id = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`, q.toLowerCase());
      clauses.push(
        `(i.title ILIKE $${params.length - 1} OR COALESCE(i.description,'') ILIKE $${params.length - 1} OR i.contributor_name ILIKE $${params.length - 1} OR i.event_name ILIKE $${params.length - 1} OR $${params.length} = ANY(i.tags))`
      );
    }

    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const result = await query(
      `SELECT i.*, c.title AS collection_title, c.slug AS collection_slug
       FROM archive_items i
       JOIN archive_collections c ON c.id = i.collection_id
       ${whereSql}
       ORDER BY i.year DESC, i.created_at DESC
       LIMIT 60`,
      params
    );

    res.json({ items: result.rows });
  } catch (err) {
    next(err);
  }
});

// Single collection detail with items
router.get('/collections/:slug', optionalAuth, async (req, res, next) => {
  try {
    const canViewPrivate =
      req.user && ['super_admin', 'community_admin', 'archive_manager', 'member'].includes(req.user.role);
    const colRes = await query<{ id: string; is_public: boolean }>(
      `SELECT * FROM archive_collections WHERE slug = $1 LIMIT 1`,
      [req.params.slug]
    );
    const collection = colRes.rows[0];
    if (!collection) {
      res.status(404).json({ error: 'Archive collection not found' });
      return;
    }
    if (!collection.is_public && !canViewPrivate) {
      res.status(403).json({
        error: 'This archive collection is private and restricted to authorized community members.',
        isPrivate: true,
      });
      return;
    }

    await query(`UPDATE archive_collections SET view_count = view_count + 1 WHERE id = $1`, [collection.id]);

    const itemsRes = await query(
      `SELECT * FROM archive_items
       WHERE collection_id = $1 ${canViewPrivate ? '' : 'AND is_public = TRUE'}
       ORDER BY year DESC, created_at DESC`,
      [collection.id]
    );

    res.json({ collection, items: itemsRes.rows });
  } catch (err) {
    next(err);
  }
});

// Create archive collection (with optional cover photo via Multer)
router.post(
  '/collections',
  requireAuth,
  requireRole('community_admin', 'archive_manager'),
  upload.single('cover'),
  async (req, res, next) => {
    try {
      const data = collectionSchema.parse(req.body);
      const slug = `${slugify(data.title) || 'collection'}-${Date.now().toString(36).slice(-4)}`;
      const isFeatured = data.isFeatured === true || data.isFeatured === 'true';
      const isPublic = data.isPublic === undefined ? true : data.isPublic === true || data.isPublic === 'true';

      let coverUrl: string | null = null;
      let coverThumbUrl: string | null = null;
      if (req.file) {
        const asset = await processUploadedFile(req.file, req.user!.id);
        coverUrl = asset.fileUrl;
        coverThumbUrl = asset.thumbnailUrl;
      }

      const inserted = await query(
        `INSERT INTO archive_collections
          (title, slug, description, year, event_name, location, cover_image_url, cover_thumbnail_url, is_featured, is_public, curator_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING *`,
        [
          data.title,
          slug,
          data.description,
          data.year,
          data.eventName,
          data.location || null,
          coverUrl,
          coverThumbUrl,
          isFeatured,
          isPublic,
          req.user!.id,
        ]
      );

      res.status(201).json({ collection: inserted.rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

// Upload archive item via Multer (auto-generates low-bandwidth thumbnail for photos)
router.post(
  '/items',
  requireAuth,
  requireRole('community_admin', 'archive_manager'),
  upload.single('media'),
  async (req, res, next) => {
    try {
      const data = itemSchema.parse(req.body);
      const tags = normalizeTags(data.tags);
      const isPublic = data.isPublic === undefined ? true : data.isPublic === true || data.isPublic === 'true';
      const allowDownload =
        data.allowDownload === undefined ? true : data.allowDownload === true || data.allowDownload === 'true';

      let mediaUrl = data.externalVideoUrl || '';
      let thumbnailUrl: string | null = null;
      let mediaType = data.mediaType || 'photo';
      let assetId: string | null = null;

      if (req.file) {
        const asset = await processUploadedFile(req.file, req.user!.id, data.rightsNote || null);
        mediaUrl = asset.fileUrl;
        thumbnailUrl = asset.thumbnailUrl;
        mediaType = data.mediaType || asset.mediaType;
        assetId = asset.id;
      }

      if (!mediaUrl) {
        res.status(400).json({ error: 'Please upload a media file or provide an external video URL.' });
        return;
      }

      const inserted = await query(
        `INSERT INTO archive_items
          (collection_id, title, description, year, event_name, location, contributor_name,
           media_type, media_url, thumbnail_url, external_video_url, media_asset_id,
           tags, rights_note, is_public, allow_download, uploaded_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
         RETURNING *`,
        [
          data.collectionId,
          data.title,
          data.description || null,
          data.year,
          data.eventName,
          data.location || null,
          data.contributorName,
          mediaType,
          mediaUrl,
          thumbnailUrl,
          data.externalVideoUrl || null,
          assetId,
          tags,
          data.rightsNote || 'Community Archive License — credit contributor on reuse.',
          isPublic,
          allowDownload,
          req.user!.id,
        ]
      );

      // Set collection cover automatically if empty
      if (mediaType === 'photo') {
        await query(
          `UPDATE archive_collections
           SET cover_image_url = COALESCE(cover_image_url, $1),
               cover_thumbnail_url = COALESCE(cover_thumbnail_url, $2)
           WHERE id = $3`,
          [mediaUrl, thumbnailUrl || mediaUrl, data.collectionId]
        );
      }

      res.status(201).json({ item: inserted.rows[0] });
    } catch (err) {
      next(err);
    }
  }
);

router.patch('/items/:id/visibility', requireAuth, requireRole('community_admin', 'archive_manager'), async (req, res, next) => {
  try {
    const isPublic = Boolean(req.body.isPublic);
    const updated = await query(
      `UPDATE archive_items SET is_public = $1 WHERE id = $2 RETURNING *`,
      [isPublic, req.params.id]
    );
    res.json({ item: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

router.delete('/items/:id', requireAuth, requireRole('community_admin', 'archive_manager'), async (req, res, next) => {
  try {
    await query(`DELETE FROM archive_items WHERE id = $1`, [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
