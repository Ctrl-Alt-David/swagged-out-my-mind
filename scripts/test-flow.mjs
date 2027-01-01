import { chromium } from "playwright-core";
import fs from "node:fs";

const executablePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const base = process.env.BASE_URL || "http://localhost:3000";
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

const results = {};
const errors = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
page.on("pageerror", (err) => errors.push(err.message));

async function settle(p) {
  await p.waitForLoadState("networkidle").catch(() => {});
  await p.evaluate(async () => {
    await document.fonts.ready;
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
      img.loading = "eager";
    });
  });
}

// 1. sign up a fresh test user (covers signup + empty profile)
await page.goto(`${base}/signup`, { waitUntil: "networkidle" });
await page.fill("#auth-name", "Smoke Tester");
await page.fill("#auth-handle", "smoketester");
await page.fill("#auth-email", "smoke@test.dev");
await page.fill("#auth-password", "password");
await Promise.all([
  page.waitForURL(`${base}/write`, { timeout: 30000 }),
  page.locator('form button[type="submit"]').click(),
]);
await settle(page);
results.signup = {
  handle: await page.locator(".nav-user-name").textContent(),
  onWritePage: page.url().endsWith("/write"),
  formVisible: (await page.locator("#post-title").count()) === 1,
};
await page.goto(`${base}/profile/smoketester`, { waitUntil: "networkidle" });
results.signupProfile = {
  name: await page.locator(".profile-name").textContent(),
  empty: await page.locator(".empty-title").textContent(),
};

// 2. generate test art images to use as uploads (no seeded content needed)
fs.mkdirSync("screenshots", { recursive: true });
const art = await context.newPage();
await art.setViewportSize({ width: 480, height: 480 });
await art.setContent(
  `<body style="margin:0;background:#d9ff2f;display:grid;place-items:center;height:100vh;font-family:Impact,sans-serif;font-size:90px;line-height:0.9;text-align:center;color:#0b0b0b">TEST<br>COVER</body>`
);
await art.screenshot({ path: "screenshots/test-cover.png" });
await art.setContent(
  `<body style="margin:0;background:#ff4d17;display:grid;place-items:center;height:100vh;font-family:Impact,sans-serif;font-size:90px;line-height:0.9;text-align:center;color:#fffdf6">TEST<br>GALLERY</body>`
);
await art.screenshot({ path: "screenshots/test-gallery.png" });
await art.close();

// 3. publish a test post
await page.goto(`${base}/write`, { waitUntil: "networkidle" });
await page.fill("#post-title", "Paste Up Study (Test)");
await page.locator('.cat-pick[data-cat="ART"]').click();
await page.fill("#post-excerpt", "A layered study in paper, tape and halftone.");
await page.fill(
  "#post-body",
  `A test drop to prove the whole pipeline works.\n\n## First layer\n\nPaper first, then tape, then the image nobody asked for.\n\n> "Put it up before they take it down."\n\n- cut\n- paste\n- repeat\n\nThat is the whole method.`
);
await page.fill("#post-tags", "test, paste up, process");
await page.setInputFiles("#cover-input", "screenshots/test-cover.png");
await page.setInputFiles("#gallery-input", "screenshots/test-gallery.png");
await page.setInputFiles("#audio-input", "public/seed/loop.wav");
await page.waitForTimeout(500);
results.coverPreview = await page.locator(".write-side .preview-item img").count();
results.galleryPreviews = await page.locator(".write-side .preview-grid img").count();

await Promise.all([
  page.waitForURL("**/post/paste-up-study-test", { timeout: 60000 }),
  page.locator('form.write-grid button[type="submit"]').click(),
]);
await settle(page);
results.published = {
  title: await page.locator(".article-title").textContent(),
  cover: await page.locator(".post-cover img").getAttribute("src"),
  gallery: await page.locator(".post-gallery-grid img").count(),
  audio: await page.locator(".audio-card audio").getAttribute("src"),
  url: page.url(),
};

// 4. like, save, comment
const likeBtn = page.locator(".action-btn.like");
const saveBtn = page.locator(".action-btn.save");
const likeBefore = Number((await likeBtn.locator(".action-count").textContent()) ?? 0);
const saveBefore = Number((await saveBtn.locator(".action-count").textContent()) ?? 0);
await likeBtn.click();
await page.waitForFunction(() => document.querySelector(".action-btn.like")?.classList.contains("active"));
await saveBtn.click();
await page.waitForFunction(() => document.querySelector(".action-btn.save")?.classList.contains("active"));
results.interactions = {
  likeBefore,
  likeAfter: Number(await likeBtn.locator(".action-count").textContent()),
  saveBefore,
  saveAfter: Number(await saveBtn.locator(".action-count").textContent()),
  likeActive: await likeBtn.evaluate((el) => el.classList.contains("active")),
  saveActive: await saveBtn.evaluate((el) => el.classList.contains("active")),
};

const commentText = "Smoke test — the pipeline works. Ignore this one.";
await page.fill(".comment-form textarea", commentText);
await page.locator(".comment-form button[type=submit]").click();
await page.waitForFunction(
  (text) => document.body.innerText.includes(text),
  commentText,
  { timeout: 15000 }
);
results.comment = await page.locator(".comment-body", { hasText: commentText }).count();

// 5. board + profile reflect the new post
await page.goto(`${base}/explore?q=Paste+Up`, { waitUntil: "networkidle" });
await settle(page);
results.boardSearch = {
  pins: await page.locator(".pin").count(),
  titles: await page.locator(".pin-title").allTextContents(),
};
await page.goto(`${base}/profile/smoketester`, { waitUntil: "networkidle" });
results.profilePosts = await page.locator(".post-grid .post-card").count();
results.profileHasTest = await page
  .locator(".post-grid .post-title", { hasText: "Paste Up Study" })
  .count();

// 6. logout, then log back in with email
await Promise.all([
  page.waitForURL(`${base}/`),
  page.locator(".nav-logout").click(),
]);
results.logout = {
  loggedOut: (await page.locator('a[href="/login"]').count()) > 0,
};
await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await page.fill("#auth-identifier", "smoke@test.dev");
await page.fill("#auth-password", "password");
await Promise.all([
  page.waitForURL(`${base}/`),
  page.locator('form button[type="submit"]').click(),
]);
await settle(page);
results.login = await page.locator(".nav-user-name").textContent();

// 7. mobile nav check
const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page3 = await ctx3.newPage();
await page3.goto(`${base}/`, { waitUntil: "networkidle" });
await page3.locator(".nav-toggle").click();
results.mobileNav = {
  open: await page3.locator(".mobile-menu.open").count(),
  links: await page3.locator(".mobile-menu a").allTextContents(),
};
await ctx3.close();

results.errors = errors;
console.log(JSON.stringify(results, null, 2));

await context.close();
await browser.close();
