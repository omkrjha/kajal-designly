import { existsSync, readFileSync } from "node:fs";
import { builtInContent, describePage, pagesOf, publicContent, youtubeId } from "@kajal/content";
import { expect, test } from "vitest";

const file = (path: string) => new URL(path, import.meta.url);
const html = readFileSync(file("../index.html"), "utf8");

test("every page gets its own words for Google, without letting them break the page", () => {
  const page = describePage(html, { path: "/work/x", title: 'A "$&" <b>', description: "One & two", picture: "/media/x.webp" }, "https://example.com");
  expect(page).toContain("<title>A &quot;$&amp;&quot; &lt;b&gt;</title>");
  expect(page).toContain('property="og:image" content="https://example.com/media/x.webp"');
  expect(page).toContain('rel="canonical" href="https://example.com/work/x"');
  expect(page).toContain('name="description" content="One &amp; two"');
});

test("no two pages share an address", () => {
  const paths = pagesOf(publicContent(builtInContent)).map(p => p.path);
  expect(new Set(paths).size).toBe(paths.length);
});

test("every picture and film of the built-in content is there", () => {
  const files = JSON.stringify(builtInContent).match(/\/media\/[\w.-]+/g) ?? [];
  expect(files.length).toBeGreaterThan(10);
  for (const name of files) expect(existsSync(file(`../public${name}`)), name).toBe(true);
});

test("all kinds of YouTube links are understood", () => {
  for (const link of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3", "https://youtu.be/dQw4w9WgXcQ?si=a", "https://youtube.com/shorts/dQw4w9WgXcQ", "dQw4w9WgXcQ"]) expect(youtubeId(link)).toBe("dQw4w9WgXcQ");
});
