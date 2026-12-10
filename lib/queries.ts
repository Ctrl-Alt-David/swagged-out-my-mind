import crypto from "node:crypto";
import { db } from "./db";
import type { Author, Category, Comment, Pin, Post, User } from "./types";

type Row = Record<string, any>;

const POST_SELECT = `
SELECT p.*,
  u.handle AS author_handle,
  u.name AS author_name,
  u.avatar AS author_avatar,
  p.base_likes + (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) AS like_count,
  p.base_saves + (SELECT COUNT(*) FROM saves s WHERE s.post_id = p.id) AS save_count,
  (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
FROM posts p
JOIN users u ON u.id = p.author_id
`;

function mapPost(row: Row): Post {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt,
    body: row.body,
    category: row.category as Category,
    tags: JSON.parse(row.tags || "[]"),
    coverUrl: row.cover_url ?? null,
    gallery: JSON.parse(row.gallery || "[]"),
    audioUrl: row.audio_url ?? null,
    createdAt: row.created_at,
    author: {
      id: row.author_id,
      handle: row.author_handle,
      name: row.author_name,
      avatar: row.author_avatar ?? null,
    },
    likeCount: Number(row.like_count ?? 0),
    saveCount: Number(row.save_count ?? 0),
    commentCount: Number(row.comment_count ?? 0),
    liked: Boolean(row.liked),
    saved: Boolean(row.saved),
  };
}

export function getPosts(options: {
  limit?: number;
  category?: string | null;
  authorId?: string | null;
  query?: string | null;
  offset?: number;
} = {}): Post[] {
  const { limit = 24, category, authorId, query, offset = 0 } = options;
  const where: string[] = [];
  const params: unknown[] = [];

  if (category) {
    where.push("p.category = ?");
    params.push(category);
  }
  if (authorId) {
    where.push("p.author_id = ?");
    params.push(authorId);
  }
  if (query) {
    where.push("(p.title LIKE ? OR p.excerpt LIKE ? OR p.tags LIKE ? OR u.name LIKE ?)");
    const like = `%${query}%`;
    params.push(like, like, like, like);
  }

  const sql = `${POST_SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""}
    ORDER BY datetime(p.created_at) DESC
    LIMIT ? OFFSET ?`;

  const rows = db.prepare(sql).all(...params, limit, offset) as Row[];
  return rows.map(mapPost);
}

export function getPostBySlug(slug: string, viewerId?: string | null): Post | null {
  const row = db
    .prepare(
      `${POST_SELECT.replace(
        "SELECT p.*,",
        `SELECT p.*,
         EXISTS(SELECT 1 FROM likes l2 WHERE l2.post_id = p.id AND l2.user_id = ?) AS liked,
         EXISTS(SELECT 1 FROM saves s2 WHERE s2.post_id = p.id AND s2.user_id = ?) AS saved,`
      )} WHERE p.slug = ?`
    )
    .get(viewerId ?? "", viewerId ?? "", slug) as Row | undefined;
  if (!row) return null;
  return mapPost(row);
}

export function getBoard(options: {
  category?: string | null;
  query?: string | null;
  limit?: number;
} = {}): Pin[] {
  const posts = getPosts({ category: options.category, query: options.query, limit: options.limit ?? 60 });
  const pins: Pin[] = [];
  posts.forEach((post) => {
    const images = [post.coverUrl, ...post.gallery].filter(Boolean) as string[];
    images.forEach((image, index) => {
      pins.push({
        postId: post.id,
        slug: post.slug,
        title: post.title,
        category: post.category,
        image,
        author: post.author.name,
        saveCount: post.saveCount + index,
        key: `${post.id}-${index}`,
      } as Pin & { key: string });
    });
  });
  return pins;
}

export function getComments(postId: string): Comment[] {
  const rows = db
    .prepare(
      `SELECT c.id, c.body, c.created_at, u.id AS author_id, u.handle, u.name, u.avatar
       FROM comments c JOIN users u ON u.id = c.user_id
       WHERE c.post_id = ? ORDER BY datetime(c.created_at) ASC`
    )
    .all(postId) as Row[];

  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    createdAt: row.created_at,
    author: {
      id: row.author_id,
      handle: row.handle,
      name: row.name,
      avatar: row.avatar ?? null,
    },
  }));
}

