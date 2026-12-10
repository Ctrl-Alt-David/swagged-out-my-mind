import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const db = new Database(path.join(process.cwd(), "data", "zine.db"));
db.pragma("foreign_keys = ON");

const uploadsDir = path.join(process.cwd(), "data", "uploads");
const removedUploads = [];

function removeMedia(url) {
  if (!url || !url.startsWith("/api/media/")) return;
  const name = url.split("/").pop();
  const file = path.join(uploadsDir, name);
  if (fs.existsSync(file)) {
    fs.unlinkSync(file);
    removedUploads.push(name);
  }
}

const posts = db
  .prepare("SELECT * FROM posts WHERE slug LIKE 'paste-up-study-test%'")
  .all();

for (const post of posts) {
  removeMedia(post.cover_url);
  removeMedia(post.audio_url);
  for (const url of JSON.parse(post.gallery || "[]")) removeMedia(url);
  db.prepare("DELETE FROM posts WHERE id = ?").run(post.id);
}

const users = db
  .prepare("SELECT id FROM users WHERE handle = 'smoketester' OR email = 'smoke@test.dev'")
  .all();
for (const user of users) {
  db.prepare("DELETE FROM users WHERE id = ?").run(user.id);
}

console.log(
  JSON.stringify({
    removedPosts: posts.map((p) => p.slug),
    removedUsers: users.length,
    removedUploads,
    postsLeft: db.prepare("SELECT COUNT(*) AS n FROM posts").get().n,
    usersLeft: db.prepare("SELECT COUNT(*) AS n FROM users").get().n,
  })
);
db.close();
