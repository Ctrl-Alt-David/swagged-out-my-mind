import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { saveUpload, UploadError } from "@/lib/uploads";
import { CATEGORIES } from "@/lib/types";

export const runtime = "nodejs";

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  return base || "post";
}

function uniqueSlug(title: string): string {
  const base = slugify(title);
  let candidate = base;
  let n = 2;
  while (db.prepare("SELECT 1 FROM posts WHERE slug = ?").get(candidate)) {
    candidate = `${base}-${n}`;
    n += 1;
  }
  return candidate;
}

function plainText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*[-*+]\s+\[[ xX]\]\s+/gm, "")
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, "")
    .replace(/^(?:-{3,}|\*{3,}|_{3,})$/gm, " ")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/(^|\s)_([^_\n]+)_/g, "$1$2")
    .replace(/[*~`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Log in to publish." }, { status: 401 });
  }

  try {
    const form = await req.formData();
    const title = String(form.get("title") ?? "").trim();
    const body = String(form.get("body") ?? "").trim();
    const excerptInput = String(form.get("excerpt") ?? "").trim();
    const category = String(form.get("category") ?? "").trim();
    const tagsInput = String(form.get("tags") ?? "");

    if (title.length < 3 || title.length > 120) {
      return NextResponse.json(
        { error: "Title must be 3–120 characters." },
        { status: 400 }
      );
    }
    if (body.length < 20) {
      return NextResponse.json(
        { error: "Body needs at least 20 characters." },
        { status: 400 }
      );
    }
    if (!CATEGORIES.includes(category as never)) {
      return NextResponse.json({ error: "Pick a valid category." }, { status: 400 });
    }

    const tags = Array.from(
      new Set(
        tagsInput
          .split(",")
          .map((t) => t.trim().toLowerCase().slice(0, 24))
          .filter(Boolean)
      )
    ).slice(0, 6);

    const coverEntry = form.get("cover");
    let coverUrl: string | null = null;
    if (coverEntry instanceof File && coverEntry.size > 0) {
      coverUrl = await saveUpload(coverEntry, "image");
    }

    const galleryEntries = form
      .getAll("gallery")
      .filter((f): f is File => f instanceof File && f.size > 0)
      .slice(0, 6);
    const gallery: string[] = [];
    for (const file of galleryEntries) {
      gallery.push(await saveUpload(file, "image"));
    }

    const audioEntry = form.get("audio");
    let audioUrl: string | null = null;
    if (audioEntry instanceof File && audioEntry.size > 0) {
      audioUrl = await saveUpload(audioEntry, "audio");
    }

    const excerpt =
      excerptInput.slice(0, 200) ||
      `${plainText(body).slice(0, 157).trimEnd()}…`;

    const id = crypto.randomUUID();
    const slug = uniqueSlug(title);
    const createdAt = new Date().toISOString();

    db.prepare(
      `INSERT INTO posts
       (id, author_id, title, slug, excerpt, body, category, tags, cover_url, gallery, audio_url, base_likes, base_saves, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`
    ).run(
      id,
      user.id,
      title,
      slug,
      excerpt,
      body,
      category,
      JSON.stringify(tags),
      coverUrl,
      JSON.stringify(gallery),
      audioUrl,
      createdAt
    );

    return NextResponse.json({ ok: true, slug });
  } catch (err) {
    if (err instanceof UploadError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error(err);
    return NextResponse.json(
      { error: "Could not publish your post. Try again." },
      { status: 500 }
    );
  }
}
