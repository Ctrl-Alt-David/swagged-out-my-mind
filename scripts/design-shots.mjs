import { chromium } from "playwright-core";
import fs from "node:fs";

const executablePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const outDir = "screenshots/designs";
fs.mkdirSync(outDir, { recursive: true });

const base = "http://localhost:3000/designs";
const only = process.argv[2] ?? null;
const pages = [
  ["index", `${base}/index.html`, { width: 1440, height: 1000 }],
  ["high-art", `${base}/high-art.html`, { width: 1440, height: 1000 }],
  ["high-art-mobile", `${base}/high-art.html`, { width: 390, height: 844 }],
  ["diy", `${base}/diy.html`, { width: 1440, height: 1000 }],
  ["diy-mobile", `${base}/diy.html`, { width: 390, height: 844 }],
  ["archival", `${base}/archival.html`, { width: 1440, height: 1000 }],
  ["archival-mobile", `${base}/archival.html`, { width: 390, height: 844 }],
];

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

for (const [name, url, viewport] of pages) {
  if (only && !name.startsWith(only)) continue;
  const page = await browser.newPage({ viewport });
  const errors = [];
  const failed = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("requestfailed", (req) => failed.push(req.url()));

  await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
      img.loading = "eager";
    });
    window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
  });
  await page.waitForTimeout(700);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(300);

  const metrics = await page.evaluate(() => ({
    height: document.body.scrollHeight,
    overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    brokenImages: Array.from(document.images)
      .filter((img) => img.complete && img.naturalWidth === 0)
      .map((img) => img.getAttribute("src")),
    title: document.title,
    fonts: getComputedStyle(document.querySelector("h1, .title, .display") ?? document.body).fontFamily,
  }));

  await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: true });
  console.log(JSON.stringify({ name, ...metrics, failed: failed.slice(0, 5), errors: errors.slice(0, 5) }));
  await page.close();
}

await browser.close();
