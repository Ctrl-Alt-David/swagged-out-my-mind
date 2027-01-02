import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { PoolConfig } from "pg";
import { hashPassword } from "./password";

// Where local data lives (PGlite database for dev + uploaded media).
// In production the database is Postgres via DATABASE_URL.
export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), "data");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  handle TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  avatar TEXT,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  category TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  cover_url TEXT,
  gallery TEXT NOT NULL DEFAULT '[]',
  audio_url TEXT,
  base_likes INTEGER NOT NULL DEFAULT 0,
  base_saves INTEGER NOT NULL DEFAULT 0,
  publish_key TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS likes (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, post_id)
);

CREATE TABLE IF NOT EXISTS saves (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, post_id)
);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author_id);
CREATE INDEX IF NOT EXISTS idx_posts_category ON posts(category);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);
`;

export type DbRow = Record<string, any>;
export type Tx = {
  query<T = DbRow>(text: string, params?: unknown[]): Promise<T[]>;
};

type Driver = Tx & {
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
};

// Demo content shipped with the first release. It is removed from existing
// databases on startup; a fresh database starts empty.
const DEMO_POST_IDS = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8", "p9"];
const DEMO_USER_IDS = ["u-nova", "u-dex", "u-silk"];

async function removeDemoContent(tx: Tx): Promise<void> {
  const posts = DEMO_POST_IDS.map((id) => `'${id}'`).join(", ");
  await tx.query(`DELETE FROM posts WHERE id IN (${posts})`);

  // Keep demo accounts that authored real (non-demo) posts, e.g. local drafts.
  const users = DEMO_USER_IDS.map((id) => `'${id}'`).join(", ");
  await tx.query(
    `DELETE FROM users u
     WHERE u.id IN (${users})
       AND NOT EXISTS (SELECT 1 FROM posts p WHERE p.author_id = u.id)`
  );
}

function adminHandleCandidate(raw: string, email: string): string {
  const fromRaw = raw.trim().toLowerCase();
  const fromEmail = email.split("@")[0]?.toLowerCase() ?? "";
  const source = fromRaw || fromEmail || "admin";
  const cleaned = source.replace(/[^a-z0-9_]/g, "").slice(0, 20);
  return cleaned.length >= 3 ? cleaned : "admin";
}

async function ensureBootstrapAdmin(tx: Tx): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email && !password) return;
  if (!email || !password) {
    console.warn(
      "[admin] Set both ADMIN_EMAIL and ADMIN_PASSWORD to create the first admin account."
    );
    return;
  }
  if (password.length < 6) {
    console.warn(
      "[admin] ADMIN_PASSWORD must be at least 6 characters — skipping admin setup."
    );
    return;
  }

  const existing = await tx.query<{ id: string }>(
    "SELECT id FROM users WHERE lower(email) = $1",
    [email]
  );
  if (existing[0]) {
    // Promote an existing account (e.g. one created via signup) without
    // resetting its password.
    await tx.query("UPDATE users SET is_admin = TRUE WHERE id = $1", [existing[0].id]);
    return;
  }

  const name = (process.env.ADMIN_NAME?.trim() || "Admin").slice(0, 60);
  const baseHandle = adminHandleCandidate(process.env.ADMIN_HANDLE ?? "", email);
  let handle = baseHandle;
  for (let suffix = 1; suffix <= 50; suffix++) {
    const taken = await tx.query("SELECT 1 FROM users WHERE lower(handle) = $1", [handle]);
    if (taken.length === 0) break;
    const tail = String(suffix);
    handle = `${baseHandle.slice(0, Math.max(3, 20 - tail.length))}${tail}`;
  }

  await tx.query(
    `INSERT INTO users (id, handle, name, email, password_hash, bio, avatar, is_admin, created_at)
     VALUES ($1, $2, $3, $4, $5, '', NULL, TRUE, $6)`,
    [
      crypto.randomUUID(),
      handle,
      name,
      email,
      hashPassword(password),
      new Date().toISOString(),
    ]
  );
}

export class DatabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseConfigError";
  }
}

// Connection strings injected by the common Vercel Postgres integrations
// (Neon, Supabase, Prisma Postgres, Vercel Postgres), in priority order.
const DATABASE_URL_ENV_KEYS = [
  "DATABASE_URL",
  "POSTGRES_URL",
  "DATABASE_POSTGRES_URL",
  "POSTGRES_PRISMA_URL",
  "POSTGRES_URL_NON_POOLING",
  "PRISMA_DATABASE_URL",
  "NEON_DATABASE_URL",
] as const;

const PG_ENV_KEYS = ["PGHOST", "PGUSER", "PGPASSWORD", "PGDATABASE", "PGPORT"] as const;

/** Presence (never values) of the database env vars, for /api/health. */
export function databaseEnvInfo() {
  return {
    urls: Object.fromEntries(
      DATABASE_URL_ENV_KEYS.map((key) => [key, Boolean(process.env[key]?.trim())])
    ) as Record<(typeof DATABASE_URL_ENV_KEYS)[number], boolean>,
    pg: Object.fromEntries(
      PG_ENV_KEYS.map((key) => [key, Boolean(process.env[key]?.trim())])
    ) as Record<(typeof PG_ENV_KEYS)[number], boolean>,
  };
}

/**
 * In production (and whenever a Postgres env var is set) this talks to
 * Postgres. Locally without any Postgres config it runs an embedded Postgres
 * (PGlite) stored in DATA_DIR/pgdata, so the SQL is identical everywhere.
 */
function databaseUrl(): string | null {
  for (const key of DATABASE_URL_ENV_KEYS) {
    const value = process.env[key]?.trim();
    if (value) return value;
  }
  return null;
}

function hasPgHost(): boolean {
  return Boolean(process.env.PGHOST?.trim());
}

function isLocalHost(host: string): boolean {
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "[::1]"
  );
}

// Query-string keys that make pg / pg-connection-string override the `ssl`
// option we pass to the pool. Managed providers (Supabase, etc.) commonly
// append `?sslmode=require`; since pg 8.13 that turns on strict certificate
// verification, which rejects their own CA-signed pooler certificates. We
// remove those keys and apply our own TLS settings (encrypted, not verified).
const SSL_URL_PARAMS = [
  "sslmode",
  "ssl",
  "sslrootcert",
  "sslcert",
  "sslkey",
  "sslpassword",
  "uselibpqcompat",
];

function poolConfigForUrl(url: string): PoolConfig {
  try {
    const parsed = new URL(url);
    const mode = (parsed.searchParams.get("sslmode") ?? "").toLowerCase();
    const sslParam = (parsed.searchParams.get("ssl") ?? "").toLowerCase();

    let useSsl: boolean;
    if (
      mode === "disable" ||
      sslParam === "0" ||
      sslParam === "false"
    ) {
      useSsl = false;
    } else if (
      mode === "require" ||
      mode === "verify-ca" ||
      mode === "verify-full" ||
      mode === "prefer" ||
      mode === "no-verify" ||
      sslParam === "1" ||
      sslParam === "true"
    ) {
      useSsl = true;
    } else {
      useSsl = !isLocalHost(parsed.hostname);
    }

    for (const key of SSL_URL_PARAMS) parsed.searchParams.delete(key);

    return {
      connectionString: parsed.toString(),
      ssl: useSsl ? { rejectUnauthorized: false } : false,
    };
  } catch {
    // Not a standard URL (e.g. unix socket path); keep it as-is.
    return { connectionString: url, ssl: { rejectUnauthorized: false } };
  }
}

async function connect(): Promise<Driver> {
  const url = databaseUrl();
  const pgHost = process.env.PGHOST?.trim();

  if (!url && !pgHost && process.env.VERCEL) {
    throw new DatabaseConfigError(
      "No Postgres database is configured. Connect a Postgres store to this Vercel project (or set DATABASE_URL in its Environment Variables for Production) and redeploy."
    );
  }

  if (url || pgHost) {
    const { Pool } = await import("pg");
    const poolConfig: PoolConfig = url
      ? poolConfigForUrl(url)
      : {
          host: pgHost,
          port: process.env.PGPORT ? Number(process.env.PGPORT) : 5432,
          user: process.env.PGUSER,
          password: process.env.PGPASSWORD,
          database: process.env.PGDATABASE,
          ssl: pgHost && !isLocalHost(pgHost) ? { rejectUnauthorized: false } : false,
        };
    const pool = new Pool({
      ...poolConfig,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 15_000,
      // Never let a single stalled query hang a request indefinitely; the
      // client also has its own timeout, and a failed request is safe to retry.
      query_timeout: 20_000,
      statement_timeout: 20_000,
      keepAlive: true,
    });
    // Idle Postgres connections (e.g. Supabase pooler) can be dropped at any
    // time. Without a listener that becomes an unhandled 'error' event and can
    // take down the server instance after a quiet period.
    pool.on("error", (err) => {
      console.error("Postgres pool error (idle client):", err.message);
    });

    return {
      async query(text, params) {
        const result = await pool.query(text, params);
        return result.rows;
      },
      async exec(sql) {
        await pool.query(sql);
      },
      async transaction(fn) {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const value = await fn({
            async query(text, params) {
              const result = await client.query(text, params);
              return result.rows;
            },
          });
          await client.query("COMMIT");
          return value;
        } catch (err) {
          await client.query("ROLLBACK").catch(() => {});
          throw err;
        } finally {
          client.release();
        }
      },
    };
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const dir = path.join(DATA_DIR, "pgdata");
  fs.mkdirSync(dir, { recursive: true });
  const pglite = await PGlite.create(dir);

  return {
    async query<T = DbRow>(text: string, params?: unknown[]): Promise<T[]> {
      const result = await pglite.query(text, params ?? []);
      return result.rows as T[];
    },
    async exec(sql) {
      await pglite.exec(sql);
    },
    async transaction(fn) {
      return pglite.transaction(async (tx) =>
        fn({
          async query<T = DbRow>(text: string, params?: unknown[]): Promise<T[]> {
            const result = await tx.query(text, params ?? []);
            return result.rows as T[];
          },
        })
      );
    },
  };
}

async function init(): Promise<Driver> {
  const driver = await connect();
  await driver.exec(SCHEMA);
  // Additive migrations for databases created by earlier versions.
  await driver.exec(
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE"
  );
  await driver.exec(
    "ALTER TABLE posts ADD COLUMN IF NOT EXISTS publish_key TEXT"
  );
  await driver.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_posts_author_publish_key ON posts(author_id, publish_key) WHERE publish_key IS NOT NULL"
  );

  // Serialise startup housekeeping across concurrent serverless instances.
  // Bound the wait so a stuck peer can never hang every request forever.
  await driver.transaction(async (tx) => {
    await tx.query("SET LOCAL lock_timeout = '10s'");
    await tx.query("SET LOCAL statement_timeout = '20s'");
    await tx.query("SELECT pg_advisory_xact_lock(918273645)");
    await removeDemoContent(tx);
    await ensureBootstrapAdmin(tx);
  });

  return driver;
}

const globalForDb = globalThis as unknown as { __zineDb?: Promise<Driver> };

function getDriver(): Promise<Driver> {
  if (!globalForDb.__zineDb) {
    globalForDb.__zineDb = init().catch((err) => {
      globalForDb.__zineDb = undefined;
      throw err;
    });
  }
  return globalForDb.__zineDb;
}

export const db = {
  async query<T = DbRow>(text: string, params: unknown[] = []): Promise<T[]> {
    const driver = await getDriver();
    return (await driver.query(text, params)) as T[];
  },
  async transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    const driver = await getDriver();
    return driver.transaction(fn);
  },
};
