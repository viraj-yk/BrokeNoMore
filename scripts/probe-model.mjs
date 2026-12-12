/**
 * Dev helper: send one small chat request straight to UnoRouter and show the
 * status and provider message. Reads the key from .env and never prints it.
 *
 * Usage: node scripts/probe-model.mjs <model>
 */
import { readFileSync } from "node:fs";

const model = process.argv[2];
if (!model) {
  console.error("Usage: node scripts/probe-model.mjs <model>");
  process.exit(1);
}

const text = readFileSync(new URL("../.env", import.meta.url), "utf8");
const env = {};
for (const line of text.split(/\r?\n/)) {
  const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (match) env[match[1]] = match[2];
}
if (!env.UNOROUTER_API_KEY) {
  console.error("UNOROUTER_API_KEY is not set in .env");
  process.exit(1);
}

const base = (env.UNOROUTER_BASE_URL || "https://api.unorouter.com/v1").replace(/\/+$/, "");
const response = await fetch(`${base}/chat/completions`, {
  method: "POST",
  headers: {
    authorization: `Bearer ${env.UNOROUTER_API_KEY}`,
    "content-type": "application/json",
    accept: "application/json",
  },
  body: JSON.stringify({
    model,
    max_tokens: 40,
    messages: [{ role: "user", content: "Say OK." }],
  }),
});

const raw = await response.text();
console.log(`model=${model} status=${response.status} retry_after=${response.headers.get("retry-after") ?? "-"}`);
console.log(raw.slice(0, 500).replace(/sk-[A-Za-z0-9_-]+/g, "[redacted]"));
