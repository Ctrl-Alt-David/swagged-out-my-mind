import fs from "node:fs";
import path from "node:path";
import { UPLOADS_DIR } from "./db";
import {
  AUDIO_EXTENSIONS,
  AUDIO_EXT_MIME,
  AUDIO_MIME_TYPES,
  AUDIO_TYPES,
  IMAGE_EXTENSIONS,
  IMAGE_EXT_MIME,
  IMAGE_MIME_TYPES,
  IMAGE_TYPES,
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  UploadError,
  newUploadName,
  resolveMediaFile,
  type MediaKind,
} from "./media";

export {
  AUDIO_EXTENSIONS,
  AUDIO_MIME_TYPES,
  IMAGE_EXTENSIONS,
  IMAGE_MIME_TYPES,
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  UploadError,
  type MediaKind,
};
export { IMAGE_TYPES, AUDIO_TYPES, IMAGE_EXT_MIME, AUDIO_EXT_MIME };

export async function saveUpload(file: File, kind: MediaKind): Promise<string> {
  const { ext } = resolveMediaFile(file, kind);
  const name = newUploadName(ext);
  const buffer = Buffer.from(await file.arrayBuffer());
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOADS_DIR, name), buffer);
  return `/api/media/${name}`;
}
