import { chromium } from "playwright-core";
import fs from "node:fs";

const executablePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const base = process.env.BASE_URL || "http://localhost:3000";
const outDir = "screenshots/editor";
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

const errors = [];
const checks = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
page.on("pageerror", (err) => errors.push(err.message));

function check(name, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  checks.push({ name, pass, actual, expected });
  if (!pass) console.log("FAIL", name, "\n  actual:", JSON.stringify(actual), "\n  expect:", JSON.stringify(expected));
}

async function ensureLoggedIn(p) {
  const login = await p.request.post(`${base}/api/auth/login`, {
    data: { identifier: "editortester", password: "password" },
  });
  if (!login.ok()) {
    await p.goto(`${base}/signup`, { waitUntil: "networkidle" });
    await p.fill("#auth-name", "Editor Tester");
    await p.fill("#auth-handle", "editortester");
    await p.fill("#auth-email", "editor@test.dev");
    await p.fill("#auth-password", "password");
    await Promise.all([
      p.waitForURL(`${base}/write`),
      p.locator('form button[type="submit"]').click(),
    ]);
  }
  await p.goto(`${base}/write`, { waitUntil: "networkidle" });
}

async function login() {
  await ensureLoggedIn(page);
}

const body = () => page.inputValue("#post-body");

async function fillBody(text) {
  await page.fill("#post-body", text);
  await page.locator("#post-body").focus();
}

async function select(start, end = start) {
  await page.evaluate(
    ([s, e]) => {
      const ta = document.querySelector("#post-body");
      ta.focus();
      ta.setSelectionRange(s, e);
    },
    [start, end]
  );
}

const tool = (titleStart) => page.locator(`.md-tool[title^="${titleStart}"]`);

await login();
check("editor renders", await page.locator(".md-editor").count(), 1);

// ---------- smart Enter ----------
await fillBody("");
await page.keyboard.type("- first");
await page.keyboard.press("Enter");
check("bullet continues", await body(), "- first\n- ");
await page.keyboard.type("second");
await page.keyboard.press("Enter");
await page.keyboard.press("Enter");
check("empty bullet exits", await body(), "- first\n- second\n");

await fillBody("");
await page.keyboard.type("1. one");
await page.keyboard.press("Enter");
check("ordered increments", await body(), "1. one\n2. ");
await page.keyboard.type("two");
await page.keyboard.press("Enter");
check("ordered increments again", await body(), "1. one\n2. two\n3. ");
await page.keyboard.press("Enter");
check("empty ordered exits", await body(), "1. one\n2. two\n");

await fillBody("");
await page.keyboard.type("> say it");
await page.keyboard.press("Enter");
check("quote continues", await body(), "> say it\n> ");
await page.keyboard.press("Enter");
check("empty quote exits", await body(), "> say it\n");

await fillBody("");
await page.keyboard.type("- [ ] task");
await page.keyboard.press("Enter");
check("task resets unchecked", await body(), "- [ ] task\n- [ ] ");

// ---------- toolbar: inline ----------
await fillBody("bold me");
await select(0, 4);
await tool("Bold").click();
check("bold wraps selection", await body(), "**bold** me");
await tool("Bold").click();
check("bold toggles off", await body(), "bold me");

await fillBody("make it loud");
await select(0, 4);
await tool("Italic").click();
check("italic wraps", await body(), "*make* it loud");

await fillBody("gone soon");
await select(0, 4);
await tool("Strikethrough").click();
check("strike wraps", await body(), "~~gone~~ soon");

await fillBody("const x = 1");
await select(0, 5);
await tool("Inline code").click();
check("code wraps", await body(), "`const` x = 1");

await fillBody("visit us");
await select(0, 5);
await tool("Add link").click();
check("link inserts", await body(), "[visit](https://) us");
check(
  "link selects url",
  await page.evaluate(() => {
    const ta = document.querySelector("#post-body");
    return ta.value.slice(ta.selectionStart, ta.selectionEnd);
  }),
  "https://"
);

