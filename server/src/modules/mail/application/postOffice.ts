import type { MessageInput, Order } from "@kajal/content";
import { rupees } from "@kajal/content";
import type { ContentService } from "../../content/application/contentService.ts";
import type { Mailer } from "../domain/mailer.ts";

export type PostOffice = ReturnType<typeof createPostOffice>;
interface Parts { mailer: Mailer; content: ContentService; siteUrl: string; ownerEmail: string }

const time = (date: string) => `${new Date(date).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })} (India)`;

/** Every email this website sends. */
export function createPostOffice({ mailer, content, siteUrl, ownerEmail }: Parts) {
  return {
    /** Doesn't contain the buyer's name, so nobody can use the shop to send their own words to strangers. */
    async downloadLink(order: Order, link: string, until: string, downloads: number, letterId: string) {
      const { site } = await content.readPublic();
      await mailer.send({
        id: letterId, to: order.email, subject: `Your download: ${order.title}`, ...(site.email && { replyTo: site.email }),
        text: [
          `Thank you for getting ${order.title}. Your files are ready.`,
          `The link works until ${time(until)}, and each file can be downloaded ${downloads} times. It is made for you, so please don’t pass it on.`,
          `Your order number is ${order.code}. If the link has run out, ask for a new one at ${siteUrl}/orders with this number and your email address.`,
          `Something wrong? Write to ${site.name} at ${siteUrl}/contact.`,
        ],
        button: { text: "Download your files", link },
      });
    },
    newOrder: (order: Order) => mailer.send({
      id: `owner-order-${order.id}`, to: ownerEmail, subject: `New order: ${order.title}, ${rupees(order.price)}`,
      text: [`${order.name} (${order.email}) got ${order.title} for ${rupees(order.price)}.`, `Order number ${order.code}.`],
      button: { text: "See all orders", link: `${siteUrl}/manage` },
    }),
    newMessage: (message: Pick<MessageInput, "name" | "email" | "text">, id: string) => mailer.send({
      id: `owner-message-${id}`, to: ownerEmail, replyTo: message.email, subject: `New message from ${message.name}`,
      text: [message.text, `From ${message.name} (${message.email}). Answer this email to write back.`],
    }),
  };
}
