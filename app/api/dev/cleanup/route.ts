import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { db, UPLOADS_DIR } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Dev-only helper used by scripts/cleanup-test.mjs to remove artifacts from
// the end-to-end test run. Disabled in production builds.
export async function POST() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const posts = await db.query<{
    id: string;
    slug: string;
    cover_url: string | null;
    audio_url: string | null;
    gallery: string;
    body: string;
  }>(
    "SELECT id, slug, cover_url, audio_url, gallery, body FROM posts WHERE slug LIKE 'paste-up-study-test%' OR slug LIKE 'editor-render-test%'"
  );

  const removedUploads: string[] = [];
  const removeMedia = (url: string | null) => {
    if (!url || !url.startsWith("/api/media/")) return;
    const name = path.basename(url);
    if (!/^[A-Za-z0-9-]+\.[a-z0-9]+$/i.test(name)) return;
    const file = path.join(UPLOADS_DIR, name);
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
      removedUploads.push(name);
    }
  };

  for (const post of posts) {
    removeMedia(post.cover_url);
    removeMedia(post.audio_url);
    for (const url of JSON.parse(post.gallery || "[]")) removeMedia(url);
    for (const match of (post.body ?? "").matchAll(
      /!\[[^\]]*\]\((\/api\/media\/[^)\s]+)/g
    )) {
      removeMedia(match[1]);
    }
    await db.query("DELETE FROM posts WHERE id = $1", [post.id]);
  }

  const users = await db.query<{ id: string }>(
    `SELECT id FROM users
     WHERE handle IN ('smoketester', 'editortester')
        OR email IN ('smoke@test.dev', 'editor@test.dev')`
  );
  for (const user of users) {
    await db.query("DELETE FROM users WHERE id = $1", [user.id]);
  }

  const postCount = await db.query<{ n: number }>(
    "SELECT COUNT(*)::int AS n FROM posts"
  );
  const userCount = await db.query<{ n: number }>(
    "SELECT COUNT(*)::int AS n FROM users"
  );

  return NextResponse.json({
    removedPosts: posts.map((p) => p.slug),
    removedUsers: users.length,
    removedUploads,
    postsLeft: postCount[0]?.n ?? 0,
    usersLeft: userCount[0]?.n ?? 0,
  });
}
