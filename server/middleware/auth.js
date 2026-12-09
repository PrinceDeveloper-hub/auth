import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { getPool } from '../db.js';

export function signToken(user) {
  return jwt.sign({ sub: String(user.id) }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

export function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
  };
}

/** Attaches req.user when a valid bearer token is present. */
export async function requireAuth(req, res, next) {
  try {
    const header = req.get('authorization') || '';
    const [scheme, token] = header.split(' ');

    if (scheme?.toLowerCase() !== 'bearer' || !token) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }

    const rows = await getPool().query(
      'SELECT id, name, email, created_at FROM users WHERE id = ? LIMIT 1',
      [payload.sub]
    );

    if (!rows.length) {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }

    req.user = publicUser(rows[0]);
    return next();
  } catch (error) {
    return next(error);
  }
}
