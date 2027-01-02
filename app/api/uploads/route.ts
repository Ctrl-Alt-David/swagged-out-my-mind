import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { saveUpload, UploadError } from "@/lib/uploads";

export const runtime = "nodejs";
export const maxDuration = 60;

// Direct multipart upload used when Vercel Blob isn't configured (local dev).
// On Vercel the browser uploads straight to Blob via /api/upload instead.
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Log in to upload files." }, { status: 401 });
  }

  const form = await request.formData().catch(() => null);
  const entry = form?.get("file");
  const kind = form?.get("kind") === "audio" ? "audio" : "image";
  if (!(entry instanceof File) || entry.size === 0) {
    return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
  }

  try {
    const url = await saveUpload(entry, kind);
    return NextResponse.json({ ok: true, url });
  } catch (err) {
    if (err instanceof UploadError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error(err);
    return NextResponse.json({ error: "Could not save that file." }, { status: 500 });
  }
}
