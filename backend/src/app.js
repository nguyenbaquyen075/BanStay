import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { config } from './config/index.js';
import apiRoutes from './routes/index.js';
import { notFound, errorHandler } from './middlewares/errorHandler.js';
import { authenticate } from './routes/auth.routes.js';
import { check } from './validate.js';
import { dirname, join } from 'node:path';

export function createApp(db, { logging = true, uploadDir = config.uploadDir, backupDir = join(dirname(config.dbPath), 'backups') } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);
  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    });
    if (config.production) res.set('Strict-Transport-Security', 'max-age=31536000');
    next();
  });
  app.use(cors({ origin: config.clientUrl }));
  app.use(express.json({ limit: '64kb' }));
  if (logging) app.use(morgan('dev'));
  app.use('/uploads', express.static(uploadDir, { index: false, redirect: false }));
  app.use('/api', (req, res, next) => {
    req.db = db;
    req.uploadDir = uploadDir;
    req.backupDir = backupDir;
    res.set('Cache-Control', 'private, no-store');
    check(
      Object.values(req.query).every((value) => typeof value === 'string' && value.length <= 500),
      'Tham số truy vấn bị lặp hoặc quá dài.',
    );
    next();
  });
  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api', authenticate, apiRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
