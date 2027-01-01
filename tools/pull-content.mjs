/**
 * Copies what is on the live website into this project: npm run pull-content
 * Do this before a new build, so that visitors see the newest work even while the server sleeps.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), file = path.join(root, "content/content.json"), folder = path.join(root, "web/public/media");
const site = process.argv[2] ?? parseEnv(await readFile(path.join(root, "web/.env"), "utf8")).VITE_SITE_URL;
const get = async address => {
  const res = await fetch(new URL(address, site), { signal: AbortSignal.timeout(90_000) });
  if (!res.ok || res.headers.get("content-type")?.startsWith("text/html")) throw new Error(`${address} could not be read (${res.status}). Open the website, wait a minute for the server to wake up, and try again.`);
  return res;
};
const ENDINGS = { "image/webp": ".webp", "image/png": ".png", "image/jpeg": ".jpg", "video/mp4": ".mp4" };

const live = await (await get("/api/v1/content")).json(), { contentSchema } = await import("../content/src/schema.ts");
let text = JSON.stringify(contentSchema.parse(live), null, 2);
await mkdir(folder, { recursive: true });
for (const address of new Set(text.match(/\/api\/v1\/pictures\/[a-f0-9]{24}/g) ?? [])) {
  const res = await get(address), name = address.split("/").pop() + ENDINGS[res.headers.get("content-type")];
  await writeFile(path.join(folder, name), Buffer.from(await res.arrayBuffer()));
  text = text.replaceAll(address, `/media/${name}`);
}
const before = JSON.parse(await readFile(file, "utf8"));
await writeFile(file, text + "\n");
// Hidden things are not public, so they are not in the copy. They stay safe in the database.
const count = c => `${c.works.length} pieces of work, ${c.videos.length} videos, ${c.products.length} products, ${c.notes.length} notes`;
console.log(`content/content.json now has ${count(live)}.\nBefore, it had ${count(before)}.`);
