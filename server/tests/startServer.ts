/** The whole server for the tests, with a real database and a stand-in for Razorpay. Every test starts with it empty. */
import { createHmac } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { builtInContent, type Content } from "@kajal/content";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import { afterAll, beforeAll, beforeEach } from "vitest";
import { createApp } from "../src/app.ts";
import { createMongoAccountRepository } from "../src/modules/accounts/infrastructure/mongoAccountRepository.ts";
import { createMongoSessionRepository } from "../src/modules/accounts/infrastructure/mongoSessionRepository.ts";
import { createMongoContentRepository } from "../src/modules/content/infrastructure/mongoContentRepository.ts";
import { createGridFileRepository } from "../src/modules/files/infrastructure/gridFileRepository.ts";
import { createMongoMessageRepository } from "../src/modules/messages/infrastructure/mongoMessageRepository.ts";
import { createMongoOrderRepository } from "../src/modules/orders/infrastructure/mongoOrderRepository.ts";
import { createResend } from "../src/modules/mail/infrastructure/resend.ts";
import { createRazorpay } from "../src/modules/orders/payments/razorpay.ts";
import { createMongoPictureRepository } from "../src/modules/pictures/infrastructure/mongoPictureRepository.ts";

export const owner = { email: "owner@example.com", password: "the owner password" };
export const KEY = "test key", HOOK = "test hook";
export const bank = { orders: [] as { amount: number; receipt: string }[], status: "captured", captured: 0 };
/** What the stand-in for Resend received, and how it answers. */
export const post = { letters: [] as { to: string[]; subject: string; text: string; html: string; reply_to?: string; id: string }[], status: 200 };
export let service: ReturnType<typeof createApp>["accounts"], base: string;
let db: mongoose.Connection, database: MongoMemoryServer, server: Server, razorpay: Server, resend: Server;
/** The database itself, to change what the API doesn't. */
export const connection = () => db;
const portOf = (s: Server) => (s.address() as AddressInfo).port;

beforeAll(async () => {
  database = await MongoMemoryServer.create();
  db = await mongoose.createConnection(database.getUri()).asPromise();
  razorpay = createServer(async (req, res) => {
    let body = ""; for await (const part of req) body += String(part);
    res.setHeader("content-type", "application/json");
    if (req.url === "/v1/orders") { bank.orders.push(JSON.parse(body)); return res.end(JSON.stringify({ id: `order_${bank.orders.length}` })); }
    if (req.url?.endsWith("/capture")) { bank.captured += JSON.parse(body).amount; return res.end('{"status":"captured"}'); }
    res.end(JSON.stringify({ status: bank.status }));
  }).listen(0);
  await new Promise(resolve => razorpay.once("listening", resolve));
  resend = createServer(async (req, res) => {
    let body = ""; for await (const part of req) body += String(part);
    if (post.status === 200) post.letters.push({ ...JSON.parse(body), id: req.headers["idempotency-key"] });
    res.writeHead(post.status).end("{}");
  }).listen(0);
  await new Promise(resolve => resend.once("listening", resolve));
}, 120_000);
afterAll(async () => { razorpay?.close(); resend?.close(); await db?.close(); await database?.stop(); });

beforeEach(async () => {
  await db.dropDatabase(); db.deleteModel(/.*/);
  Object.assign(bank, { orders: [], status: "captured", captured: 0 });
  Object.assign(post, { letters: [], status: 200 });
  const created = createApp({
    repositories: {
      content: createMongoContentRepository(db), pictures: createMongoPictureRepository(db), files: createGridFileRepository(db),
      messages: createMongoMessageRepository(db), orders: createMongoOrderRepository(db),
      accounts: createMongoAccountRepository(db), sessions: createMongoSessionRepository(db),
    },
    first: builtInContent, websiteFolder: "/does-not-exist", siteUrl: "https://kajal.example",
    mail: { mailer: createResend({ apiKey: "re_test", from: "Kajal <hello@kajal.example>", address: `http://localhost:${portOf(resend)}`, pauses: [10] }), ownerEmail: owner.email },
    gateway: createRazorpay({ keyId: "rzp_test", keySecret: KEY, webhookSecret: HOOK, address: `http://localhost:${portOf(razorpay)}` }),
  });
  service = created.accounts;
  await service.prepareOwner(owner.email, owner.password);
  server = created.app.listen(0);
  await new Promise(resolve => server.once("listening", resolve));
  base = `http://localhost:${portOf(server)}/api/v1`;
  return () => new Promise<void>(resolve => { server.closeAllConnections(); server.close(() => resolve()); });
});

export const sign = (text: string, secret: string) => createHmac("sha256", secret).update(text).digest("hex");
export const send = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  fetch(base + path, { method, headers: { "content-type": "application/json", ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ask = async <T = any>(method: string, path: string, body?: unknown, headers?: Record<string, string>) => {
  const res = await send(method, path, body, headers);
  return { status: res.status, body: (res.status === 204 ? null : await res.json()) as T };
};
export async function signIn() {
  const res = await send("POST", "/session", owner);
  return { cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "" };
}
export async function change(cookie: Record<string, string>, edit: (content: Content) => void) {
  const { body } = await ask<{ revision: number; content: Content }>("GET", "/content/all", undefined, cookie);
  edit(body.content);
  return ask("PUT", "/content", body, cookie);
}
/** Puts the first product on sale, with one file. */
export async function openShop(price = 299) {
  const cookie = await signIn(), product = builtInContent.products[0]!;
  await change(cookie, c => { Object.assign(c.products[0]!, { state: "sale", price }); });
  await fetch(`${base}/products/${product.id}/files?name=kit.zip`, { method: "POST", headers: { ...cookie, "content-type": "application/zip" }, body: "the kit" });
  return { cookie, product };
}
export const buy = (productId: string, expectedPrice: number, id = crypto.randomUUID()) => ask("POST", "/orders", { id, productId, name: "Asha", email: "Asha@Example.com", expectedPrice });
