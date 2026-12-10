import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const name = String(body.name ?? "").trim();
  const handle = String(body.handle ?? "").trim().toLowerCase();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");

  if (name.length < 2 || name.length > 60) {
    return NextResponse.json({ error: "Name must be 2–60 characters." }, { status: 400 });
  }
  if (!/^[a-z0-9_]{3,20}$/.test(handle)) {
    return NextResponse.json(
      { error: "Handle must be 3–20 letters, numbers or underscores." },
      { status: 400 }
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  }
  if (password.length < 6 || password.length > 200) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters." },
      { status: 400 }
    );
  }

  const existing = db
    .prepare("SELECT id FROM users WHERE lower(email) = ? OR lower(handle) = ?")
    .get(email, handle);
  if (existing) {
    return NextResponse.json(
      { error: "That email or handle is already taken." },
      { status: 409 }
    );
  }

  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO users (id, handle, name, email, password_hash, bio, avatar, created_at)
     VALUES (?, ?, ?, ?, ?, '', NULL, ?)`
  ).run(id, handle, name, email, hashPassword(password), new Date().toISOString());

  const res = NextResponse.json({ ok: true, handle });
  res.cookies.set(SESSION_COOKIE, createSessionToken(id), sessionCookieOptions());
  return res;
}
