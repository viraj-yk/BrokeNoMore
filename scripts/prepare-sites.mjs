import { spawnSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

/**
 * Prepares the Sites deployment folder:
 *  1. build the SPA into dist/
 *  2. refresh freebuff-sites-build/assets from dist/
 *  3. copy server/coach-api.js next to the Worker (the bundle can only
 *     reference modules inside freebuff-sites-build)
 *  4. sanity-check the manifest points at files that exist
 *
 * Run: bun run sites:prepare
 */
const root = fileURLToPath(new URL("..", import.meta.url));
const sitesDir = `${root}/freebuff-sites-build`;

const build = spawnSync("bun", ["run", "build"], { cwd: root, stdio: "inherit", shell: true });
if (build.status !== 0) throw new Error("vite build failed");

await rm(`${sitesDir}/assets`, { recursive: true, force: true });
await mkdir(`${sitesDir}/assets`, { recursive: true });
await cp(`${root}/dist`, `${sitesDir}/assets`, { recursive: true });
await cp(`${root}/server/coach-api.js`, `${sitesDir}/coach-api.js`);

const manifest = JSON.parse(await readFile(`${sitesDir}/manifest.json`, "utf8"));
for (const mod of manifest.modules ?? []) {
  if (mod.path.includes("..")) {
    throw new Error(`manifest module ${mod.name} escapes the bundle: ${mod.path}`);
  }
  await readFile(`${sitesDir}/${mod.path}`).catch(() => {
    throw new Error(`manifest module ${mod.name} missing at ${mod.path}`);
  });
}

const [source, copy] = await Promise.all([
  readFile(`${root}/server/coach-api.js`, "utf8"),
  readFile(`${sitesDir}/coach-api.js`, "utf8"),
]);
if (source !== copy) throw new Error("coach-api.js copy is out of sync");

await writeFile(`${sitesDir}/.prepared`, new Date().toISOString());
console.log("Sites bundle ready:", sitesDir);
