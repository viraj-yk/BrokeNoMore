/**
 * Build one HTML file that holds both the running app and the full source.
 *
 *  - The app comes from `build:single` (BrokeNoMore-Single-File.html).
 *  - Every file tracked by git is added as a JSON block at the end of <body>,
 *    so the project can be read back out of the page.
 *  - Binary files (images) are stored as base64.
 */
import { execFileSync } from "node:child_process";
import { readFile, writeFile, stat } from "node:fs/promises";
import { resolve, extname } from "node:path";

const root = process.cwd();
const singlePath = resolve(root, "BrokeNoMore-Single-File.html");
const target = resolve(root, "BrokeNoMore-Complete-Source-Code.html");

const TEXT_EXT = new Set([
  ".ts", ".tsx", ".js", ".mjs", ".jsx", ".json", ".css", ".html", ".md",
  ".d.ts", ".txt", ".yml", ".yaml", ".example", ".prepared", ".freebuff-generated",
]);

const files = execFileSync("git", ["ls-files", "-z"], { cwd: root })
  .toString("utf8")
  .split("\0")
  .filter(Boolean);

const archive = {};
for (const path of files) {
  const buf = await readFile(resolve(root, path));
  const isBinary = buf.includes(0) || !TEXT_EXT.has(extname(path)) && extname(path) !== "";
  if (isBinary) {
    archive[path] = { encoding: "base64", data: buf.toString("base64") };
  } else {
    archive[path] = { encoding: "utf8", data: buf.toString("utf8") };
  }
}

const payload = JSON.stringify({
  name: "BrokeNoMore",
  fileCount: files.length,
  builtAt: new Date().toISOString(),
  files: archive,
})
  .replace(/<\/script/gi, "<\\/script")
  .replace(/<!--/g, "<\\!--");

let html = await readFile(singlePath, "utf8");
const block = `<script type="application/json" id="brokenomore-source">${payload}</script>\n`;
// A function replacement keeps `$` sequences inside the payload literal.
html = html.replace("</body>", () => `${block}</body>`);

await writeFile(target, html, "utf8");
const { size } = await stat(target);
const binary = Object.values(archive).filter((f) => f.encoding === "base64").length;
console.log(
  `Wrote ${target} (${(size / 1024 / 1024).toFixed(2)} MB): app plus ${files.length} files ` +
    `(${binary} binary, stored as base64).`,
);
