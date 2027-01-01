import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { Readable } from "node:stream";
import type { NewLink, OrderView, PlacedOrder, Product } from "@kajal/content";
import type { z } from "zod";
import type { orderRequestSchema } from "@kajal/content";
import { AppError, notFound } from "../../../shared/errors.ts";
import type { ContentService } from "../../content/application/contentService.ts";
import { signZip } from "../../files/application/signZip.ts";
import type { FileRepository } from "../../files/domain/file.ts";
import type { PostOffice } from "../../mail/application/postOffice.ts";
import type { OrderRepository, PaymentGateway, StoredOrder } from "../domain/order.ts";

/** Enough for a few computers, too few to pass the link around. A new link doesn't start the count again; the owner can. */
export const DOWNLOADS = 5;
/** How long a download link works. */
export const LINK_HOURS = 72;
/** A browser that lost the connection may ask for its order again for this long. */
const REPEAT_MS = 15 * 60 * 1000;
const makeKey = () => randomBytes(24).toString("base64url");
const linkEnd = () => new Date(Date.now() + LINK_HOURS * 60 * 60 * 1000).toISOString();
const fits = (key: string, given: string) => { const a = Buffer.from(key), b = Buffer.from(given); return a.length === b.length && timingSafeEqual(a, b); };
// Without letters and numbers that look alike
const SIGNS = "23456789ACDEFGHJKMNPQRTUVWXYZ";
const makeCode = () => `KD-${Array.from({ length: 6 }, () => SIGNS[randomInt(SIGNS.length)]).join("")}`;

export type OrderService = ReturnType<typeof createOrderService>;
interface Parts { orders: OrderRepository; files: FileRepository; content: ContentService; gateway: PaymentGateway | null; post: PostOffice | null; siteUrl: string }

