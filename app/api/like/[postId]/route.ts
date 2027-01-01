import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { toggleLike } from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ postId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Log in to like posts." }, { status: 401 });
  }
  const { postId } = await params;
  const post = await db.query("SELECT 1 FROM posts WHERE id = $1", [postId]);
  if (post.length === 0) {
    return NextResponse.json({ error: "Post not found." }, { status: 404 });
  }

  return NextResponse.json(await toggleLike(user.id, postId));
}
