import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";
import { AUDIO_EXTENSIONS, IMAGE_EXTENSIONS, mediaExtension } from "@/lib/media";
import { saveUpload, UploadError } from "@/lib/uploads";
import { CATEGORIES } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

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

async function uniqueSlug(title: string): Promise<string> {
  const base = slugify(title);
  let candidate = base;
  let n = 2;
  while ((await db.query("SELECT 1 FROM posts WHERE slug = $1", [candidate])).length > 0) {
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

/**
 * Media links sent from the browser must point at files we actually accept:
 * either a local upload served by /api/media, or a public Vercel Blob URL
 * with an extension matching the media kind.
 */
function validateMediaUrl(
  value: unknown,
  kind: "image" | "audio",
  label: string
): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new UploadError(`${label} is invalid.`);
  const url = value.trim();
  if (!url) return null;

  const allowed = kind === "image" ? IMAGE_EXTENSIONS : AUDIO_EXTENSIONS;
  const ext = mediaExtension(url);

  if (url.startsWith("/api/media/")) {
    // Local upload served by /api/media/[name].
  } else {
    try {
      const parsed = new URL(url);
      if (
        parsed.protocol !== "https:" ||
        !/^(?:[a-z0-9-]+\.)+blob\.vercel-storage\.com$/i.test(parsed.hostname)
      ) {
        throw new Error("bad host");
      }
    } catch {
      throw new UploadError(`${label} must be an uploaded file.`);
    }
  }

  if (!allowed.has(ext)) {
    throw new UploadError(
      kind === "image"
        ? `${label} must be a JPG, PNG, WEBP, GIF or AVIF file.`
        : `${label} must be an MP3, WAV, OGG, M4A or WEBM file.`
    );
  }
  return url;
}

const INLINE_IMAGE = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

function validateInlineImages(body: string): void {
  let count = 0;
  for (const match of body.matchAll(INLINE_IMAGE)) {
    count += 1;
    if (count > 30) {
      throw new UploadError("A post can include up to 30 inline images.");
    }
    validateMediaUrl(match[1], "image", "Inline image");
  }
}

type PostInput = {
  title: string;
  excerptInput: string;
  body: string;
  category: string;
  tagsInput: string;
  coverUrl: string | null;
  gallery: string[];
  audioUrl: string | null;
  publishKey: string | null;
};

function readPublishKey(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const key = value.trim();
  if (!key) return null;
  if (key.length > 100) throw new UploadError("Publish key is invalid.");
  return key;
}

async function slugForPublishKey(authorId: string, key: string): Promise<string | null> {
  const rows = await db.query<{ slug: string }>(
    "SELECT slug FROM posts WHERE author_id = $1 AND publish_key = $2",
    [authorId, key]
  );
  return rows[0]?.slug ?? null;
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    (err as { code?: string }).code === "23505"
  );
}

async function readFormInput(form: FormData): Promise<PostInput> {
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

  return {
    title: String(form.get("title") ?? "").trim(),
    excerptInput: String(form.get("excerpt") ?? "").trim(),
    body: String(form.get("body") ?? "").trim(),
    category: String(form.get("category") ?? "").trim(),
    tagsInput: String(form.get("tags") ?? ""),
    coverUrl,
    gallery,
    audioUrl,
    publishKey: readPublishKey(form.get("publishKey")),
  };
}

function readJsonInput(payload: Record<string, unknown>): PostInput {
  const tagsInput = Array.isArray(payload.tags)
    ? payload.tags.map(String).join(",")
    : String(payload.tags ?? "");
  const rawGallery = Array.isArray(payload.gallery) ? payload.gallery.slice(0, 6) : [];
  return {
    title: String(payload.title ?? "").trim(),
    excerptInput: String(payload.excerpt ?? "").trim(),
    body: String(payload.body ?? "").trim(),
    category: String(payload.category ?? "").trim(),
    tagsInput,
    coverUrl: validateMediaUrl(payload.coverUrl, "image", "Cover image"),
    gallery: rawGallery.map((url) => validateMediaUrl(url, "image", "Gallery image") as string | null).filter((u): u is string => Boolean(u)),
    audioUrl: validateMediaUrl(payload.audioUrl, "audio", "Audio"),
    publishKey: readPublishKey(payload.publishKey),
  };
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Log in to publish." }, { status: 401 });
  }

  try {
    const contentType = req.headers.get("content-type") ?? "";
    let input: PostInput;
    if (contentType.includes("application/json")) {
      const payload = await req.json().catch(() => null);
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        return NextResponse.json({ error: "Invalid request." }, { status: 400 });
      }
      input = readJsonInput(payload as Record<string, unknown>);
    } else {
      const form = await req.formData();
      input = await readFormInput(form);
    }

    const {
      title,
      excerptInput,
      body,
      category,
      tagsInput,
      coverUrl,
      gallery,
      audioUrl,
      publishKey,
    } = input;

    // Retrying a timed-out publish is safe: the same publish key returns the
    // post that was already created instead of making a duplicate.
    if (publishKey) {
      const existing = await slugForPublishKey(user.id, publishKey);
      if (existing) {
        return NextResponse.json({ ok: true, slug: existing, existing: true });
      }
    }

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
    validateInlineImages(body);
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

    const excerpt =
      excerptInput.slice(0, 200) ||
      `${plainText(body).slice(0, 157).trimEnd()}…`;

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    let slug = await uniqueSlug(title);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        await db.query(
          `INSERT INTO posts
           (id, author_id, title, slug, excerpt, body, category, tags, cover_url, gallery, audio_url, base_likes, base_saves, publish_key, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0, 0, $12, $13)`,
          [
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
            publishKey,
            createdAt,
          ]
        );
        return NextResponse.json({ ok: true, slug });
      } catch (err) {
        if (!isUniqueViolation(err)) throw err;
        if (publishKey) {
          const existing = await slugForPublishKey(user.id, publishKey);
          if (existing) {
            return NextResponse.json({ ok: true, slug: existing, existing: true });
          }
        }
        // A concurrent post took the slug; pick the next free one.
        slug = await uniqueSlug(title);
      }
    }
    throw new Error("Could not allocate a unique slug.");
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
