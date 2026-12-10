"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function CommentForm({ postId }: { postId: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text || pending) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, body: text }),
      });
      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not post comment");
      }
      setBody("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="comment-form" onSubmit={submit}>
      {error ? <div className="error-box">{error}</div> : null}
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Say something real…"
        maxLength={800}
        aria-label="Your comment"
      />
      <div className="comment-form-bottom">
        <span className="mono" style={{ color: "var(--muted)", fontSize: 9 }}>
          {body.length}/800
        </span>
        <button type="submit" className="btn btn-acid btn-sm" disabled={pending || !body.trim()}>
          {pending ? "Posting…" : "Post comment"}
        </button>
      </div>
    </form>
  );
}
