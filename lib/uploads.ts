import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { UPLOADS_DIR } from "./db";

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

const AUDIO_TYPES: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/webm": "webm",
};

export class UploadError extends Error {}

export async function saveUpload(file: File, kind: "image" | "audio"): Promise<string> {
  const map = kind === "image" ? IMAGE_TYPES : AUDIO_TYPES;
  const ext = map[file.type];
  if (!ext) {
    throw new UploadError(
      kind === "image"
        ? "That image type isn't supported. Use JPG, PNG, WEBP, GIF or AVIF."
        : "That audio type isn't supported. Use MP3, WAV, OGG or M4A."
    );
  }

  const limit = kind === "image" ? 10 * 1024 * 1024 : 20 * 1024 * 1024;
  if (file.size > limit) {
    throw new UploadError(
      kind === "image" ? "Images need to be under 10MB." : "Audio needs to be under 20MB."
    );
  }
  if (file.size === 0) throw new UploadError("That file is empty.");

  const name = `${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOADS_DIR, name), buffer);
  return `/api/media/${name}`;
}
