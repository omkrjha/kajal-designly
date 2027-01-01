import { pipeline } from "node:stream/promises";
import { findOrderSchema, orderRequestSchema } from "@kajal/content";
import express, { type RequestHandler, Router } from "express";
import { z } from "zod";
import { parse } from "../../../shared/http.ts";
import type { OrderService } from "../application/orderService.ts";

const idSchema = z.uuid("This is not an order.");
const paidSchema = z.object({ paymentId: z.string().max(100), signature: z.string().max(200) });
const keySchema = z.string("This link is not complete. Open it from your email.").max(100);
const fileSchema = z.string().regex(/^[a-f0-9]{24}$/, "This is not a file.");

export function orderRoutes(orders: OrderService, ownerOnly: RequestHandler, limits: { place: RequestHandler; find: RequestHandler }) {
  const id = (input: unknown) => parse(idSchema, input), key = (input: unknown) => parse(keySchema, input);
  return Router()
    .post("/", limits.place, async (req, res) => { res.status(201).json(await orders.place(parse(orderRequestSchema, req.body))); })
    .post("/find", limits.find, async (req, res) => { const { email, code } = parse(findOrderSchema, req.body); res.json(await orders.lookUp(email, code)); })
    .get("/", ownerOnly, async (_req, res) => { res.json(await orders.latest()); })
    .get("/:id", async (req, res) => { res.json(await orders.see(id(req.params.id), key(req.query.key))); })
    .post("/:id/paid", async (req, res) => { const { paymentId, signature } = parse(paidSchema, req.body); res.json(await orders.confirm(id(req.params.id), key(req.query.key), paymentId, signature)); })
    .get("/:id/files/:fileId", async (req, res) => {
      const { name, size, data } = await orders.download(id(req.params.id), key(req.query.key), parse(fileSchema, req.params.fileId));
      res.attachment(name).set("content-length", String(size));
      // A browser that stops halfway is not a problem of the server
      await pipeline(data, res).catch(() => res.destroy());
    })
    .post("/:id/refund", ownerOnly, async (req, res) => { await orders.refund(id(req.params.id)); res.json({ ok: true }); })
    .post("/:id/send-again", ownerOnly, async (req, res) => { res.json(await orders.sendAgain(id(req.params.id))); });
}

/** Messages from Razorpay. The signature covers the exact bytes, so this comes before anything that reads JSON. */
export const gatewayRoutes = (orders: OrderService) =>
  Router().post("/razorpay", express.raw({ type: "application/json", limit: "1mb" }), async (req, res) => {
    if (Buffer.isBuffer(req.body)) await orders.hearFromGateway(req.body, req.get("x-razorpay-signature") ?? "");
    res.json({ ok: true });
  });
