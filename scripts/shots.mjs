import { chromium } from "playwright-core";
import fs from "node:fs";

const executablePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const outDir = "screenshots";
fs.mkdirSync(outDir, { recursive: true });

const pages = [
  ["home-full", "http://localhost:3000", { width: 1440, height: 1000 }],
  ["explore", "http://localhost:3000/explore", { width: 1440, height: 1000 }],
  ["post", "http://localhost:3000/post/the-fits-that-run-the-block", { width: 1440, height: 1000 }],
  ["profile", "http://localhost:3000/profile/nova", { width: 1440, height: 1000 }],
  ["login", "http://localhost:3000/login", { width: 1440, height: 900 }],
  ["write-gate", "http://localhost:3000/write", { width: 1440, height: 1000 }],
  ["home-mobile", "http://localhost:3000", { width: 390, height: 844 }],
  ["explore-mobile", "http://localhost:3000/explore", { width: 390, height: 844 }],
  ["post-mobile", "http://localhost:3000/post/3am-loops-peckham", { width: 390, height: 844 }],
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
