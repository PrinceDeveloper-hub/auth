import mariadb from 'mariadb';
import { config } from './config.js';

const { database } = config.db;

if (!/^[A-Za-z0-9_]+$/.test(database)) {
  throw new Error(`DB_NAME "${database}" may only contain letters, digits and underscores.`);
}

const baseOptions = {
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  connectTimeout: 10000,
  acquireTimeout: 20000,
  idleTimeout: 60,
};

let pool = null;

/** Shared connection pool (created lazily so tests can import without a DB). */
export function getPool() {
  if (!pool) {
    pool = mariadb.createPool({
      ...baseOptions,
      database,
      connectionLimit: Number(process.env.DB_POOL_SIZE) || 5,
    });
  }
  return pool;
}

/**
 * Creates the database (if the user may do so) and the users table.
 * Safe to run on every boot, which keeps first deploys to a fresh MariaDB painless.
 */
export async function initDb() {
  let bootstrap;
  try {
    bootstrap = await mariadb.createConnection(baseOptions);
    await bootstrap.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } catch (error) {
    // A managed DB user usually cannot create databases; the DB must exist already.
    if (error.code !== 'ER_DBACCESS_DENIED_ERROR' && error.code !== 'ER_ACCESS_DENIED_ERROR') {
      throw error;
    }
    console.warn(`[db] Could not create database "${database}", using the existing one.`);
  } finally {
    if (bootstrap) await bootstrap.end().catch(() => {});
  }

  const db = getPool();
  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      name VARCHAR(80) NULL,
      email VARCHAR(255) NOT NULL,
      password_hash VARCHAR(255) NULL,
      google_id VARCHAR(255) NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uniq_users_email (email),
      UNIQUE KEY uniq_users_google_id (google_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await migrateUsers(db);

  console.log(`[db] Connected to mariadb://${config.db.host}:${config.db.port}/${database}`);
}

/**
 * Keeps tables created by older versions compatible with Google sign-in:
 * a nullable password (Google-only accounts) and the google_id column.
 */
async function migrateUsers(db) {
  const columns = await db.query('SHOW COLUMNS FROM users');
  const byName = new Map(columns.map((column) => [column.Field, column]));

  if (!byName.has('google_id')) {
    await db.query(
      'ALTER TABLE users ADD COLUMN google_id VARCHAR(255) NULL AFTER password_hash, ADD UNIQUE KEY uniq_users_google_id (google_id)'
    );
    console.log('[db] Added users.google_id');
  }

  if (byName.get('password_hash')?.Null === 'NO') {
    await db.query('ALTER TABLE users MODIFY password_hash VARCHAR(255) NULL');
    console.log('[db] Made users.password_hash nullable (Google-only accounts)');
  }
}

export async function pingDb() {
  const db = getPool();
  await db.query('SELECT 1');
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