export function getAuthorByHandle(handle: string): (User & {
  postCount: number;
  totalLikes: number;
  totalSaves: number;
}) | null {
  const row = db
    .prepare(
      `SELECT u.*,
        (SELECT COUNT(*) FROM posts p WHERE p.author_id = u.id) AS post_count,
        (SELECT COALESCE(SUM(base_likes), 0) FROM posts p WHERE p.author_id = u.id) AS total_likes,
        (SELECT COALESCE(SUM(base_saves), 0) FROM posts p WHERE p.author_id = u.id) AS total_saves
       FROM users u WHERE lower(u.handle) = lower(?)`
    )
    .get(handle) as Row | undefined;
  if (!row) return null;
  return {
    id: row.id,
    handle: row.handle,
    name: row.name,
    email: row.email,
    bio: row.bio ?? "",
    avatar: row.avatar ?? null,
    createdAt: row.created_at,
    postCount: Number(row.post_count ?? 0),
    totalLikes: Number(row.total_likes ?? 0),
    totalSaves: Number(row.total_saves ?? 0),
  };
}

export function toggleLike(userId: string, postId: string): { active: boolean; count: number } {
  const exists = db
    .prepare("SELECT 1 FROM likes WHERE user_id = ? AND post_id = ?")
    .get(userId, postId);
  if (exists) {
    db.prepare("DELETE FROM likes WHERE user_id = ? AND post_id = ?").run(userId, postId);
  } else {
    db.prepare("INSERT INTO likes (user_id, post_id) VALUES (?, ?)").run(userId, postId);
  }
  const row = db
    .prepare(
      `SELECT p.base_likes + (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) AS n
       FROM posts p WHERE p.id = ?`
    )
    .get(postId) as { n: number } | undefined;
  return { active: !exists, count: Number(row?.n ?? 0) };
}

export function toggleSave(userId: string, postId: string): { active: boolean; count: number } {
  const exists = db
    .prepare("SELECT 1 FROM saves WHERE user_id = ? AND post_id = ?")
    .get(userId, postId);
  if (exists) {
    db.prepare("DELETE FROM saves WHERE user_id = ? AND post_id = ?").run(userId, postId);
  } else {
    db.prepare("INSERT INTO saves (user_id, post_id) VALUES (?, ?)").run(userId, postId);
  }
  const row = db
    .prepare(
      `SELECT p.base_saves + (SELECT COUNT(*) FROM saves s WHERE s.post_id = p.id) AS n
       FROM posts p WHERE p.id = ?`
    )
    .get(postId) as { n: number } | undefined;
  return { active: !exists, count: Number(row?.n ?? 0) };
}

export function addComment(postId: string, userId: string, body: string): Comment | null {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  db.prepare(
    "INSERT INTO comments (id, post_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)"
  ).run(id, postId, userId, body, createdAt);
  const rows = getComments(postId);
  return rows.find((c) => c.id === id) ?? null;
}

export function getSavedPosts(userId: string): Post[] {
  const rows = db
    .prepare(
      `${POST_SELECT}
       JOIN saves sv ON sv.post_id = p.id AND sv.user_id = ?
       ORDER BY datetime(p.created_at) DESC`
    )
    .all(userId) as Row[];
  return rows.map(mapPost);
}

export function getSavedPostIds(userId: string): string[] {
  const rows = db
    .prepare("SELECT post_id FROM saves WHERE user_id = ?")
    .all(userId) as { post_id: string }[];
  return rows.map((r) => r.post_id);
}

export function getCategoryCounts(): Record<string, number> {
  const rows = db
    .prepare("SELECT category, COUNT(*) AS n FROM posts GROUP BY category")
    .all() as { category: string; n: number }[];
  const counts: Record<string, number> = {};
  rows.forEach((r) => (counts[r.category] = Number(r.n)));
  return counts;
}

export function getAuthor(r: Author): Author {
  return r;
}
