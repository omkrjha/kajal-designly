import type { Order } from "@kajal/content";

/** What the server knows about an order on top of what the buyer may see. */
export interface StoredOrder extends Order { /** The id of this order at the payment company. */ gatewayId: string | null; /** How often each file was downloaded. */ downloads: Record<string, number>; /** Opens the download page. It changes with every new link, so an old one stops working. */ key: string }

export interface OrderRepository {
  find(id: string): Promise<StoredOrder | null>;
  findByGatewayId(gatewayId: string): Promise<StoredOrder | null>;
  findPaid(email: string, code: string): Promise<StoredOrder | null>;
  /** Returns false if this order, or this order number, is stored already. */
  add(order: StoredOrder): Promise<boolean>;
  /** Newest first. */
  latest(limit: number): Promise<StoredOrder[]>;
  /** Changes the state only if it still is `from`. */
  setState(id: string, from: Order["state"], to: Order["state"], more?: Partial<Pick<StoredOrder, "paymentId" | "openUntil">>): Promise<boolean>;
  setMail(id: string, mail: Order["mail"]): Promise<void>;
  /** Gives a paid order a new link. The old one stops working. Returns null if there is no such paid order. */
  renew(id: string, link: Pick<StoredOrder, "key" | "openUntil">, forgetDownloads: boolean): Promise<StoredOrder | null>;
  /** Counts one download. Returns false if the limit is reached. */
  countDownload(id: string, fileId: string, most: number): Promise<boolean>;
}

/** A company that takes payments. To use another one, write one more of these. */
export interface PaymentGateway {
  /** The public half of the key. The browser needs it to open the payment window. */
  publicKey: string;
  start(order: Pick<Order, "code" | "price">): Promise<string>;
  /** Checks that the payment window told the truth, and collects the money if that hasn't happened yet. Returns false if it is not a real payment. */
  confirm(gatewayId: string, paymentId: string, signature: string, price: number): Promise<boolean>;
  /** Reads a message the company sends to the server by itself. Returns null if it is fake, or about something else. */
  readMessage(body: Buffer, signature: string): { gatewayId: string; paymentId: string } | null;
}
