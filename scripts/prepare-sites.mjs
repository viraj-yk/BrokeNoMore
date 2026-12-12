import { spawnSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

/**
 * Prepares the Sites deployment folder:
 *  1. build the SPA into dist/
 *  2. refresh freebuff-sites-build/assets from dist/
 *  3. copy the server modules next to the Worker (the bundle can only
 *     reference modules inside freebuff-sites-build)
 *  4. sanity-check the manifest points at files that exist and that every
 *     copied module matches its source
 *
 * Run: bun run sites:prepare
 */
const root = fileURLToPath(new URL("..", import.meta.url));
const sitesDir = `${root}/freebuff-sites-build`;
const SERVER_MODULES = ["coach-api.js", "api.js", "auth.js", "db.js"];

const build = spawnSync("bun", ["run", "build"], { cwd: root, stdio: "inherit", shell: true });
if (build.status !== 0) throw new Error("vite build failed");

await rm(`${sitesDir}/assets`, { recursive: true, force: true });
await mkdir(`${sitesDir}/assets`, { recursive: true });
await cp(`${root}/dist`, `${sitesDir}/assets`, { recursive: true });
for (const module of SERVER_MODULES) {
  await cp(`${root}/server/${module}`, `${sitesDir}/${module}`);
}

const manifest = JSON.parse(await readFile(`${sitesDir}/manifest.json`, "utf8"));
for (const mod of manifest.modules ?? []) {
  if (mod.path.includes("..")) {
    throw new Error(`manifest module ${mod.name} escapes the bundle: ${mod.path}`);
  }
  await readFile(`${sitesDir}/${mod.path}`).catch(() => {
    throw new Error(`manifest module ${mod.name} missing at ${mod.path}`);
  });
}

for (const module of SERVER_MODULES) {
  const [source, copy] = await Promise.all([
    readFile(`${root}/server/${module}`, "utf8"),
    readFile(`${sitesDir}/${module}`, "utf8"),
  ]);
  if (source !== copy) throw new Error(`${module} copy is out of sync`);
}

// The SQL file is what the team runs against the production database, so it
// must match the schema the code creates on a fresh database.
const { SCHEMA } = await import("../server/db.js");
const schemaFile = (await readFile(`${root}/server/schema.sql`, "utf8"))
  .split("\n")
  .filter((line) => !line.trim().startsWith("--"))
  .join("\n")
  .trim();
if (schemaFile !== SCHEMA.trim()) throw new Error("server/schema.sql is out of sync with server/db.js");

await writeFile(`${sitesDir}/.prepared`, new Date().toISOString());
console.log("Sites bundle ready:", sitesDir);
