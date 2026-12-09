import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getPool } from '../db.js';
import { publicUser, requireAuth, signToken } from '../middleware/auth.js';
import { getGoogleClientId, isGoogleConfigured, verifyGoogleCredential } from '../services/google.js';
import { findOrCreateGoogleUser } from '../services/users.js';

const router = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const BCRYPT_ROUNDS = 10;

// Allows async handlers to reject into the Express error handler (Express 4).
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function validateCredentials(email, password) {
  const errors = {};
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!cleanEmail) errors.email = 'Email is required.';
  else if (cleanEmail.length > 255) errors.email = 'Email is too long.';
  else if (!EMAIL_RE.test(cleanEmail)) errors.email = 'Enter a valid email address.';

  if (typeof password !== 'string' || password.length === 0) {
    errors.password = 'Password is required.';
  } else if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  } else if (password.length > 72) {
    // bcrypt only considers the first 72 bytes.
    errors.password = 'Password must be at most 72 characters.';
  }

  return { errors, email: cleanEmail };
}

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.body ?? {};
    const { errors, email: cleanEmail } = validateCredentials(email, password);

    const cleanName = typeof name === 'string' ? name.trim().slice(0, 80) : '';

    if (Object.keys(errors).length) {
      return res.status(400).json({ error: 'Please fix the highlighted fields.', fields: errors });
    }

    const db = getPool();
    const existing = await db.query('SELECT id FROM users WHERE email = ? LIMIT 1', [cleanEmail]);
    if (existing.length) {
      return res.status(409).json({
        error: 'An account with this email already exists.',
        fields: { email: 'This email is already registered.' },
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    let result;
    try {
      result = await db.query(
        'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
        [cleanName || null, cleanEmail, passwordHash]
      );
    } catch (error) {
      // Unique index wins the race between two simultaneous sign-ups.
      if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
          error: 'An account with this email already exists.',
          fields: { email: 'This email is already registered.' },
        });
      }
      throw error;
    }

    const user = {
      id: Number(result.insertId),
      name: cleanName || null,
      email: cleanEmail,
      createdAt: new Date().toISOString(),
    };

    return res.status(201).json({ token: signToken(user), user });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body ?? {};
    const { errors, email: cleanEmail } = validateCredentials(email, password);

    if (errors.email || errors.password) {
      return res.status(400).json({ error: 'Enter your email and password.' });
    }

    const rows = await getPool().query(
      'SELECT id, name, email, password_hash, created_at FROM users WHERE email = ? LIMIT 1',
      [cleanEmail]
    );

    const row = rows[0];
    // Google-only accounts have no password hash, so they cannot sign in here.
    const matches = row?.password_hash ? await bcrypt.compare(password, row.password_hash) : false;

    if (!row || !matches) {
      // Same message for unknown email and wrong password.
      return res.status(401).json({ error: 'Incorrect email or password.' });
    }

    return res.json({ token: signToken(row), user: publicUser(row) });
  })
);

// Public: tells the client whether to render the Google button (no secrets).
router.get('/config', (req, res) => {
  res.json({
    google: { enabled: isGoogleConfigured(), clientId: getGoogleClientId() },
  });
});

router.post(
  '/google',
  asyncHandler(async (req, res) => {
    const { credential } = req.body ?? {};

    if (typeof credential !== 'string' || !credential) {
      return res.status(400).json({ error: 'Missing Google credential.' });
    }

    const profile = await verifyGoogleCredential(credential);
    const row = await findOrCreateGoogleUser(profile);

    return res.json({ token: signToken(row), user: publicUser(row) });
  })
);

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// Tokens are stateless: the client discards its copy. Endpoint kept for symmetry.
router.post('/logout', (req, res) => {
  res.status(204).end();
});

export default router;
