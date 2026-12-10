import { chromium } from "playwright-core";

const executablePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const base = "http://localhost:3000";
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

// 1. login as demo user
await page.goto(`${base}/login`, { waitUntil: "networkidle" });
await page.fill("#auth-identifier", "nova@swagged.dev");
await page.fill("#auth-password", "password");
await Promise.all([
  page.waitForURL(`${base}/`),
  page.locator('form button[type="submit"]').click(),
]);
await settle(page);
results.login = await page.locator(".nav-user-name").textContent();

// 2. grab art screenshots to use as uploads
await page.goto(`${base}/post/the-fits-that-run-the-block`, { waitUntil: "networkidle" });
await page.locator(".post-cover img").screenshot({ path: "screenshots/test-cover.png" });
await page.locator(".post-gallery-grid img").first().screenshot({ path: "screenshots/test-gallery.png" });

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
await page.goto(`${base}/profile/nova`, { waitUntil: "networkidle" });
results.profilePosts = await page.locator(".post-grid .post-card").count();
results.profileHasTest = await page
  .locator(".post-grid .post-title", { hasText: "Paste Up Study" })
  .count();

// 6. signup a fresh user in a clean context
const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page2 = await ctx2.newPage();
page2.on("console", (msg) => {
  if (msg.type() === "error") errors.push(`[signup] ${msg.text()}`);
});
await page2.goto(`${base}/signup`, { waitUntil: "networkidle" });
await page2.fill("#auth-name", "Smoke Tester");
await page2.fill("#auth-handle", "smoketester");
await page2.fill("#auth-email", "smoke@test.dev");
await page2.fill("#auth-password", "password");
await Promise.all([
  page2.waitForURL(`${base}/write`, { timeout: 30000 }),
  page2.locator('form button[type="submit"]').click(),
]);
await settle(page2);
results.signup = {
  handle: await page2.locator(".nav-user-name").textContent(),
  onWritePage: page2.url().endsWith("/write"),
  formVisible: (await page2.locator("#post-title").count()) === 1,
};
await page2.goto(`${base}/profile/smoketester`, { waitUntil: "networkidle" });
results.signupProfile = {
  name: await page2.locator(".profile-name").textContent(),
  empty: await page2.locator(".empty-title").textContent(),
};
await Promise.all([
  page2.waitForURL(`${base}/`),
  page2.locator(".nav-logout").click(),
]);
results.logout = {
  loggedOut: (await page2.locator('a[href="/login"]').count()) > 0,
};
await ctx2.close();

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
