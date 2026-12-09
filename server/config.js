const isProd = process.env.NODE_ENV === 'production';

const DEV_SECRET = 'dev-only-insecure-secret-change-me';

// In production a missing secret must fail loudly at boot instead of silently
// using a known value (or a random one that logs everyone out on restart).
const JWT_SECRET = process.env.JWT_SECRET?.trim() || (isProd ? '' : DEV_SECRET);

if (!JWT_SECRET) {
  throw new Error(
    'JWT_SECRET is not set. Add it to your environment variables before starting in production.'
  );
}

if (!isProd && JWT_SECRET === DEV_SECRET) {
  console.warn('[config] Using the development JWT secret. Set JWT_SECRET before deploying.');
}

const corsOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const config = {
  isProd,
  port: Number(process.env.PORT) || 4000,
  jwtSecret: JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigins,
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3307,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD ?? '2026',
    database: process.env.DB_NAME || 'auth_app',
  },
};