// ---------- keyboard shortcuts ----------
await fillBody("short cut");
await select(0, 5);
await page.keyboard.press("Control+b");
check("ctrl+b bold", await body(), "**short** cut");

await fillBody("emphasise this");
await select(0, 9);
await page.keyboard.press("Control+i");
check("ctrl+i italic", await body(), "*emphasise* this");

// ---------- headings ----------
await fillBody("a title");
await select(2);
await tool("Heading 2").click();
check("h2 on", await body(), "## a title");
await tool("Heading 2").click();
check("h2 off", await body(), "a title");
await tool("Heading 3").click();
check("h3 on", await body(), "### a title");

// ---------- line lists / quotes ----------
await fillBody("one\ntwo");
await select(0, 7);
await tool("Bullet list").click();
check("bullets two lines", await body(), "- one\n- two");
await tool("Bullet list").click();
check("bullets toggle off", await body(), "one\ntwo");

await select(0, 7);
await tool("Numbered list").click();
check("numbers two lines", await body(), "1. one\n2. two");

await select(0, 12);
await tool("Quote").click();
check("quote lines", await body(), "> 1. one\n> 2. two");
await tool("Quote").click();
check("quote toggle off", await body(), "1. one\n2. two");

// ---------- tab indent ----------
await fillBody("- a");
await select(3);
await page.keyboard.press("Tab");
check("tab indents list", await body(), "  - a");
await page.keyboard.press("Shift+Tab");
check("shift+tab outdents", await body(), "- a");

// ---------- divider ----------
await fillBody("after");
await select(5);
await tool("Divider").click();
check("divider inserts", await body(), "after\n\n---");

// ---------- preview ----------
const fixture = `# Draft headline

Intro **bold**, *italic*, ~~old~~, \`code\` and [a link](https://example.com).

## Section

> "A quote that interrupts a paragraph without a blank line."
- one
- two
  1. nested
  2. nested two
- [ ] task

1. first
2. second

---

\`\`\`js
const x = 1;
\`\`\`
`;
await fillBody(fixture);
await page.getByRole("tab", { name: "Preview" }).click();

const preview = await page.evaluate(() => {
  const q = (sel) => document.querySelectorAll(`.md-preview .prose ${sel}`).length;
  return {
    h1: q("h1"),
    h2: q("h2"),
    quote: q("blockquote"),
    ulTop: q("> ul > li"),
    nestedOl: q("> ul > li ol > li"),
    olTop: q("> ol > li"),
    tasks: q("input[type=checkbox]"),
    strong: q("strong"),
    em: q("em"),
    del: q("del"),
    code: q("code"),
    pre: q("pre"),
    hr: q("hr"),
    link: q("a[href='https://example.com']"),
  };
});
check("preview structure", preview, {
  h1: 1,
  h2: 1,
  quote: 1,
  ulTop: 3,
  nestedOl: 2,
  olTop: 2,
  tasks: 1,
  strong: 1,
  em: 1,
  del: 1,
  code: 2,
  pre: 1,
  hr: 1,
  link: 1,
});

const listStyles = await page.evaluate(() => {
  const li = document.querySelector(".md-preview .prose > ul > li");
  const olLi = document.querySelector(".md-preview .prose > ol > li");
  const cs = getComputedStyle(li, "::before");
  return {
    ulMarker: cs.content,
    olMarker: getComputedStyle(olLi, "::before").content,
    olColor: getComputedStyle(olLi, "::before").color,
  };
});
check("list markers styled", listStyles.ulMarker, '"■"');

await page.getByRole("tab", { name: "Write" }).click();
await fillBody("3. three\n4. four");
await page.getByRole("tab", { name: "Preview" }).click();
const orderedStart = await page.evaluate(() => {
  const ol = document.querySelector(".md-preview .prose > ol");
  return { start: ol?.getAttribute("start"), reset: ol?.style.counterReset };
});
check("ordered list keeps start", orderedStart, { start: "3", reset: "prose-ol 2" });

