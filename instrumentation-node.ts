// Local dev warm-up for the embedded Postgres (PGlite).
// Initialising the WASM engine during the first dev-mode page render can
// collide with Next's response streaming, so we start it when the server
// boots instead. Production (and configured Postgres) is left untouched.
export async function registerLocalDev() {
  if (process.env.NODE_ENV === "production") return;
  if (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL_NON_POOLING ||
    process.env.PGHOST
  ) {
    return;
  }

  try {
    const { db } = await import("./lib/db");
    await db.query("SELECT 1");
  } catch (err) {
    console.error("Failed to warm up the local database:", err);
  }
}
