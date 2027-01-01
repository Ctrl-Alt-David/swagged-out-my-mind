import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { cookies } from "next/headers";
import { DATA_DIR, db } from "./db";
import type { User } from "./types";

const COOKIE_NAME = "som_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

let cachedSecret: string | null = null;

function getSecret(): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  if (process.env.VERCEL) {
    throw new Error(
      "AUTH_SECRET is not set. Add it to your Vercel project's environment variables."
    );
  }
  if (cachedSecret) return cachedSecret;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const file = path.join(DATA_DIR, ".secret");
  if (fs.existsSync(file)) {
    cachedSecret = fs.readFileSync(file, "utf8").trim();
    return cachedSecret;
  }
  const secret = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(file, secret, { mode: 0o600 });
  cachedSecret = secret;
  return secret;
}

export function createSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + MAX_AGE_SECONDS * 1000 })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): string | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof data.uid !== "string" || typeof data.exp !== "number") return null;
    if (Date.now() > data.exp) return null;
    return data.uid;
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  };
}

export const SESSION_COOKIE = COOKIE_NAME;

export async function getCurrentUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const userId = verifySessionToken(token);
  if (!userId) return null;
  const rows = await db.query<Record<string, unknown>>(
    "SELECT * FROM users WHERE id = $1",
    [userId]
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id as string,
    handle: row.handle as string,
    name: row.name as string,
    email: row.email as string,
    bio: (row.bio as string) ?? "",
    avatar: (row.avatar as string) ?? null,
    isAdmin: Boolean(row.is_admin),
    createdAt: row.created_at as string,
  };
}

export async function getAdminUser(): Promise<User | null> {
  const user = await getCurrentUser();
  return user?.isAdmin ? user : null;
}
