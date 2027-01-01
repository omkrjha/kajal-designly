import { z } from "zod";

const email = z.email("Type your full email address").max(200).transform(text => text.toLowerCase());
const name = z.string().trim().min(1, "Type your name").max(100);

/** What someone sends from the contact form. */
export const messageSchema = z.object({
  name, email,
  text: z.string().trim().min(10, "Write a little more, so Kajal can answer").max(4000),
  /** People can't see this field. Programs that send spam fill it in. */
  website: z.string().max(200).default(""),
});
export type MessageInput = z.input<typeof messageSchema>;
export interface Message { id: string; name: string; email: string; text: string; sentAt: string; read: boolean }

export const orderRequestSchema = z.object({
  /** Made by the browser, so a request that is sent twice makes one order. */
  id: z.uuid(),
  productId: z.string().max(80), name, email,
  /** What the buyer saw. The server works out the real price itself. */
  expectedPrice: z.number().int().min(0),
});
export const findOrderSchema = z.object({ email, code: z.string().trim().toUpperCase().regex(/^KD-[A-Z0-9]{6}$/, "The order number looks like KD-4F7K2M") });

export interface ProductFile { id: string; name: string; size: number }
export interface Order {
  id: string; code: string; productId: string; title: string; price: number; name: string; email: string;
  state: "due" | "paid" | "refunded"; placedAt: string; paymentId: string;
  /** The download link works until then. */
  openUntil: string | null;
  /** What happened to the email with the link. "off" means no email service is connected. */
  mail: "off" | "waiting" | "sent" | "failed";
}
/** What the page after paying needs. */
export interface OrderView { order: Order; files: (ProductFile & { left: number })[]; payOnline: { key: string; gatewayId: string } | null }
/** The key opens the order page. Only the buyer gets it, and a new link has a new key. */
export interface PlacedOrder extends OrderView { key: string }
/** The link is only in the answer if it could not be sent by email. */
export interface NewLink { sent: boolean; link: string | null }
