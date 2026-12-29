import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { pool } from './config/db';
import authRoutes from './routes/auth';
import publicRoutes from './routes/public';
import newsRoutes from './routes/news';
import blogRoutes from './routes/blog';
import archiveRoutes from './routes/archives';
import submissionRoutes from './routes/submissions';
import adminRoutes from './routes/admin';
import { errorHandler } from './middleware/errorHandler';

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
    origin: env.corsOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  })
);
app.use(morgan('dev'));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Static serving of uploaded media & generated low-bandwidth thumbnails
app.use(
  '/uploads',
  express.static(env.uploadDir, {
    maxAge: '7d',
    dotfiles: 'deny',
  })
);

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected', timestamp: new Date().toISOString() });
  } catch {
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/blog', blogRoutes);
app.use('/api/archives', archiveRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/admin', adminRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

app.use(errorHandler);

app.listen(env.port, () => {
  console.log(`Community Digital Platform API listening on http://localhost:${env.port}`);
});
