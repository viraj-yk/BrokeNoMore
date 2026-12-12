/**
 * Dev helper: list the models this UnoRouter key can use.
 * Reads the key from .env (never prints it). Prints names only.
 */
import { readFileSync } from "node:fs";

function readEnv() {
  const text = readFileSync(new URL("../.env", import.meta.url), "utf8");
  const env = {};
  for (const line of text.split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (match) env[match[1]] = match[2];
  }
  return env;
}

const env = readEnv();
if (!env.UNOROUTER_API_KEY) {
  console.error("UNOROUTER_API_KEY is not set in .env");
  process.exit(1);
}

const base = (env.UNOROUTER_BASE_URL || "https://api.unorouter.com/v1").replace(/\/+$/, "");
const response = await fetch(`${base}/models`, {
  headers: { authorization: `Bearer ${env.UNOROUTER_API_KEY}`, accept: "application/json" },
});
console.log(`status=${response.status}`);
const body = await response.json().catch(() => null);
if (!response.ok) {
  console.log("error body:", JSON.stringify(body)?.slice(0, 400));
  process.exit(1);
}
const list = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
console.log(`count=${list.length}`);
for (const model of list) {
  console.log(typeof model === "string" ? model : model.id);
}
