import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const env = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl:
    process.env.DATABASE_URL ||
    'postgresql://community_user:community_dev_password@localhost:5432/community_platform',
  jwtSecret: process.env.JWT_SECRET || 'change-this-in-production-ihiomaclan-archive-secret-2026',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  uploadDir: path.resolve(process.cwd(), process.env.UPLOAD_DIR || 'uploads'),
  maxUploadBytes: parseInt(process.env.MAX_UPLOAD_MB || '25', 10) * 1024 * 1024,
  publicApiUrl: process.env.PUBLIC_API_URL || 'http://localhost:4000',
  publicMediaBase: process.env.PUBLIC_MEDIA_BASE || '',
};
