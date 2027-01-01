import { NextResponse } from "next/server";
import { getCurrentUser } from "./session";
import type { User } from "./types";

export const HANDLE_RE = /^[a-z0-9_]{3,20}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AdminAuth =
  | { ok: true; admin: User }
  | { ok: false; response: NextResponse };

export async function authorizeAdmin(): Promise<AdminAuth> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Log in first." }, { status: 401 }),
    };
  }
  if (!user.isAdmin) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Admin access required." }, { status: 403 }),
    };
  }
  return { ok: true, admin: user };
}

export type UserFields = {
  name?: string;
  handle?: string;
  email?: string;
  bio?: string;
  password?: string;
  isAdmin?: boolean;
};

export function validateUserFields(
  input: Record<string, unknown>,
  mode: "create" | "update"
):
  | { ok: true; data: UserFields }
  | { ok: false; error: string } {
  const data: UserFields = {};
  const has = (key: string) => Object.prototype.hasOwnProperty.call(input, key);

  if (mode === "create" || has("name")) {
    const name = String(input.name ?? "").trim();
    if (name.length < 2 || name.length > 60) {
      return { ok: false, error: "Name must be 2–60 characters." };
    }
    data.name = name;
  }

  if (mode === "create" || has("handle")) {
    const handle = String(input.handle ?? "").trim().toLowerCase();
    if (!HANDLE_RE.test(handle)) {
      return {
        ok: false,
        error: "Handle must be 3–20 letters, numbers or underscores.",
      };
    }
    data.handle = handle;
  }

  if (mode === "create" || has("email")) {
    const email = String(input.email ?? "").trim().toLowerCase();
    if (email.length > 254 || !EMAIL_RE.test(email)) {
      return { ok: false, error: "That email doesn't look right." };
    }
    data.email = email;
  }

  if (has("bio")) {
    const bio = String(input.bio ?? "").trim();
    if (bio.length > 300) {
      return { ok: false, error: "Bio must be 300 characters or fewer." };
    }
    data.bio = bio;
  }

  const passwordProvided =
    mode === "create" || (has("password") && String(input.password ?? "") !== "");
  if (passwordProvided) {
    const password = String(input.password ?? "");
    if (password.length < 6 || password.length > 200) {
      return { ok: false, error: "Password must be at least 6 characters." };
    }
    data.password = password;
  }

  if (has("isAdmin")) {
    data.isAdmin = Boolean(input.isAdmin);
  }

  return { ok: true, data };
}

export function isUniqueViolation(err: unknown): boolean {
  return (err as { code?: string } | null)?.code === "23505";
}
