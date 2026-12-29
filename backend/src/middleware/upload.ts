import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import sharp from 'sharp';
import { env } from '../config/env';
import { detectMediaType } from '../utils/helpers';
import { query } from '../config/db';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
  'application/pdf',
]);

// Ensure upload directories exist
export const mediaDir = path.join(env.uploadDir, 'media');
export const thumbsDir = path.join(env.uploadDir, 'thumbs');
fs.mkdirSync(mediaDir, { recursive: true });
fs.mkdirSync(thumbsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, mediaDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '') || '';
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, unique);
  },
});

export const upload = multer({
  storage,
  limits: {
    fileSize: env.maxUploadBytes,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type (${file.mimetype}). Allowed: JPG, PNG, WebP, GIF, MP4, WebM, MP3, WAV, OGG, PDF.`));
    }
  },
});

export interface ProcessedAsset {
  id: string;
  fileUrl: string;
  thumbnailUrl: string | null;
  mediaType: 'photo' | 'video' | 'audio' | 'document';
  mimeType: string;
  fileSizeBytes: number;
  width: number | null;
  height: number | null;
}

/**
 * Processes a Multer-uploaded file, generates a low-bandwidth JPEG preview
 * thumbnail for images (ideal for diaspora/low-bandwidth viewing), and records
 * the asset in PostgreSQL.
 */
export async function processUploadedFile(
  file: Express.Multer.File,
  uploadedBy?: string | null,
  rightsNote?: string | null
): Promise<ProcessedAsset> {
  const mediaType = detectMediaType(file.mimetype);
  const fileUrl = `${env.publicMediaBase}/uploads/media/${file.filename}`;
  let thumbnailUrl: string | null = null;
  let width: number | null = null;
  let height: number | null = null;

  if (mediaType === 'photo') {
    const thumbFilename = `thumb-${path.parse(file.filename).name}.jpg`;
    const thumbPath = path.join(thumbsDir, thumbFilename);
    try {
      const metadata = await sharp(file.path).metadata();
      width = metadata.width ?? null;
      height = metadata.height ?? null;

      await sharp(file.path)
        .rotate()
        .resize({ width: 640, withoutEnlargement: true })
        .jpeg({ quality: 65, mozjpeg: true })
        .toFile(thumbPath);
      thumbnailUrl = `${env.publicMediaBase}/uploads/thumbs/${thumbFilename}`;
    } catch (err) {
      console.warn('Thumbnail generation skipped:', err);
      thumbnailUrl = fileUrl;
    }
  }

  const res = await query<{ id: string }>(
    `INSERT INTO media_assets
      (filename, original_name, mime_type, media_type, file_size_bytes, file_url, thumbnail_url, width, height, uploaded_by, rights_note)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     RETURNING id`,
    [
      file.filename,
      file.originalname.slice(0, 250),
      file.mimetype,
      mediaType,
      file.size,
      fileUrl,
      thumbnailUrl,
      width,
      height,
      uploadedBy ?? null,
      rightsNote ?? null,
    ]
  );

  return {
    id: res.rows[0].id,
    fileUrl,
    thumbnailUrl,
    mediaType,
    mimeType: file.mimetype,
    fileSizeBytes: file.size,
    width,
    height,
  };
}