export function createOrderService({ orders, files, content, gateway, post, siteUrl }: Parts) {
  async function find(id: string): Promise<StoredOrder> {
    const order = await orders.find(id);
    if (!order) throw notFound("order");
    return order;
  }

  /** Lets in only someone with the newest link, while it works. */
  async function openWith(id: string, key: string): Promise<StoredOrder> {
    const order = await find(id);
    if (!fits(order.key, key) || (order.state === "paid" && (!order.openUntil || Date.parse(order.openUntil) < Date.now()))) throw new AppError(410, "This link doesn’t work any more. Ask for a new one below.");
    return order;
  }

  const linkOf = (order: StoredOrder) => `${siteUrl}/orders/${order.id}#${order.key}`;

  /** Returns false if the email could not be sent. The owner sees that next to the order. */
  async function mailLink(order: StoredOrder): Promise<boolean> {
    if (!post || !order.openUntil) return false;
    // A new link has a new key, so its email is never mistaken for the one before
    const sent = await post.downloadLink(order, linkOf(order), order.openUntil, DOWNLOADS, `link-${order.id}-${order.key.slice(0, 8)}`).then(() => true, (error: unknown) => { console.error(`The link for order ${order.code} was not sent:`, error); return false; });
    await orders.setMail(order.id, sent ? "sent" : "failed");
    return sent;
  }

  /** Runs once per order, and in the background: the buyer's page doesn't wait for the emails. */
  function tellAbout(id: string): void {
    if (!post) return;
    void (async () => {
      const order = await find(id);
      await Promise.all([mailLink(order), post.newOrder(order)]);
    })().catch((error: unknown) => { console.error("An email about an order was not sent:", error); });
  }

  async function markPaid(id: string, paymentId: string): Promise<void> {
    // The browser and Razorpay both report a payment. Only the first one changes the order.
    if (await orders.setState(id, "due", "paid", { paymentId, openUntil: linkEnd() })) tellAbout(id);
  }

  async function newLink(id: string, forgetDownloads: boolean): Promise<NewLink> {
    const order = await orders.renew(id, { key: makeKey(), openUntil: linkEnd() }, forgetDownloads);
    if (!order) throw new AppError(409, "Only a paid order has a download link.");
    const sent = await mailLink(order);
    return { sent, link: sent ? null : linkOf(order) };
  }

  async function productToSell(id: string): Promise<Product> {
    const product = (await content.readPublic()).products.find(p => p.id === id);
    if (!product) throw notFound("product");
    if (product.state !== "sale" || product.elsewhere) throw new AppError(409, "This product isn’t for sale here right now.");
    return product;
  }

  async function view(order: StoredOrder): Promise<OrderView> {
    const { gatewayId, downloads, key: _key, ...shown } = order;
    void _key;
    const list = order.state === "paid" ? await files.list(order.productId) : [];
    return {
      order: shown,
      files: list.map(file => ({ ...file, left: Math.max(0, DOWNLOADS - (downloads[file.id] ?? 0)) })),
      payOnline: order.state === "due" && gateway && gatewayId ? { key: gateway.publicKey, gatewayId } : null,
    };
  }

  /** Goes into every ZIP. A name in the files keeps more people from sharing them than any lock. */
  const ownersNote = (order: StoredOrder) => [
    `This copy of ${order.title} belongs to ${order.name.replace(/\s+/g, " ")}.`, `Order ${order.code}, ${order.placedAt.slice(0, 10)}`,
    `Please don't share or sell these files. What you may do with them: ${siteUrl}/licence`, "",
  ].join("\r\n");

  return {
    latest: async () => (await orders.latest(500)).map(({ gatewayId: _gateway, key: _key, downloads, ...order }) => { void _gateway; void _key; return { ...order, downloads: Object.values(downloads).reduce((a, b) => a + b, 0) }; }),

    async place(request: z.output<typeof orderRequestSchema>): Promise<PlacedOrder> {
      // The browser sends the same id again after a lost connection. Later, only the link opens the order.
      const repeat = async (order: StoredOrder): Promise<PlacedOrder> => {
        if (order.email !== request.email || Date.parse(order.placedAt) + REPEAT_MS < Date.now()) throw new AppError(409, "This order was already placed. Reload the page to order again.");
        return { ...await view(order), key: order.key };
      };
      const before = await orders.find(request.id);
      if (before) return repeat(before);

      const product = await productToSell(request.productId);
      if (product.price !== request.expectedPrice) throw new AppError(409, "The price changed since you opened this page. Reload it to see the new price.");
      // Nobody should pay for a page without files
      if ((await files.list(product.id)).length === 0) throw new AppError(409, "The files of this product aren’t ready yet. Try again later.");
      if (product.price > 0 && !gateway) throw new AppError(503, "Online payment isn’t switched on yet. Write to Kajal through the contact form.");

      for (let attempt = 0; attempt < 5; attempt++) {
        const code = makeCode();
        const order: StoredOrder = {
          id: request.id, code, productId: product.id, title: product.title, price: product.price, name: request.name, email: request.email,
          state: product.price === 0 ? "paid" : "due", placedAt: new Date().toISOString(), paymentId: "",
          gatewayId: product.price > 0 && gateway ? await gateway.start({ code, price: product.price }) : null, downloads: {},
          key: makeKey(), openUntil: product.price === 0 ? linkEnd() : null, mail: post ? "waiting" : "off",
        };
        if (await orders.add(order)) { if (order.state === "paid") tellAbout(order.id); return { ...await view(order), key: order.key }; }
        // The same request arrived twice at the same moment, or, very rarely, the number is taken
        const other = await orders.find(request.id);
        if (other) return repeat(other);
      }
      throw new AppError(500, "The order could not be made. Nothing was charged. Try again.");
    },

    see: async (id: string, key: string) => view(await openWith(id, key)),

    async confirm(id: string, key: string, paymentId: string, signature: string): Promise<OrderView> {
      const order = await openWith(id, key);
      if (order.state === "due") {
        if (!gateway || !order.gatewayId || !await gateway.confirm(order.gatewayId, paymentId, signature, order.price)) throw new AppError(402, `The payment could not be confirmed. If money left your account, write to Kajal with order number ${order.code}.`);
        await markPaid(id, paymentId);
      }
      return view(await find(id));
    },
    /** Razorpay also tells the server itself, in case the buyer closed the page right after paying. */
    async hearFromGateway(body: Buffer, signature: string): Promise<void> {
      const message = gateway?.readMessage(body, signature);
      const order = message && await orders.findByGatewayId(message.gatewayId);
      if (order) await markPaid(order.id, message.paymentId);
    },

    /** For a link that is lost or has run out. The new one goes to the buyer's inbox, so a friend with the order number can't get it. */
    async lookUp(email: string, code: string): Promise<NewLink> {
      const order = await orders.findPaid(email, code);
      if (!order) throw new AppError(404, "There is no paid order with this email address and number. Check both, or write to Kajal.");
      if (!post) return newLink(order.id, false);
      const { sent } = await newLink(order.id, false);
      if (!sent) throw new AppError(502, `The email could not be sent. Try again later, or write to Kajal with order number ${order.code}.`);
      return { sent, link: null };
    },

    async download(id: string, key: string, fileId: string): Promise<{ name: string; size: number; data: Readable }> {
      const order = await openWith(id, key);
      if (order.state !== "paid") throw new AppError(403, "These files are only for paid orders.");
      const found = await files.open(order.productId, fileId);
      if (!found) throw notFound("file");
      if (!await orders.countDownload(id, fileId, DOWNLOADS)) throw new AppError(403, `This file was downloaded ${DOWNLOADS} times. Write to Kajal with order number ${order.code} to get it again.`);
      const { file, read } = found;
      const signed = /\.zip$/i.test(file.name) ? await signZip(file.size, read, "Your copy.txt", ownersNote(order)) : null;
      return { name: file.name, ...(signed ?? { size: file.size, data: read(0, file.size) }) };
    },

    /** For the owner, after paying the money back in the Razorpay dashboard. */
    async refund(id: string): Promise<void> { if (!await orders.setState(id, "paid", "refunded")) throw new AppError(409, "Only a paid order can be refunded."); },
    /** For a buyer who needs help: a new link by email, and the count of downloads starts again. */
    sendAgain: (id: string) => newLink(id, true),
  };
}
