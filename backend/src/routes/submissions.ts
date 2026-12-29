import { Router } from 'express';
import { z } from 'zod';
import { query } from '../config/db';
import { requireAuth, requireRole } from '../middleware/auth';
import { processUploadedFile, upload } from '../middleware/upload';
import { slugify } from '../utils/helpers';

const router = Router();

const submissionSchema = z.object({
  submissionType: z.enum(['news_tip', 'blog_post', 'archive_media', 'event_coverage']),
  title: z.string().min(4).max(190),
  body: z.string().min(15).max(5000),
  submitterName: z.string().min(2).max(110),
  submitterEmail: z.string().email().optional().or(z.literal('')),
  submitterLocation: z.string().max(110).optional(),
  suggestedYear: z.coerce.number().int().min(1900).max(2100).optional().nullable(),
  suggestedEvent: z.string().max(150).optional(),
  suggestedCollectionId: z.string().uuid().optional().nullable().or(z.literal('')),
  rightsConfirmed: z.union([z.boolean(), z.string()]).optional(),
});

// Public community submission endpoint with Multer file upload
router.post('/', upload.single('media'), async (req, res, next) => {
  try {
    const data = submissionSchema.parse(req.body);
    const rightsConfirmed = data.rightsConfirmed === true || data.rightsConfirmed === 'true';

    let mediaAssetId: string | null = null;
    let mediaUrl: string | null = null;
    let thumbnailUrl: string | null = null;
    let mediaType: string | null = null;

    if (req.file) {
      const asset = await processUploadedFile(
        req.file,
        null,
        `Submitted by ${data.submitterName} (${rightsConfirmed ? 'Rights confirmed' : 'Needs verification'})`
      );
      mediaAssetId = asset.id;
      mediaUrl = asset.fileUrl;
      thumbnailUrl = asset.thumbnailUrl;
      mediaType = asset.mediaType;
    }

    const inserted = await query(
      `INSERT INTO submissions
        (submission_type, title, body, submitter_name, submitter_email, submitter_location,
         suggested_year, suggested_event, suggested_collection_id,
         media_asset_id, media_url, thumbnail_url, media_type, rights_confirmed, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'pending')
       RETURNING id, submission_type, title, status, created_at`,
      [
        data.submissionType,
        data.title,
        data.body,
        data.submitterName,
        data.submitterEmail || null,
        data.submitterLocation || null,
        data.suggestedYear || new Date().getFullYear(),
        data.suggestedEvent || null,
        data.suggestedCollectionId || null,
        mediaAssetId,
        mediaUrl,
        thumbnailUrl,
        mediaType,
        rightsConfirmed,
      ]
    );

    res.status(201).json({
      submission: inserted.rows[0],
      message: 'Thank you! Your submission has been queued for community moderator review.',
    });
  } catch (err) {
    next(err);
  }
});

// Staff moderation queue list
router.get(
  '/',
  requireAuth,
  requireRole('community_admin', 'moderator', 'editor', 'archive_manager'),
  async (req, res, next) => {
    try {
      const status = String(req.query.status || 'all');
      const params: unknown[] = [];
      let whereSql = '';
      if (status !== 'all') {
        params.push(status);
        whereSql = 'WHERE s.status = $1';
      }

      const result = await query(
        `SELECT s.*, c.title AS collection_title
         FROM submissions s
         LEFT JOIN archive_collections c ON c.id = s.suggested_collection_id
         ${whereSql}
         ORDER BY CASE s.status WHEN 'pending' THEN 0 ELSE 1 END, s.created_at DESC`,
        params
      );
      res.json({ submissions: result.rows });
    } catch (err) {
      next(err);
    }
  }
);

