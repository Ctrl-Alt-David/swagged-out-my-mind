"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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

export function WriteForm({ blobEnabled = false }: { blobEnabled?: boolean }) {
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
    if (pending) return;
    setError(null);

    if (title.trim().length < 3) {
      setError("Give it a title — at least 3 characters.");
      return;
    }
    if (body.trim().length < 20) {
      setError("The body needs a little more than that. At least 20 characters.");
      return;
    }

    setPending(true);
    try {
      let res: Response;
      if (blobEnabled) {
        // On Vercel, files go straight from the browser to Vercel Blob so we
        // never hit the 4.5MB serverless request body limit.
        const { upload } = await import("@vercel/blob/client");
        const uploadFile = async (file: File, kind: "image" | "audio") => {
          const result = await upload(file.name, file, {
            access: "public",
            handleUploadUrl: "/api/upload",
            clientPayload: kind,
          });
          return result.url;
        };
        const coverUrl = cover ? await uploadFile(cover, "image") : null;
        const galleryUrls: string[] = [];
        for (const file of gallery) galleryUrls.push(await uploadFile(file, "image"));
        const audioUrl = audio ? await uploadFile(audio, "audio") : null;

        res = await fetch("/api/posts", {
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
          }),
        });
      } else {
        const fd = new FormData();
        fd.set("title", title.trim());
        fd.set("excerpt", excerpt.trim());
        fd.set("body", body.trim());
        fd.set("category", category);
        fd.set("tags", tags);
        if (cover) fd.set("cover", cover);
        gallery.forEach((file) => fd.append("gallery", file));
        if (audio) fd.set("audio", audio);
        res = await fetch("/api/posts", { method: "POST", body: fd });
      }

      if (res.status === 401) {
        router.push("/login?next=/write");
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not publish your post.");
      router.push(`/post/${data.slug}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setPending(false);
    }
  }

  return (
    <form className="write-grid" onSubmit={submit}>
      <div className="write-main">
        {error ? <div className="error-box">{error}</div> : null}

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
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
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
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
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
            accept="audio/mpeg,audio/wav,audio/ogg,audio/mp4,audio/webm"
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
          <button type="submit" className="btn btn-acid btn-wide" disabled={pending}>
            {pending ? "Publishing…" : "Publish post ↗"}
          </button>
          <p className="write-note" style={{ marginTop: 10 }}>
            Once it&apos;s live, it&apos;s on the board. You can always write another.
          </p>
        </div>
      </aside>
    </form>
  );
}
