import { messageSchema } from "@kajal/content";
import { type RequestHandler, Router } from "express";
import { z } from "zod";
import { notFound } from "../../../shared/errors.ts";
import { parse } from "../../../shared/http.ts";
import type { PostOffice } from "../../mail/application/postOffice.ts";
import type { MessageRepository } from "../domain/message.ts";

const idSchema = z.string().regex(/^[a-f0-9]{24}$/, "This is not a message.");

export const messageRoutes = (messages: MessageRepository, ownerOnly: RequestHandler, slowDown: RequestHandler, post: PostOffice | null) => Router()
  .post("/", slowDown, async (req, res) => {
    const { website, ...message } = parse(messageSchema, req.body);
    // Spam gets the same answer, so it learns nothing
    if (!website) {
      const id = await messages.add(message);
      // The message is safe in the database, so the visitor doesn't wait for the email
      void post?.newMessage(message, id).catch((error: unknown) => { console.error("The email about a message was not sent:", error); });
    }
    res.status(201).json({ ok: true });
  })
  .get("/", ownerOnly, async (_req, res) => { res.json(await messages.latest(500)); })
  .put("/:id", ownerOnly, async (req, res) => {
    if (!await messages.setRead(parse(idSchema, req.params.id), parse(z.object({ read: z.boolean() }), req.body).read)) throw notFound("message");
    res.json({ ok: true });
  })
  .delete("/:id", ownerOnly, async (req, res) => {
    if (!await messages.remove(parse(idSchema, req.params.id))) throw notFound("message");
    res.status(204).end();
  });
