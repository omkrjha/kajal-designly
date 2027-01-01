import { contentSchema } from "@kajal/content";
import { type RequestHandler, Router } from "express";
import { z } from "zod";
import { parse } from "../../../shared/http.ts";
import type { ContentService } from "../application/contentService.ts";

const revisionSchema = z.object({ revision: z.number().int().min(1) });

export const contentRoutes = (content: ContentService, ownerOnly: RequestHandler) => Router()
  .get("/", async (_req, res) => { res.json(await content.readPublic()); })
  .get("/all", ownerOnly, async (_req, res) => { res.json(await content.read()); })
  .put("/", ownerOnly, async (req, res) => {
    const { revision } = parse(revisionSchema, req.body);
    res.json({ revision: await content.save(revision, parse(contentSchema, (req.body as { content?: unknown }).content)) });
  });
