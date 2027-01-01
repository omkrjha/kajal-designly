import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { type Content, describePage, pagesOf } from "@kajal/content";
import express, { Router } from "express";

/** Serves the built website too, if it is there. Online, Netlify does this, and this address stays a spare one. */
export function website(folder: string, siteUrl: string, readContent: () => Promise<Content>) {
  const router = Router(), page = path.join(folder, "index.html");
  if (!existsSync(page)) return router;
  return router
    .use("/assets", express.static(path.join(folder, "assets"), { immutable: true, maxAge: "1y", fallthrough: false }))
    .use(express.static(folder, { index: false, redirect: false }))
    .get("/{*path}", async (req, res) => {
      const [html, content] = await Promise.all([readFile(page, "utf8"), readContent().catch(() => null)]);
      const words = content && pagesOf(content).find(p => p.path === (req.path.replace(/\/$/, "") || "/"));
      res.set("cache-control", "no-cache").type("html").send(words ? describePage(html, words, siteUrl) : html);
    });
}
