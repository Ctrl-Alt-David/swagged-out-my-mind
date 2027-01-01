import { NextResponse } from "next/server";
import { databaseEnvInfo, db, DatabaseConfigError } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sanitize(message: string): string {
  return message
    .replace(/postgres(ql)?:\/\/\S+/gi, "[redacted connection string]")
    .slice(0, 400);
}

export async function GET() {
  const info = databaseEnvInfo();
  const authSecret = Boolean(process.env.AUTH_SECRET?.trim());
  const blob = Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
  const hasDatabase = Object.values(info.urls).some(Boolean) || info.pg.PGHOST;

  const hints: string[] = [];
  if (!hasDatabase && process.env.VERCEL) {
    hints.push(
      "No Postgres environment variable found. In Vercel, connect a Postgres database (Neon/Supabase/Vercel Marketplace) to this project for the Production environment, then redeploy."
    );
  }
  if (!authSecret) {
    hints.push(
      "AUTH_SECRET is not set. Add a long random value to the project's Production environment variables and redeploy."
    );
  }
  if (!blob) {
    hints.push(
      "BLOB_READ_WRITE_TOKEN is not set. Connect a Vercel Blob store to enable file uploads."
    );
  }

  const env = {
    database: info,
    authSecret,
    blob,
    vercel: Boolean(process.env.VERCEL),
    nodeEnv: process.env.NODE_ENV ?? null,
  };

  try {
    const rows = await db.query<{ ok: number }>("SELECT 1 AS ok");
    return NextResponse.json({
      ok: true,
      database: { connected: true, result: rows[0]?.ok ?? 1 },
      env,
      hints,
    });
  } catch (err) {
    const e = err as { name?: string; message?: string; code?: string };
    return NextResponse.json(
      {
        ok: false,
        database: {
          connected: false,
          configError: err instanceof DatabaseConfigError,
          errorType: e.name ?? "Error",
          code: e.code ?? null,
          message: sanitize(e.message ?? String(err)),
        },
        env,
        hints,
      },
      { status: 503 }
    );
  }
}
