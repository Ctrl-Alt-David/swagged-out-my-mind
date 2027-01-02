import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import {
  AUDIO_EXTENSIONS,
  AUDIO_MIME_TYPES,
  IMAGE_EXTENSIONS,
  IMAGE_MIME_TYPES,
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  mediaExtension,
} from "@/lib/media";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as HandleUploadBody | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const user = await getCurrentUser();
        if (!user) throw new Error("Log in to upload files.");

        const kind = clientPayload === "audio" ? "audio" : "image";
        const ext = mediaExtension(pathname);
        const allowedExt = kind === "audio" ? AUDIO_EXTENSIONS : IMAGE_EXTENSIONS;
        if (!allowedExt.has(ext)) {
          throw new Error(
            kind === "audio"
              ? "That audio type isn't supported. Use MP3, WAV, OGG or M4A."
              : "That image type isn't supported. Use JPG, PNG, WEBP, GIF or AVIF."
          );
        }

        return {
          allowedContentTypes: kind === "audio" ? AUDIO_MIME_TYPES : IMAGE_MIME_TYPES,
          maximumSizeInBytes: kind === "audio" ? MAX_AUDIO_BYTES : MAX_IMAGE_BYTES,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(jsonResponse);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed." },
      { status: 400 }
    );
  }
}