// Approve or reject submission (can auto-promote into News, Blog, or Archive Item!)
router.patch(
  '/:id/review',
  requireAuth,
  requireRole('community_admin', 'moderator', 'editor', 'archive_manager'),
  async (req, res, next) => {
    try {
      const schema = z.object({
        action: z.enum(['approve', 'reject']),
        moderatorNotes: z.string().max(600).optional(),
        publishNow: z.boolean().optional(),
        targetCollectionId: z.string().uuid().optional().nullable(),
      });
      const { action, moderatorNotes, publishNow, targetCollectionId } = schema.parse(req.body);

      const subRes = await query<{
        id: string;
        submission_type: string;
        title: string;
        body: string;
        submitter_name: string;
        submitter_location: string | null;
        suggested_year: number | null;
        suggested_event: string | null;
        suggested_collection_id: string | null;
        media_asset_id: string | null;
        media_url: string | null;
        thumbnail_url: string | null;
        media_type: string | null;
      }>(`SELECT * FROM submissions WHERE id = $1`, [req.params.id]);

      const sub = subRes.rows[0];
      if (!sub) {
        res.status(404).json({ error: 'Submission not found' });
        return;
      }

      const newStatus = action === 'approve' ? 'approved' : 'rejected';
      await query(
        `UPDATE submissions
         SET status = $1, moderator_notes = $2, reviewed_by = $3, reviewed_at = NOW()
         WHERE id = $4`,
        [newStatus, moderatorNotes || null, req.user!.id, sub.id]
      );

      let createdRecord: { type: string; id: string } | null = null;
      if (action === 'approve' && publishNow) {
        if (sub.submission_type === 'archive_media' && sub.media_url) {
          let collectionId = targetCollectionId || sub.suggested_collection_id;
          if (!collectionId) {
            const fallback = await query<{ id: string }>(
              `SELECT id FROM archive_collections WHERE is_public = TRUE ORDER BY year DESC LIMIT 1`
            );
            collectionId = fallback.rows[0]?.id || null;
          }
          if (collectionId) {
            const ins = await query<{ id: string }>(
              `INSERT INTO archive_items
                (collection_id, title, description, year, event_name, location, contributor_name,
                 media_type, media_url, thumbnail_url, media_asset_id, rights_note, is_public, uploaded_by)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,TRUE,$13)
               RETURNING id`,
              [
                collectionId,
                sub.title,
                sub.body,
                sub.suggested_year || new Date().getFullYear(),
                sub.suggested_event || 'Community Contribution',
                sub.submitter_location || 'Community',
                sub.submitter_name,
                sub.media_type || 'photo',
                sub.media_url,
                sub.thumbnail_url,
                sub.media_asset_id,
                'Community submission approved by moderator with contributor credit.',
                req.user!.id,
              ]
            );
            createdRecord = { type: 'archive_item', id: ins.rows[0].id };
          }
        } else if (sub.submission_type === 'blog_post') {
          const slug = `${slugify(sub.title)}-${Date.now().toString(36).slice(-4)}`;
          const ins = await query<{ id: string }>(
            `INSERT INTO blog_posts
              (title, slug, summary, body, category, featured_image_url, featured_thumbnail_url,
               author_name, author_role_label, status, published_at)
             VALUES ($1,$2,$3,$4,'community',$5,$6,$7,'Community Contributor','published',NOW())
             RETURNING id`,
            [sub.title, slug, sub.body.slice(0, 220), sub.body, sub.media_url, sub.thumbnail_url, sub.submitter_name]
          );
          createdRecord = { type: 'blog_post', id: ins.rows[0].id };
        } else {
          const slug = `${slugify(sub.title)}-${Date.now().toString(36).slice(-4)}`;
          const ins = await query<{ id: string }>(
            `INSERT INTO news_articles
              (title, slug, summary, body, category, featured_image_url, featured_thumbnail_url,
               author_name, editor_name, status, published_at)
             VALUES ($1,$2,$3,$4,'community',$5,$6,$7,$8,'published',NOW())
             RETURNING id`,
            [
              sub.title,
              slug,
              sub.body.slice(0, 220),
              sub.body,
              sub.media_url,
              sub.thumbnail_url,
              sub.submitter_name,
              req.user!.fullName,
            ]
          );
          createdRecord = { type: 'news_article', id: ins.rows[0].id };
        }
      }

      res.json({ ok: true, status: newStatus, createdRecord });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
