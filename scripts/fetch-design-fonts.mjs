import fs from "node:fs";
import path from "node:path";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const families = [
  { name: "Bodoni Moda", slug: "bodoni-moda", query: "Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;1,6..96,400" },
  { name: "Archivo", slug: "archivo", query: "Archivo:wght@400;500;600" },
  { name: "DM Mono", slug: "dm-mono", query: "DM+Mono:wght@300;400;500" },
  { name: "Archivo Black", slug: "archivo-black", query: "Archivo+Black" },
  { name: "Permanent Marker", slug: "permanent-marker", query: "Permanent+Marker" },
  { name: "Special Elite", slug: "special-elite", query: "Special+Elite" },
  { name: "Space Mono", slug: "space-mono", query: "Space+Mono:wght@400;700" },
  { name: "Newsreader", slug: "newsreader", query: "Newsreader:ital,opsz,wght@0,6..72,300;0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,300;1,6..72,400" },
  { name: "Courier Prime", slug: "courier-prime", query: "Courier+Prime:wght@400;700" },
];

const outDir = path.join("public", "designs", "fonts");
fs.mkdirSync(outDir, { recursive: true });

let cssOut = "/* Self-hosted Google Fonts (Open Font License) for the design concepts. */\n\n";
let count = 0;

for (const family of families) {
  const url = `https://fonts.googleapis.com/css2?family=${family.query}&display=swap`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  if (!res.ok) throw new Error(`CSS fetch failed for ${family.name}: ${res.status}`);
  const css = await res.text();

  const blocks = [...css.matchAll(/\/\*\s*(latin(?:-ext)?)\s*\*\/\s*@font-face\s*\{([^}]*)\}/g)];
  const latin = blocks.filter((b) => b[1] === "latin");

  for (const [, , body] of latin) {
    const style = /font-style:\s*([^;]+);/.exec(body)?.[1].trim() ?? "normal";
    const weight = /font-weight:\s*([^;]+);/.exec(body)?.[1].trim() ?? "400";
    const src = /url\((https:[^)]+\.woff2)\)/.exec(body)?.[1];
    if (!src) continue;

    count += 1;
    const file = `${family.slug}-${weight.replace(/\s+/g, "_")}-${style}-${count}.woff2`;
    const buf = Buffer.from(await (await fetch(src, { headers: { "User-Agent": UA } })).arrayBuffer());
    fs.writeFileSync(path.join(outDir, file), buf);

    cssOut += `@font-face {\n  font-family: '${family.name}';\n  font-style: ${style};\n  font-weight: ${weight};\n  font-display: swap;\n  src: url(./${file}) format('woff2');\n}\n\n`;
    console.log(`${family.name} ${style} ${weight} -> ${file} (${(buf.length / 1024).toFixed(1)} KB)`);
  }
}

fs.writeFileSync(path.join(outDir, "fonts.css"), cssOut);
console.log(`\nWrote ${count} font files + fonts.css`);
