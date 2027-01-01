import { NextResponse } from "next/server";
import {
  authorizeAdmin,
  isUniqueViolation,
  validateUserFields,
} from "@/lib/admin";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

type TargetRow = { id: string; is_admin: boolean };

async function otherAdminCount(excludeId: string): Promise<number> {
  const rows = await db.query<{ n: number | string }>(
    "SELECT COUNT(*)::int AS n FROM users WHERE is_admin = TRUE AND id <> $1",
    [excludeId]
  );
  return Number(rows[0]?.n ?? 0);
}

export async function PATCH(req: Request, { params }: Props) {
  const auth = await authorizeAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = validateUserFields(body as Record<string, unknown>, "update");
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }
  const data = parsed.data;

  const targetRows = await db.query<TargetRow>(
    "SELECT id, is_admin FROM users WHERE id = $1",
    [id]
  );
  const target = targetRows[0];
  if (!target) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  if (data.isAdmin === false && target.is_admin) {
    if (target.id === auth.admin.id) {
      return NextResponse.json(
        { error: "You can't remove your own admin access." },
        { status: 400 }
      );
    }
    if ((await otherAdminCount(target.id)) === 0) {
      return NextResponse.json(
        { error: "At least one admin account must remain." },
        { status: 400 }
      );
    }
  }

  const sets: string[] = [];
  const values: unknown[] = [];
  const add = (column: string, value: unknown) => {
    values.push(value);
    sets.push(`${column} = $${values.length}`);
  };

  if (data.name !== undefined) add("name", data.name);
  if (data.handle !== undefined) add("handle", data.handle);
  if (data.email !== undefined) add("email", data.email);
  if (data.bio !== undefined) add("bio", data.bio);
  if (data.password !== undefined) add("password_hash", hashPassword(data.password));
  if (data.isAdmin !== undefined) add("is_admin", data.isAdmin);

  if (sets.length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  values.push(id);
  try {
    await db.query(
      `UPDATE users SET ${sets.join(", ")} WHERE id = $${values.length}`,
      values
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

  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Props) {
  const auth = await authorizeAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  const targetRows = await db.query<TargetRow>(
    "SELECT id, is_admin FROM users WHERE id = $1",
    [id]
  );
  const target = targetRows[0];
  if (!target) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  if (target.id === auth.admin.id) {
    return NextResponse.json(
      { error: "You can't delete your own account here." },
      { status: 400 }
    );
  }
  if (target.is_admin && (await otherAdminCount(target.id)) === 0) {
    return NextResponse.json(
      { error: "At least one admin account must remain." },
      { status: 400 }
    );
  }

  // Posts, likes, saves and comments owned by the user cascade.
  await db.query("DELETE FROM users WHERE id = $1", [id]);
  return NextResponse.json({ ok: true });
}
