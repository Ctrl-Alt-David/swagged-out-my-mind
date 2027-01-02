"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  AUDIO_ACCEPT,
  IMAGE_ACCEPT,
  UploadError,
  newUploadName,
  resolveMediaFile,
  type MediaKind,
} from "@/lib/media";
import { MarkdownEditor } from "./MarkdownEditor";
import { Prose } from "./Prose";

const CATS = ["STYLE", "ART", "SOUND", "CULTURE"] as const;
type Cat = (typeof CATS)[number];

const CAT_NOTES: Record<Cat, string> = {
  STYLE: "Fits, garments, styling, archive finds.",
  ART: "Illustration, posters, painting, graphic design.",
  SOUND: "Mixes, loops, playlists, scenes, reviews.",
  CULTURE: "Zines, shows, spaces, people, opinions.",
};

const REQUEST_TIMEOUT_MS = 120_000;
const UPLOAD_TIMEOUT_MS = 300_000;

function timeoutSignal(ms: number): AbortSignal | undefined {
  try {
    return AbortSignal.timeout(ms);
  } catch {
    return undefined;
  }
}

function newPublishKey(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

function friendlyError(err: unknown, stage: string | null): string {
  if (err instanceof Error) {
    if (err.name === "TimeoutError" || err.name === "AbortError") {
      return `${stage ?? "Publishing"} took too long. Your draft is saved on this device — try again, it is safe to retry and won't double-post.`;
    }
    if (err.message) return err.message;
  }
  return "Something went wrong. Your draft is saved on this device.";
}

/**
 * Uploads one file and returns its public URL. On Vercel files go straight
 * from the browser to Vercel Blob so we never hit the 4.5MB serverless body
 * limit; locally they go to our own /api/uploads route.
 */
async function uploadMedia(
  file: File,
  kind: MediaKind,
  blobEnabled: boolean,
  onProgress?: (percent: number) => void
): Promise<string> {
  const info = resolveMediaFile(file, kind);

  if (blobEnabled) {
    const { upload } = await import("@vercel/blob/client");
    const result = await upload(`uploads/${newUploadName(info.ext)}`, file, {
      access: "public",
      handleUploadUrl: "/api/upload",
      clientPayload: kind,
      contentType: info.mime,
      abortSignal: timeoutSignal(UPLOAD_TIMEOUT_MS),
      onUploadProgress: onProgress
        ? (event) => {
            const percent = Math.max(
              0,
              Math.min(100, Math.round(event.percentage))
            );
            onProgress(percent);
          }
        : undefined,
    });
    return result.url;
  }

  const fd = new FormData();
  fd.set("kind", kind);
  fd.set("file", file);
  const res = await fetch("/api/uploads", {
    method: "POST",
    body: fd,
    signal: timeoutSignal(UPLOAD_TIMEOUT_MS),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new UploadError("Log in to upload files.");
  if (!res.ok) throw new UploadError(data.error || "Could not upload that file.");
  if (typeof data.url !== "string") throw new UploadError("Could not upload that file.");
  return data.url;
}

type StoredDraft = {
  title?: string;
  excerpt?: string;
  body?: string;
  category?: string;
  tags?: string;
  publishKey?: string;
};

type PublishStage = { label: string; percent: number | null };

export function WriteForm({
  blobEnabled = false,
  draftKey = "guest",
}: {
  blobEnabled?: boolean;
  draftKey?: string;
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<Cat>("STYLE");
  const [tags, setTags] = useState("");
  const [cover, setCover] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [gallery, setGallery] = useState<File[]>([]);
  const [galleryPreviews, setGalleryPreviews] = useState<string[]>([]);
  const [audio, setAudio] = useState<File | null>(null);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [stage, setStage] = useState<PublishStage | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);
  // Once a post is published we must never let a queued autosave write the
  // draft back into localStorage before the route change finishes.
  const publishedRef = useRef(false);
  // Synchronous submit lock (React state updates are async, so a fast double
  // click could otherwise start two uploads/publishes).
  const pendingRef = useRef(false);
  // Stable id for this publish attempt. Sent to /api/posts so retrying after a
  // timeout returns the already-created post instead of creating a duplicate.
  const publishKeyRef = useRef("");

  const draftStorageKey = `som:draft:${draftKey}`;

  // Restore an unfinished draft after a reload, tab discard or overnight break.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(draftStorageKey);
      if (raw) {
        const draft = JSON.parse(raw) as StoredDraft;
        if (draft && typeof draft === "object") {
          if (typeof draft.title === "string") setTitle(draft.title);
          if (typeof draft.excerpt === "string") setExcerpt(draft.excerpt);
          if (typeof draft.body === "string") setBody(draft.body);
          if (typeof draft.tags === "string") setTags(draft.tags);
          if (typeof draft.publishKey === "string" && draft.publishKey.trim()) {
            publishKeyRef.current = draft.publishKey.trim();
          }
          if (
            typeof draft.category === "string" &&
            (CATS as readonly string[]).includes(draft.category)
          ) {
            setCategory(draft.category as Cat);
          }
          if (draft.title || draft.excerpt || draft.body || draft.tags) {
            setDraftRestored(true);
          }
        }
      }
    } catch {
      // Storage can be unavailable (private mode, quota) — not fatal.
    }
    setDraftReady(true);
  }, [draftStorageKey]);

  // Autosave text fields to this device while writing.
  useEffect(() => {
    if (!draftReady) return;
    const hasContent = Boolean(
      title.trim() || excerpt.trim() || body.trim() || tags.trim()
    );
    const timer = window.setTimeout(() => {
      if (publishedRef.current) return;
      try {
        if (!hasContent) {
          window.localStorage.removeItem(draftStorageKey);
          publishKeyRef.current = "";
          setDraftSaved(false);
        } else {
          window.localStorage.setItem(
            draftStorageKey,
            JSON.stringify({
              title,
              excerpt,
              body,
              category,
              tags,
              publishKey: publishKeyRef.current || undefined,
            })
          );
          setDraftSaved(true);
        }
      } catch {
        // ignore storage failures
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [draftReady, draftStorageKey, title, excerpt, body, category, tags]);

  useEffect(() => {
    return () => {
      if (coverPreview) URL.revokeObjectURL(coverPreview);
    };
  }, [coverPreview]);

  useEffect(() => {
    return () => {
      galleryPreviews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [galleryPreviews]);

  useEffect(() => {
    if (error) {
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [error]);

  function clearDraft() {
    try {
      window.localStorage.removeItem(draftStorageKey);
    } catch {
      // ignore
    }
    setDraftSaved(false);
  }

  function onCover(file: File | null) {
    setCover(file);
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setCoverPreview(file ? URL.createObjectURL(file) : null);
  }

  function onGallery(files: FileList | null) {
    if (!files) return;
    const incoming = Array.from(files).slice(0, Math.max(0, 6 - gallery.length));
    if (!incoming.length) return;
    setGallery((prev) => [...prev, ...incoming]);
    setGalleryPreviews((prev) => [...prev, ...incoming.map((f) => URL.createObjectURL(f))]);
  }

  function removeGallery(index: number) {
    URL.revokeObjectURL(galleryPreviews[index]);
    setGallery((prev) => prev.filter((_, i) => i !== index));
    setGalleryPreviews((prev) => prev.filter((_, i) => i !== index));
  }

  const words = body.trim() ? body.trim().split(/\s+/).length : 0;
  const mins = Math.max(1, Math.round(words / 220));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pendingRef.current) return;
    setError(null);

    if (title.trim().length < 3) {
      setError("Give it a title — at least 3 characters.");
      return;
    }
    if (body.trim().length < 20) {
      setError("The body needs a little more than that. At least 20 characters.");
      return;
    }

    pendingRef.current = true;
    setPending(true);

    let currentStage = "Publishing post";
    const setPublishStage = (label: string, percent: number | null = null) => {
      currentStage = label;
      setStage({ label, percent });
    };
    try {
      if (!publishKeyRef.current) publishKeyRef.current = newPublishKey();
      const publishKey = publishKeyRef.current;
      // Persist the key right away so a reload while this request is in
      // flight keeps the same idempotency key for the retry.
      try {
        window.localStorage.setItem(
          draftStorageKey,
          JSON.stringify({
            title,
            excerpt,
            body,
            category,
            tags,
            publishKey,
          })
        );
      } catch {
        // ignore storage failures
      }

      // Upload media first, then send a small JSON payload to create the post.
      // This is the same path on Vercel Blob and in local dev.
      let coverUrl: string | null = null;
      if (cover) {
        setPublishStage("Uploading cover image");
        coverUrl = await uploadMedia(cover, "image", blobEnabled, (percent) =>
          setPublishStage("Uploading cover image", percent)
        );
      }
      const galleryUrls: string[] = [];
      for (let i = 0; i < gallery.length; i += 1) {
        const label =
          gallery.length === 1
            ? "Uploading gallery image"
            : `Uploading image ${i + 1} of ${gallery.length}`;
        setPublishStage(label);
        galleryUrls.push(
          await uploadMedia(gallery[i], "image", blobEnabled, (percent) =>
            setPublishStage(label, percent)
          )
        );
      }
      let audioUrl: string | null = null;
      if (audio) {
        setPublishStage("Uploading audio");
        audioUrl = await uploadMedia(audio, "audio", blobEnabled, (percent) =>
          setPublishStage("Uploading audio", percent)
        );
      }

      setPublishStage("Publishing post");
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          excerpt: excerpt.trim(),
          body: body.trim(),
          category,
          tags,
          coverUrl,
          gallery: galleryUrls,
          audioUrl,
          publishKey,
        }),
        signal: timeoutSignal(REQUEST_TIMEOUT_MS),
      });

      if (res.status === 401) {
        pendingRef.current = false;
        setPending(false);
        setStage(null);
        router.push("/login?next=/write");
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not publish your post.");
      if (typeof data.slug !== "string") {
        throw new Error("Could not publish your post.");
      }

      publishedRef.current = true;
      publishKeyRef.current = "";
      clearDraft();
      setDraftRestored(false);
      router.push(`/post/${data.slug}`);
      router.refresh();
    } catch (err) {
      pendingRef.current = false;
      setPending(false);
      setStage(null);
      setError(friendlyError(err, currentStage));
    }
  }

  return (
    <form className="write-grid" onSubmit={submit}>
      <div className="write-main">
        {error ? (
          <div className="error-box" role="alert" ref={errorRef}>
            {error}
          </div>
        ) : null}

        {draftRestored ? (
          <div className="draft-restored">
            Draft restored from this device. Publishing clears it.
            <button
              type="button"
              onClick={() => {
                setDraftRestored(false);
                setTitle("");
                setExcerpt("");
                setBody("");
                setTags("");
                setCategory("STYLE");
                publishKeyRef.current = "";
                clearDraft();
              }}
            >
              Start fresh
            </button>
          </div>
        ) : null}

        <div className="write-field">
          <label className="write-label" htmlFor="post-title">
            Title <span>Make it hit</span>
          </label>
          <input
            id="post-title"
            className="write-title-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="THE FITS THAT RUN THE BLOCK"
            maxLength={120}
          />
        </div>

        <div className="write-field">
          <span className="write-label">
            Category <span>{CAT_NOTES[category]}</span>
          </span>
          <div className="cat-pick-row">
            {CATS.map((cat) => (
              <button
                key={cat}
                type="button"
                data-cat={cat}
                className={`cat-pick ${category === cat ? "active" : ""}`}
                onClick={() => setCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="write-field">
          <label className="write-label" htmlFor="post-excerpt">
            Subtitle / excerpt <span>One line that sells it</span>
          </label>
          <input
            id="post-excerpt"
            className="write-input"
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="Six people, six outfits, one postcode."
            maxLength={200}
          />
        </div>

        <div className="write-field">
          <div className="write-label">
            <label htmlFor="post-body">Body</label>
            <div className="md-tabs" role="tablist" aria-label="Editor mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "write"}
                className={`md-tab ${mode === "write" ? "active" : ""}`}
                onClick={() => setMode("write")}
              >
                Write
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "preview"}
                className={`md-tab ${mode === "preview" ? "active" : ""}`}
                onClick={() => setMode("preview")}
              >
                Preview
              </button>
            </div>
          </div>
          {mode === "preview" ? (
            <div className="md-preview">
              {body.trim() ? (
                <Prose body={body} />
              ) : (
                <p className="md-preview-empty">
                  Nothing to preview yet. Switch to Write and start typing.
                </p>
              )}
            </div>
          ) : (
            <MarkdownEditor
              id="post-body"
              value={body}
              onChange={setBody}
              onUploadImage={(file) => uploadMedia(file, "image", blobEnabled)}
              placeholder={
                "Start with the thing you can't stop thinking about.\n\n## Use headings\n\n> Quote someone.\n\n- Make a list\n- Keep it honest\n\n1. Or number it\n2. However you like"
              }
            />
          )}
          <div className="word-count">
            <span>
              {words} words · {mins} min read
            </span>
            <span>
              {mode === "write"
                ? "Select text to format · Enter carries lists on"
                : "How it will look when published"}
            </span>
          </div>
        </div>

        <div className="write-field">
          <label className="write-label" htmlFor="post-tags">
            Tags <span>Comma separated, up to 6</span>
          </label>
          <input
            id="post-tags"
            className="write-input"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="street style, london, fits"
          />
        </div>
      </div>

      <aside className="write-side">
        <div className="side-card">
          <div className="side-card-title">
            Cover image <span>{cover ? "1/1" : "optional"}</span>
          </div>
          {coverPreview ? (
            <div
              className="preview-item"
              style={{ aspectRatio: "4 / 3", marginBottom: 10 }}
            >
              <img src={coverPreview} alt="Cover preview" />
              <button
                type="button"
                className="preview-remove"
                onClick={() => onCover(null)}
                aria-label="Remove cover"
              >
                ×
              </button>
            </div>
          ) : null}
          <label className={`dropzone ${cover ? "has-file" : ""}`} htmlFor="cover-input">
            <span className="dropzone-icon">↑</span>
            <span className="dropzone-title">
              {cover ? cover.name.slice(0, 24) : "Drop or click"}
            </span>
            <span className="dropzone-sub">JPG / PNG / WEBP · 10MB</span>
          </label>
          <input
            id="cover-input"
            type="file"
            accept={IMAGE_ACCEPT}
            hidden
            onChange={(e) => onCover(e.target.files?.[0] ?? null)}
          />
        </div>

        <div className="side-card">
          <div className="side-card-title">
            Gallery <span>{gallery.length}/6</span>
          </div>
          <label className="dropzone" htmlFor="gallery-input">
            <span className="dropzone-icon">✳</span>
            <span className="dropzone-title">Add your work</span>
            <span className="dropzone-sub">Art, fits, flyers, photos</span>
          </label>
          <input
            id="gallery-input"
            type="file"
            accept={IMAGE_ACCEPT}
            multiple
            hidden
            onChange={(e) => {
              onGallery(e.target.files);
              e.currentTarget.value = "";
            }}
          />
          {galleryPreviews.length > 0 ? (
            <div className="preview-grid">
              {galleryPreviews.map((src, i) => (
                <div className="preview-item" key={src}>
                  <img src={src} alt={`Gallery preview ${i + 1}`} />
                  <button
                    type="button"
                    className="preview-remove"
                    onClick={() => removeGallery(i)}
                    aria-label="Remove image"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        <div className="side-card">
          <div className="side-card-title">
            Audio <span>optional</span>
          </div>
          <label
            className={`dropzone ${audio ? "has-file" : ""}`}
            htmlFor="audio-input"
            style={{ minHeight: 90 }}
          >
            <span className="dropzone-icon">♫</span>
            <span className="dropzone-title">
              {audio ? audio.name.slice(0, 24) : "Upload a track"}
            </span>
            <span className="dropzone-sub">MP3 / WAV / OGG · 20MB</span>
          </label>
          <input
            id="audio-input"
            type="file"
            accept={AUDIO_ACCEPT}
            hidden
            onChange={(e) => setAudio(e.target.files?.[0] ?? null)}
          />
          {audio ? (
            <button
              type="button"
              onClick={() => setAudio(null)}
              className="mono"
              style={{ marginTop: 8, textDecoration: "underline", fontSize: 9 }}
            >
              Remove audio
            </button>
          ) : null}
        </div>

        <div className="side-card">
          <div className="side-card-title">
            Publish <span>public</span>
          </div>
          {error ? (
            <div className="error-box" role="alert" style={{ marginBottom: 10 }}>
              {error}
            </div>
          ) : null}
          <button type="submit" className="btn btn-acid btn-wide" disabled={pending}>
            {pending
              ? stage
                ? `${stage.label}${stage.percent !== null ? ` ${stage.percent}%` : "…"}`
                : "Publishing…"
              : "Publish post ↗"}
          </button>
          <p className="write-note" style={{ marginTop: 10 }}>
            {pending && stage
              ? stage.percent !== null
                ? `${stage.label} — ${stage.percent}%. Keep this tab open.`
                : `${stage.label}… Keep this tab open.`
              : draftSaved
                ? "Draft saved on this device."
                : "Once it's live, it's on the board. You can always write another."}
          </p>
        </div>
      </aside>
    </form>
  );
}
