import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import { pingDb } from './db.js';
import { config } from './config.js';

export function createApp() {
  const app = express();

  // Correct client IPs / protocol behind a reverse proxy (Render, Railway, Nginx...).
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Same-origin deploys need no configuration; a cross-domain frontend sets CORS_ORIGIN.
  app.use(cors(config.corsOrigins.length ? { origin: config.corsOrigins } : {}));
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', async (req, res) => {
    try {
      await pingDb();
      res.json({ status: 'ok', database: 'up' });
    } catch {
      res.status(503).json({ status: 'error', database: 'down' });
    }
  });

  app.use('/api/auth', authRoutes);

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Not found.' });
  });

  // Central error handler: never leak stack traces to the client.
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, next) => {
    if (error?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON body.' });
    }

    // Expected, client-facing failures (e.g. an invalid Google token).
    if (error?.status >= 400 && error.status < 500) {
      return res.status(error.status).json({ error: error.message });
    }

    console.error('[api] unhandled error:', error);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });

  return app;
}
