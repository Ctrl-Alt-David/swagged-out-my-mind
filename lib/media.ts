// Shared media rules used by the browser and the server. Keep this file free
// of Node-only imports so client components can use it too.

export type MediaKind = "image" | "audio";

export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/pjpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

export const AUDIO_TYPES: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/m4a": "m4a",
  "audio/x-m4a": "m4a",
  "audio/webm": "webm",
};

// Value = canonical MIME type to send to storage for that extension.
export const IMAGE_EXT_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
};

export const AUDIO_EXT_MIME: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  webm: "audio/webm",
};

export const IMAGE_MIME_TYPES = Object.keys(IMAGE_TYPES);
export const AUDIO_MIME_TYPES = Object.keys(AUDIO_TYPES);
export const IMAGE_EXTENSIONS = new Set(Object.keys(IMAGE_EXT_MIME));
export const AUDIO_EXTENSIONS = new Set(Object.keys(AUDIO_EXT_MIME));
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_AUDIO_BYTES = 20 * 1024 * 1024;

export const IMAGE_ACCEPT = IMAGE_MIME_TYPES.join(",");
export const AUDIO_ACCEPT = AUDIO_MIME_TYPES.join(",");

export class UploadError extends Error {}

export function fileNameExtension(name: string): string {
  const clean = name.split(/[?#]/)[0] ?? "";
  const last = clean.split(/[\\/]/).pop() ?? "";
  const dot = last.lastIndexOf(".");
  return dot <= 0 ? "" : last.slice(dot + 1).toLowerCase();
}

export function mediaExtension(url: string): string {
  try {
    if (url.startsWith("/")) return fileNameExtension(url);
    return fileNameExtension(new URL(url).pathname);
  } catch {
    return fileNameExtension(url);
  }
}

/**
 * Works out the canonical extension + MIME type for a chosen file. Falls back
 * to the filename extension when the browser gives us an empty or unusual
 * MIME type (common for files renamed to .jpg/.jpeg or dragged in from phones).
 */
export function resolveMediaFile(
  file: { name?: string; type?: string; size?: number },
  kind: MediaKind
): { ext: string; mime: string } {
  const label = kind === "image" ? "image" : "audio";
  const limit = kind === "image" ? MAX_IMAGE_BYTES : MAX_AUDIO_BYTES;

  if (file.size === 0) throw new UploadError("That file is empty.");
  if (typeof file.size === "number" && file.size > limit) {
    throw new UploadError(
      kind === "image" ? "Images need to be under 10MB." : "Audio needs to be under 20MB."
    );
  }

  const mime = (file.type ?? "").toLowerCase();
  const typeMap = kind === "image" ? IMAGE_TYPES : AUDIO_TYPES;
  const extMap = kind === "image" ? IMAGE_EXT_MIME : AUDIO_EXT_MIME;

  const fromMime = typeMap[mime];
  if (fromMime) {
    const ext = fromMime;
    return { ext, mime: extMap[ext] ?? mime };
  }

  const ext = fileNameExtension(file.name ?? "");
  if (ext && extMap[ext]) {
    return { ext, mime: extMap[ext] };
  }

  throw new UploadError(
    kind === "image"
      ? `That ${label} type isn't supported. Use JPG, PNG, WEBP, GIF or AVIF.`
      : `That ${label} type isn't supported. Use MP3, WAV, OGG, M4A or WEBM.`
  );
}

export function newUploadName(ext: string): string {
  let id: string;
  try {
    id = crypto.randomUUID();
  } catch {
    id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
  return `${id}.${ext}`;
}
