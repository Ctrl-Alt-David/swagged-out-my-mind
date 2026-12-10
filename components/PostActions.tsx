"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconBookmark, IconHeart, IconShare } from "./Icons";

type Props = {
  postId: string;
  title: string;
  initialLiked: boolean;
  initialSaved: boolean;
  likeCount: number;
  saveCount: number;
};

export function PostActions({
  postId,
  title,
  initialLiked,
  initialSaved,
  likeCount,
  saveCount,
}: Props) {
  const router = useRouter();
  const [liked, setLiked] = useState(initialLiked);
  const [saved, setSaved] = useState(initialSaved);
  const [likes, setLikes] = useState(likeCount);
  const [saves, setSaves] = useState(saveCount);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState<"like" | "save" | null>(null);

  async function interact(kind: "like" | "save") {
    if (pending) return;
    setPending(kind);
    try {
      const res = await fetch(`/api/${kind}/${postId}`, { method: "POST" });
      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/post/${window.location.pathname.split("/").pop()}`)}`);
        return;
      }
      if (!res.ok) throw new Error("failed");
      const data = (await res.json()) as { active: boolean; count: number };
      if (kind === "like") {
        setLiked(data.active);
        setLikes(data.count);
      } else {
        setSaved(data.active);
        setSaves(data.count);
      }
    } catch {
      // no-op
    } finally {
      setPending(null);
    }
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // user cancelled
    }
  }

  return (
    <div className="post-actions">
      <button
        type="button"
        className={`action-btn like ${liked ? "active" : ""}`}
        onClick={() => interact("like")}
        aria-pressed={liked}
      >
        <IconHeart filled={liked} />
        <span className="action-count">{likes}</span>
        {liked ? "Liked" : "Like"}
      </button>
      <button
        type="button"
        className={`action-btn save ${saved ? "active" : ""}`}
        onClick={() => interact("save")}
        aria-pressed={saved}
      >
        <IconBookmark filled={saved} />
        <span className="action-count">{saves}</span>
        {saved ? "Saved" : "Save"}
      </button>
      <button type="button" className="action-btn" onClick={share}>
        <IconShare />
        {copied ? "Link copied" : "Share"}
      </button>
    </div>
  );
}
