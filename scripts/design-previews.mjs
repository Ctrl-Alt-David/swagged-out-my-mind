import sharp from "sharp";
import fs from "node:fs";

const outDir = "public/designs/previews";
fs.mkdirSync(outDir, { recursive: true });

const items = [
  ["high-art", 1480],
  ["diy", 1380],
  ["archival", 1420],
];

for (const [name, cropHeight] of items) {
  const src = `screenshots/designs/${name}.png`;
  const meta = await sharp(src).metadata();
  const height = Math.min(cropHeight, meta.height);
  await sharp(src)
    .extract({ left: 0, top: 0, width: meta.width, height })
    .resize({ width: 900 })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(`${outDir}/${name}.jpg`);
  console.log(`${name}.jpg — ${meta.width}x${height} -> 900px wide`);
}
