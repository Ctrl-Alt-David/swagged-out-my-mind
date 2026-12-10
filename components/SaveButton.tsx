"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { IconBookmark } from "./Icons";

export function SaveButton({
  postId,
  initialSaved = false,
  initialCount = 0,
  showCount = false,
  className = "",
}: {
  postId: string;
  initialSaved?: boolean;
  initialCount?: number;
  showCount?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved);
  const [count, setCount] = useState(initialCount);
  const [pending, setPending] = useState(false);

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (pending) return;
    setPending(true);
    try {
      const res = await fetch(`/api/save/${postId}`, { method: "POST" });
      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      if (!res.ok) throw new Error("Save failed");
      const data = (await res.json()) as { active: boolean; count: number };
      setSaved(data.active);
      setCount(data.count);
    } catch {
      // keep previous state
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      className={`pin-save ${saved ? "active" : ""} ${className}`.trim()}
      onClick={toggle}
      aria-pressed={saved}
      aria-label={saved ? "Remove from board" : "Save to board"}
    >
      <IconBookmark filled={saved} />
      {saved ? "Saved" : "Save"}
      {showCount ? <span>{count}</span> : null}
    </button>
  );
}
