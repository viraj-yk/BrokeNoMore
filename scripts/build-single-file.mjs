/**
 * Build the whole app into one self-contained HTML file.
 *
 * Steps:
 *  1. Vite build with `vite.config.single.ts` (JS + CSS inlined by the plugin).
 *  2. Replace the links to /public images with base64 data URIs.
 *  3. Write BrokeNoMore-Single-File.html and fail if anything still points
 *     at an external local file.
 */
import { build } from "vite";
import { readFile, writeFile, stat } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const outDir = resolve(root, "dist-single");
const target = resolve(root, "BrokeNoMore-Single-File.html");

await build({ configFile: resolve(root, "vite.config.single.ts"), logLevel: "warn" });

const htmlPath = resolve(outDir, "index.html");
let html = await readFile(htmlPath, "utf8");

const dataUri = async (file, mime) =>
  `data:${mime};base64,${(await readFile(resolve(root, "public", file))).toString("base64")}`;

const logoPng = await dataUri("logo-mark.png", "image/png");
const logoWebp = await dataUri("logo.webp", "image/webp");
const icon32 = await dataUri("icons/icon-32.png", "image/png");
const appleIcon = await dataUri("icons/apple-touch-icon.png", "image/png");

// Vite rewrites the image paths and the minifier picks its own quote style,
// so accept a leading "//" or "./" and any of the three quote characters.
html = html
  .replace(/(["'`])(?:\.?\/)+logo-mark\.png\1/g, (_m, q) => `${q}${logoPng}${q}`)
  .replace(/(["'`])(?:\.?\/)+logo\.webp\1/g, (_m, q) => `${q}${logoWebp}${q}`)
  .replace(/(["'`])(?:\.?\/)+icons\/icon-32\.png\1/g, (_m, q) => `${q}${icon32}${q}`)
  .replace(/(["'`])(?:\.?\/)+icons\/apple-touch-icon\.png\1/g, (_m, q) => `${q}${appleIcon}${q}`)
  // A data: manifest is not allowed, and the app does not need one here.
  .replace(/\s*<link rel="manifest"[^>]*>/i, "");

const leftovers = html.match(/(?:src|href)="(?:\.?\/)(?:assets|icons|manifest|logo)[^"]*"/g);
if (leftovers) {
  throw new Error(`Single file still points at local paths: ${leftovers.join(", ")}`);
}

for (const name of ["logo-mark.png", "logo.webp", "icons/icon-32.png", "icons/apple-touch-icon.png"]) {
  if (html.includes(name)) throw new Error(`Image ${name} is still linked by name.`);
}

await writeFile(target, html, "utf8");
const { size } = await stat(target);
console.log(`Wrote ${target} (${(size / 1024 / 1024).toFixed(2)} MB, one file).`);
