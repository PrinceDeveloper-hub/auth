import { getPool } from '../db.js';

const USER_COLUMNS = 'id, name, email, created_at';

/**
 * Finds the account for a verified Google profile, creating it on first sign-in.
 * An existing password account with the same (Google-verified) email is linked
 * instead of duplicated.
 */
export async function findOrCreateGoogleUser({ googleId, email, name }) {
  const db = getPool();

  const byGoogleId = await db.query(
    `SELECT ${USER_COLUMNS} FROM users WHERE google_id = ? LIMIT 1`,
    [googleId]
  );
  if (byGoogleId.length) return byGoogleId[0];

  const byEmail = await db.query(`SELECT ${USER_COLUMNS} FROM users WHERE email = ? LIMIT 1`, [
    email,
  ]);

  if (byEmail.length) {
    await db.query('UPDATE users SET google_id = ? WHERE id = ? AND google_id IS NULL', [
      googleId,
      byEmail[0].id,
    ]);
    const refreshed = await db.query(`SELECT ${USER_COLUMNS} FROM users WHERE id = ? LIMIT 1`, [
      byEmail[0].id,
    ]);
    return refreshed[0] ?? byEmail[0];
  }

  try {
    const result = await db.query(
      'INSERT INTO users (name, email, password_hash, google_id) VALUES (?, ?, NULL, ?)',
      [name || null, email, googleId]
    );
    return {
      id: Number(result.insertId),
      name: name || null,
      email,
      created_at: new Date(),
    };
  } catch (error) {
    // Concurrent first sign-in: the unique index rejects the second insert.
    if (error.code === 'ER_DUP_ENTRY') {
      const rows = await db.query(
        `SELECT ${USER_COLUMNS} FROM users WHERE google_id = ? OR email = ? LIMIT 1`,
        [googleId, email]
      );
      if (rows.length) return rows[0];
    }
    throw error;
  }
}
