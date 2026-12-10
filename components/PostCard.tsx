import Link from "next/link";
import type { Post } from "@/lib/types";
import { formatDate } from "@/lib/types";
import { Avatar } from "./Avatar";
import { IconBookmark, IconHeart } from "./Icons";

export function PostCard({
  post,
  variant = "standard",
}: {
  post: Post;
  variant?: "standard" | "featured";
}) {
  return (
    <Link
      href={`/post/${post.slug}`}
      className={`post-card ${variant === "featured" ? "featured" : ""}`}
    >
      <div className="post-media">
        {post.coverUrl ? (
          <img src={post.coverUrl} alt={post.title} loading="lazy" />
        ) : (
          <div style={{ aspectRatio: "16 / 10", background: "var(--paper-2)" }} />
        )}
        <span className={`post-cat cat-${post.category.toLowerCase()}`}>{post.category}</span>
      </div>
      <div className="post-body">
        <h3 className="post-title">{post.title}</h3>
        {variant === "featured" && <p className="post-excerpt">{post.excerpt}</p>}
        <div className="post-byline">
          <span className="author-mini">
            <Avatar name={post.author.name} src={post.author.avatar} size={28} />
            <span className="author-mini-name">{post.author.name}</span>
          </span>
          <span className="post-stats">
            <span className="stat">
              <IconHeart filled={post.liked} /> {post.likeCount}
            </span>
            <span className="stat">
              <IconBookmark filled={post.saved} /> {post.saveCount}
            </span>
          </span>
        </div>
      </div>
    </Link>
  );
}

export function PostRow({ post }: { post: Post }) {
  return (
    <Link href={`/post/${post.slug}`} className="post-row">
      <div className="post-row-media">
        {post.coverUrl ? <img src={post.coverUrl} alt={post.title} loading="lazy" /> : null}
      </div>
      <div>
        <span className="tag">{post.category}</span>
        <h3 className="post-row-title">{post.title}</h3>
        <div className="post-row-meta">
          <span>{post.author.name}</span>
          <span className="dot" />
          <span>{formatDate(post.createdAt)}</span>
          <span className="dot" />
          <span>{post.likeCount} likes</span>
        </div>
      </div>
    </Link>
  );
}
