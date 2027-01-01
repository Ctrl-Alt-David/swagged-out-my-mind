export type Category = "STYLE" | "ART" | "SOUND" | "CULTURE";

export const CATEGORIES: Category[] = ["STYLE", "ART", "SOUND", "CULTURE"];

export type User = {
  id: string;
  handle: string;
  name: string;
  email: string;
  bio: string;
  avatar: string | null;
  isAdmin: boolean;
  createdAt: string;
};

export type AdminUser = User & {
  postCount: number;
  commentCount: number;
};

export type Author = {
  id: string;
  handle: string;
  name: string;
  avatar: string | null;
};

export type Post = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  category: Category;
  tags: string[];
  coverUrl: string | null;
  gallery: string[];
  audioUrl: string | null;
  createdAt: string;
  author: Author;
  likeCount: number;
  saveCount: number;
  commentCount: number;
  liked?: boolean;
  saved?: boolean;
};

export type Pin = {
  postId: string;
  slug: string;
  title: string;
  category: Category;
  image: string;
  author: string;
  saveCount: number;
  key?: string;
};

export type Comment = {
  id: string;
  body: string;
  createdAt: string;
  author: Author;
};

export function readTime(body: string): number {
  const words = body.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function formatDate(iso: string): string {
  return new Date(iso.replace(" ", "T") + (iso.includes("T") ? "" : "Z")).toLocaleDateString(
    "en-GB",
    { day: "2-digit", month: "short", year: "numeric" }
  );
}

export function initials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
