import crypto from "node:crypto";
import { db } from "./db";
import type { AdminUser, Author, Category, Comment, Pin, Post, User } from "./types";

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

export async function getPosts(options: {
  limit?: number;
  category?: string | null;
  authorId?: string | null;
  query?: string | null;
  offset?: number;
} = {}): Promise<Post[]> {
  const { limit = 24, category, authorId, query, offset = 0 } = options;
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (value: unknown) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (category) where.push(`p.category = ${add(category)}`);
  if (authorId) where.push(`p.author_id = ${add(authorId)}`);
  if (query) {
    const like = `%${query}%`;
    where.push(
      `(p.title ILIKE ${add(like)} OR p.excerpt ILIKE ${add(like)} OR p.tags ILIKE ${add(like)} OR u.name ILIKE ${add(like)})`
    );
  }

  const sql = `${POST_SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""}
    ORDER BY p.created_at DESC
    LIMIT ${add(limit)} OFFSET ${add(offset)}`;

  const rows = await db.query<Row>(sql, params);
  return rows.map(mapPost);
}

export async function getPostBySlug(
  slug: string,
  viewerId?: string | null
): Promise<Post | null> {
  const rows = await db.query<Row>(
    `${POST_SELECT.replace(
      "SELECT p.*,",
      `SELECT p.*,
       EXISTS(SELECT 1 FROM likes l2 WHERE l2.post_id = p.id AND l2.user_id = $1) AS liked,
       EXISTS(SELECT 1 FROM saves s2 WHERE s2.post_id = p.id AND s2.user_id = $2) AS saved,`
    )} WHERE p.slug = $3`,
    [viewerId ?? "", viewerId ?? "", slug]
  );
  const row = rows[0];
  if (!row) return null;
  return mapPost(row);
}

export async function getBoard(options: {
  category?: string | null;
  query?: string | null;
  limit?: number;
} = {}): Promise<Pin[]> {
  const posts = await getPosts({
    category: options.category,
    query: options.query,
    limit: options.limit ?? 60,
  });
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

export async function getComments(postId: string): Promise<Comment[]> {
  const rows = await db.query<Row>(
    `SELECT c.id, c.body, c.created_at, u.id AS author_id, u.handle, u.name, u.avatar
     FROM comments c JOIN users u ON u.id = c.user_id
     WHERE c.post_id = $1 ORDER BY c.created_at ASC`,
    [postId]
  );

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

export async function getAuthorByHandle(handle: string): Promise<(User & {
  postCount: number;
  totalLikes: number;
  totalSaves: number;
}) | null> {
  const rows = await db.query<Row>(
    `SELECT u.*,
      (SELECT COUNT(*) FROM posts p WHERE p.author_id = u.id) AS post_count,
      (SELECT COALESCE(SUM(base_likes), 0) FROM posts p WHERE p.author_id = u.id) AS total_likes,
      (SELECT COALESCE(SUM(base_saves), 0) FROM posts p WHERE p.author_id = u.id) AS total_saves
     FROM users u WHERE lower(u.handle) = lower($1)`,
    [handle]
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    handle: row.handle,
    name: row.name,
    email: row.email,
    bio: row.bio ?? "",
    avatar: row.avatar ?? null,
    isAdmin: Boolean(row.is_admin),
    createdAt: row.created_at,
    postCount: Number(row.post_count ?? 0),
    totalLikes: Number(row.total_likes ?? 0),
    totalSaves: Number(row.total_saves ?? 0),
  };
}

export async function toggleLike(
  userId: string,
  postId: string
): Promise<{ active: boolean; count: number }> {
  const existing = await db.query(
    "SELECT 1 FROM likes WHERE user_id = $1 AND post_id = $2",
    [userId, postId]
  );
  const exists = existing.length > 0;
  if (exists) {
    await db.query("DELETE FROM likes WHERE user_id = $1 AND post_id = $2", [
      userId,
      postId,
    ]);
  } else {
    await db.query(
      "INSERT INTO likes (user_id, post_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [userId, postId]
    );
  }
  const rows = await db.query<{ n: number | string }>(
    `SELECT p.base_likes + (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) AS n
     FROM posts p WHERE p.id = $1`,
    [postId]
  );
  return { active: !exists, count: Number(rows[0]?.n ?? 0) };
}

export async function toggleSave(
  userId: string,
  postId: string
): Promise<{ active: boolean; count: number }> {
  const existing = await db.query(
    "SELECT 1 FROM saves WHERE user_id = $1 AND post_id = $2",
    [userId, postId]
  );
  const exists = existing.length > 0;
  if (exists) {
    await db.query("DELETE FROM saves WHERE user_id = $1 AND post_id = $2", [
      userId,
      postId,
    ]);
  } else {
    await db.query(
      "INSERT INTO saves (user_id, post_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
      [userId, postId]
    );
  }
  const rows = await db.query<{ n: number | string }>(
    `SELECT p.base_saves + (SELECT COUNT(*) FROM saves s WHERE s.post_id = p.id) AS n
     FROM posts p WHERE p.id = $1`,
    [postId]
  );
  return { active: !exists, count: Number(rows[0]?.n ?? 0) };
}

export async function addComment(
  postId: string,
  userId: string,
  body: string
): Promise<Comment | null> {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  await db.query(
    "INSERT INTO comments (id, post_id, user_id, body, created_at) VALUES ($1, $2, $3, $4, $5)",
    [id, postId, userId, body, createdAt]
  );
  const rows = await getComments(postId);
  return rows.find((c) => c.id === id) ?? null;
}

export async function getSavedPosts(userId: string): Promise<Post[]> {
  const rows = await db.query<Row>(
    `${POST_SELECT}
     JOIN saves sv ON sv.post_id = p.id AND sv.user_id = $1
     ORDER BY p.created_at DESC`,
    [userId]
  );
  return rows.map(mapPost);
}

export async function getSavedPostIds(userId: string): Promise<string[]> {
  const rows = await db.query<{ post_id: string }>(
    "SELECT post_id FROM saves WHERE user_id = $1",
    [userId]
  );
  return rows.map((r) => r.post_id);
}

export async function getCategoryCounts(): Promise<Record<string, number>> {
  const rows = await db.query<{ category: string; n: number | string }>(
    "SELECT category, COUNT(*) AS n FROM posts GROUP BY category"
  );
  const counts: Record<string, number> = {};
  rows.forEach((r) => (counts[r.category] = Number(r.n)));
  return counts;
}

export function getAuthor(r: Author): Author {
  return r;
}

export async function getAdminUsers(): Promise<AdminUser[]> {
  const rows = await db.query<Row>(
    `SELECT u.*,
       (SELECT COUNT(*) FROM posts p WHERE p.author_id = u.id) AS post_count,
       (SELECT COUNT(*) FROM comments c WHERE c.user_id = u.id) AS comment_count
     FROM users u
     ORDER BY u.is_admin DESC, u.created_at DESC`
  );
  return rows.map((row) => ({
    id: row.id,
    handle: row.handle,
    name: row.name,
    email: row.email,
    bio: row.bio ?? "",
    avatar: row.avatar ?? null,
    isAdmin: Boolean(row.is_admin),
    createdAt: row.created_at,
    postCount: Number(row.post_count ?? 0),
    commentCount: Number(row.comment_count ?? 0),
  }));
}
