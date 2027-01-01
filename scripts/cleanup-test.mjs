// Removes artifacts created by scripts/test-flow.mjs through the dev server,
// so the embedded dev database and local uploads are the single source of truth.
const base = process.env.BASE_URL || "http://localhost:3000";

const res = await fetch(`${base}/api/dev/cleanup`, { method: "POST" });
const data = await res.json().catch(() => ({}));
if (!res.ok) {
  console.error("Cleanup failed:", res.status, data);
  process.exit(1);
}
console.log(JSON.stringify(data));