await page.getByRole("tab", { name: "Write" }).click();
await fillBody(
  ".>On the first day, God created.\n\n-create your world\n-create your life\n-create your future"
);
await page.getByRole("tab", { name: "Preview" }).click();
const legacy = await page.evaluate(() => ({
  quote: document.querySelector(".md-preview .prose blockquote")?.textContent,
  items: Array.from(document.querySelectorAll(".md-preview .prose > ul > li")).map(
    (li) => li.textContent
  ),
}));
check("forgiving legacy formatting renders", legacy, {
  quote: "On the first day, God created.",
  items: ["create your world", "create your life", "create your future"],
});

await page.getByRole("tab", { name: "Write" }).click();
await fillBody(fixture);
await page.getByRole("tab", { name: "Preview" }).click();

await page.screenshot({ path: `${outDir}/editor-preview-desktop.png`, fullPage: true });
await page.getByRole("tab", { name: "Write" }).click();
await page.locator("#post-body").focus();
await page.screenshot({ path: `${outDir}/editor-write-desktop.png`, fullPage: true });

// ---------- rendered published post (blocks + lede) ----------
const published = await page.evaluate(async (payload) => {
  const res = await fetch("/api/posts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return {
    ok: res.ok,
    status: res.status,
    data: await res.json().catch(() => ({})),
  };
}, {
  title: "Editor Render Test",
  excerpt: "A test post for the renderer checks.",
  body: fixture,
  category: "ART",
  tags: "test",
});
check("test post published via api", [published.ok, published.status], [true, 200]);
await page.goto(`${base}/post/${published.data.slug}`, { waitUntil: "networkidle" });
const article = await page.evaluate(() => {
  const q = (sel) => document.querySelectorAll(`.prose ${sel}`).length;
  return {
    h2: q("h2"),
    quote: q("blockquote"),
    bullets: q("ul > li"),
    paragraphs: q("> p"),
    firstParagraphBeforeHeading: !!document.querySelector(".prose > p + h2"),
    ledes: q(".prose-lede-word"),
    ledeWord: document.querySelector(".prose > p .prose-lede-word")?.textContent,
  };
});
check("published post renders blocks", article, {
  h2: 1,
  quote: 1,
  bullets: 3,
  paragraphs: 1,
  firstParagraphBeforeHeading: true,
  ledes: 1,
  ledeWord: "Intro",
});
await page.screenshot({ path: `${outDir}/post-desktop.png`, fullPage: true });

// ---------- mobile ----------
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const m = await ctx.newPage();
m.on("console", (msg) => {
  if (msg.type() === "error") errors.push(`[mobile] ${msg.text()}`);
});
m.on("pageerror", (err) => errors.push(`[mobile] ${err.message}`));
await ensureLoggedIn(m);
await m.fill("#post-body", fixture);
const overflow = await m.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth
);
check("mobile no horizontal overflow", overflow, 0);
await m.locator(".md-editor").screenshot({ path: `${outDir}/editor-mobile.png` });
await ctx.close();

// ---------- undo sanity (native history preserved) ----------
await page.goto(`${base}/write`, { waitUntil: "networkidle" });
await page.fill("#post-body", "undo me");
await select(0, 4);
await tool("Bold").click();
const bolded = await body();
await page.keyboard.press("Control+z");
const undone = await body();
check("undo restores text", [bolded, undone], ["**undo** me", "undo me"]);

