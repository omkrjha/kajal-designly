import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { builtInContent, describePage, pagesOf, publicContent } from "@kajal/content";
import type { Plugin } from "vite";

/** Writes one HTML file per page with its own title, description and picture, for Google and WhatsApp, and a sitemap. */
export function pagesPlugin(siteUrl: string): Plugin {
  const pages = pagesOf(publicContent(builtInContent));
  let outDir = "dist";
  return {
    name: "kajal-pages",
    configResolved(config) { outDir = path.resolve(config.root, config.build.outDir); },
    transformIndexHtml: html => describePage(html, pages[0]!, siteUrl),
    writeBundle: {
      sequential: true, order: "post",
      async handler() {
        const html = await readFile(path.join(outDir, "index.html"), "utf8");
        for (const page of pages.slice(1)) {
          const file = path.join(outDir, `${page.path}.html`);
          await mkdir(path.dirname(file), { recursive: true });
          await writeFile(file, describePage(html, page, siteUrl));
        }
        const addresses = pages.map(p => `  <url><loc>${siteUrl}${p.path}</loc></url>`).join("\n");
        await writeFile(path.join(outDir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${addresses}\n</urlset>\n`);
        await writeFile(path.join(outDir, "robots.txt"), `User-agent: *\nDisallow: /manage\nDisallow: /orders\n\nSitemap: ${siteUrl}/sitemap.xml\n`);
      },
    },
  };
}
