import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { addComment } from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Log in to comment." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const postId = String(body?.postId ?? "");
  const text = String(body?.body ?? "").trim();

  if (!postId || text.length < 1 || text.length > 800) {
    return NextResponse.json({ error: "Comment must be 1–800 characters." }, { status: 400 });
  }

  const post = await db.query("SELECT 1 FROM posts WHERE id = $1", [postId]);
  if (post.length === 0) {
    return NextResponse.json({ error: "Post not found." }, { status: 404 });
  }

  const comment = await addComment(postId, user.id, text);
  return NextResponse.json({ ok: true, comment });
}