// ---------- draft autosave + restore ----------
await page.goto(`${base}/write`, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.fill("#post-title", "Draft Autosave Test");
await page.fill("#post-body", "Draft body saved on this device for later.");
await page.waitForTimeout(700);
const savedDraft = await page.evaluate(
  () => Object.keys(localStorage).filter((k) => k.startsWith("som:draft:")).length
);
check("draft autosaved", savedDraft, 1);
await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector(".draft-restored", { timeout: 5000 });
await page.waitForFunction(
  () => document.querySelector("#post-body")?.value.includes("Draft body saved"),
  null,
  { timeout: 5000 }
);
check(
  "draft restored after reload",
  [await page.inputValue("#post-title"), await page.inputValue("#post-body")],
  ["Draft Autosave Test", "Draft body saved on this device for later."]
);

// ---------- inline image upload + preview + publish ----------
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.fill("#post-title", "Editor Render Test Inline");
await page.fill(
  "#post-body",
  "Opening line with enough words for an inline image post.\n\n"
);
await page.locator("#post-body").focus();
await page.keyboard.press("Control+End");
const art = await context.newPage();
await art.setViewportSize({ width: 320, height: 180 });
await art.setContent('<body style="margin:0;background:#ff4d17"></body>');
await art.screenshot({ path: `${outDir}/inline-test.png` });
await art.close();
await page
  .locator(".md-editor input[type=file]")
  .setInputFiles(`${outDir}/inline-test.png`);
await page.waitForFunction(
  () =>
    /!\[inline-test\]\(\/api\/media\/[^)]+\.png\)/.test(
      document.querySelector("#post-body")?.value ?? ""
    ),
  null,
  { timeout: 15000 }
);
fs.rmSync(`${outDir}/inline-test.png`, { force: true });
const bodyWithImage = await body();
check(
  "editor inserts inline image markdown",
  /!\[inline-test\]\(\/api\/media\/[^)]+\.png\)/.test(bodyWithImage),
  true
);
await page.keyboard.type("Words after the image.");
await page.getByRole("tab", { name: "Preview" }).click();
const inlinePreview = await page.evaluate(() => {
  const imgs = Array.from(document.querySelectorAll(".md-preview .prose img"));
  return {
    count: imgs.length,
    cls: imgs[0]?.className ?? "",
    src: imgs[0]?.getAttribute("src") ?? "",
  };
});
check(
  "preview shows inline image",
  [
    inlinePreview.count,
    inlinePreview.cls.includes("prose-image"),
    inlinePreview.src.startsWith("/api/media/"),
  ],
  [1, true, true]
);
await page.getByRole("tab", { name: "Write" }).click();
await Promise.all([
  page.waitForURL("**/post/editor-render-test-inline", { timeout: 30000 }),
  page.locator('form.write-grid button[type="submit"]').click(),
]);
await page.waitForLoadState("networkidle");
const publishedInline = await page.evaluate(() => {
  const imgs = Array.from(document.querySelectorAll(".prose img"));
  return { count: imgs.length, src: imgs[0]?.getAttribute("src") ?? "" };
});
check(
  "published post renders inline image",
  [publishedInline.count, publishedInline.src.startsWith("/api/media/")],
  [1, true]
);
const draftsAfterPublish = await page.evaluate(
  () => Object.keys(localStorage).filter((k) => k.startsWith("som:draft:")).length
);
check("draft cleared after publish", draftsAfterPublish, 0);

// ---------- lost publish response + retry reuses the draft key ----------
await page.goto(`${base}/write`, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.fill("#post-title", "Editor Render Test Slow Retry");
await page.fill(
  "#post-body",
  "Enough words for the publish retry after a lost response check."
);
let sentPublishKey = null;
await page.route(
  "**/api/posts",
  async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    const payload = route.request().postDataJSON();
    sentPublishKey = payload?.publishKey ?? null;
    // Let the server create the post, then drop the response body the way a
    // timed-out connection would.
    await route.fetch();
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true }),
    });
  },
  { times: 1 }
);
await page.locator('form.write-grid button[type="submit"]').click();
await page.waitForSelector(".write-side .error-box", { timeout: 10000 });
const retryDraft = await page.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.startsWith("som:draft:"));
  return key ? JSON.parse(localStorage.getItem(key)) : null;
});
check(
  "failed publish keeps draft and publish key",
  [
    Boolean(sentPublishKey),
    retryDraft?.publishKey === sentPublishKey,
    await page.inputValue("#post-title"),
  ],
  [true, true, "Editor Render Test Slow Retry"]
);
await Promise.all([
  page.waitForURL("**/post/editor-render-test-slow-retry", { timeout: 30000 }),
  page.locator('form.write-grid button[type="submit"]').click(),
]);
const retryDraftLeft = await page.evaluate(
  () => Object.keys(localStorage).filter((k) => k.startsWith("som:draft:")).length
);
const duplicate = await page.request.get(
  `${base}/post/editor-render-test-slow-retry-2`
);
check(
  "retry returns the original post without duplicating it",
  [retryDraftLeft, duplicate.status()],
  [0, 404]
);

