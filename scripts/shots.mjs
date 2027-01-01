import { chromium } from "playwright-core";
import fs from "node:fs";

const executablePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const outDir = "screenshots";
fs.mkdirSync(outDir, { recursive: true });

const base = process.env.BASE_URL || "http://localhost:3000";
const pages = [
  ["home-full", base, { width: 1440, height: 1000 }],
  ["explore", `${base}/explore`, { width: 1440, height: 1000 }],
  ["login", `${base}/login`, { width: 1440, height: 900 }],
  ["write-gate", `${base}/write`, { width: 1440, height: 1000 }],
  ["home-mobile", base, { width: 390, height: 844 }],
  ["explore-mobile", `${base}/explore`, { width: 390, height: 844 }],
];

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

for (const [name, url, viewport] of pages) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
      img.loading = "eager";
    });
    window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
  });
  await page.waitForTimeout(900);
  await page.evaluate(() =>
    window.scrollTo({ top: 0, behavior: "instant" })
  );
  await page.waitForTimeout(300);
  await page.waitForLoadState("networkidle").catch(() => {});

  const metrics = await page.evaluate(() => ({
    height: document.body.scrollHeight,
    overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    brokenImages: Array.from(document.images)
      .filter((img) => img.complete && img.naturalWidth === 0)
      .map((img) => img.getAttribute("src")),
    title: document.title,
  }));

  await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: true });
  console.log(
    JSON.stringify({ name, ...metrics, errors: errors.slice(0, 5) })
  );
  await page.close();
}

await browser.close();
