import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/password";
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const identifier = String(body.identifier ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");

  if (!identifier || !password) {
    return NextResponse.json({ error: "Fill in both fields." }, { status: 400 });
  }

  const row = db
    .prepare(
      "SELECT id, handle, password_hash FROM users WHERE lower(email) = ? OR lower(handle) = ?"
    )
    .get(identifier, identifier) as
    | { id: string; handle: string; password_hash: string }
    | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    return NextResponse.json(
      { error: "Wrong email, handle or password." },
      { status: 401 }
    );
  }

  const res = NextResponse.json({ ok: true, handle: row.handle });
  res.cookies.set(SESSION_COOKIE, createSessionToken(row.id), sessionCookieOptions());
  return res;
}
