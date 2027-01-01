import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  authorizeAdmin,
  isUniqueViolation,
  validateUserFields,
} from "@/lib/admin";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { getAdminUsers } from "@/lib/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await authorizeAdmin();
  if (!auth.ok) return auth.response;
  const users = await getAdminUsers();
  return NextResponse.json({ users });
}

export async function POST(req: Request) {
  const auth = await authorizeAdmin();
  if (!auth.ok) return auth.response;

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = validateUserFields(body as Record<string, unknown>, "create");
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const { name, handle, email, password } = parsed.data as Required<
    Pick<typeof parsed.data, "name" | "handle" | "email" | "password">
  >;
  const isAdmin = parsed.data.isAdmin ?? false;

  const existing = await db.query(
    "SELECT id FROM users WHERE lower(email) = $1 OR lower(handle) = $2",
    [email, handle]
  );
  if (existing.length > 0) {
    return NextResponse.json(
      { error: "That email or handle is already taken." },
      { status: 409 }
    );
  }

  const id = crypto.randomUUID();
  try {
    await db.query(
      `INSERT INTO users (id, handle, name, email, password_hash, bio, avatar, is_admin, created_at)
       VALUES ($1, $2, $3, $4, $5, '', NULL, $6, $7)`,
      [id, handle, name, email, hashPassword(password), isAdmin, new Date().toISOString()]
    );
  } catch (err) {
    if (isUniqueViolation(err)) {
      return NextResponse.json(
        { error: "That email or handle is already taken." },
        { status: 409 }
      );
    }
    throw err;
  }

  return NextResponse.json({ ok: true, id, handle }, { status: 201 });
}