// ---------- publish error path keeps the form usable ----------
await page.goto(`${base}/write`, { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.fill("#post-title", "Editor Render Test Bad Cover");
await page.fill("#post-body", "Enough words for the publish error path check.");
const badFile = `${outDir}/not-an-image.txt`;
fs.writeFileSync(badFile, "not an image");
await page.setInputFiles("#cover-input", badFile);
await page.locator('form.write-grid button[type="submit"]').click();
await page.waitForSelector(".write-side .error-box", { timeout: 10000 });
const errText = await page.locator(".write-side .error-box").textContent();
const btnLabel = await page.locator('form.write-grid button[type="submit"]').textContent();
check(
  "publish error surfaced and form unlocked",
  [/image/i.test(errText ?? ""), /Publish post/.test(btnLabel ?? "")],
  [true, true]
);
fs.rmSync(badFile, { force: true });

// ---------- API rejects untrusted inline image URLs ----------
const badApi = await page.request.post(`${base}/api/posts`, {
  data: {
    title: "Editor Render Test External Image",
    body: "Enough body text here.\n\n![x](https://evil.example.com/x.png)",
    category: "ART",
    tags: "",
  },
});
const badApiData = await badApi.json().catch(() => ({}));
check(
  "api rejects external inline image",
  [badApi.status(), /Inline image/i.test(badApiData.error ?? "")],
  [400, true]
);
const badExt = await page.request.post(`${base}/api/posts`, {
  data: {
    title: "Editor Render Test Bad Inline Ext",
    body: "Enough body text here.\n\n![x](/api/media/abc.txt)",
    category: "ART",
    tags: "",
  },
});
const badExtData = await badExt.json().catch(() => ({}));
check(
  "api rejects non-image inline file",
  [badExt.status(), /Inline image/i.test(badExtData.error ?? "")],
  [400, true]
);

// ---------- idempotent publish retry ----------
const idemKey = crypto.randomUUID();
const idemPayload = {
  title: "Editor Render Test Idempotent",
  body: "A body long enough for idempotent publish checks.",
  category: "ART",
  tags: "",
  publishKey: idemKey,
};
const firstPublish = await page.request.post(`${base}/api/posts`, { data: idemPayload });
const firstPublishData = await firstPublish.json().catch(() => ({}));
const retryPublish = await page.request.post(`${base}/api/posts`, { data: idemPayload });
const retryPublishData = await retryPublish.json().catch(() => ({}));
check(
  "publish retry returns the same post",
  [
    firstPublish.status(),
    retryPublish.status(),
    firstPublishData.slug === retryPublishData.slug,
    retryPublishData.existing === true,
  ],
  [200, 200, true, true]
);
const freshKey = crypto.randomUUID();
const secondPost = await page.request.post(`${base}/api/posts`, {
  data: { ...idemPayload, publishKey: freshKey },
});
const secondPostData = await secondPost.json().catch(() => ({}));
check(
  "different publish key creates a separate post",
  [
    secondPost.status(),
    Boolean(secondPostData.slug),
    secondPostData.slug !== firstPublishData.slug,
    String(secondPostData.slug).startsWith(`${firstPublishData.slug}`),
  ],
  [200, true, true, true]
);

const failed = checks.filter((c) => !c.pass);
console.log(JSON.stringify({ passed: checks.length - failed.length, failed, errors }, null, 2));

await context.close();
await browser.close();
