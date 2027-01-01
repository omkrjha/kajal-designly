import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { AppError } from "../../../shared/errors.ts";
import type { PaymentGateway } from "../domain/order.ts";

export interface RazorpaySettings { keyId: string; keySecret: string; webhookSecret: string; /** Tests use their own. */ address?: string }

const messageSchema = z.object({
  event: z.enum(["order.paid", "payment.captured"]),
  payload: z.object({ payment: z.object({ entity: z.object({ id: z.string(), order_id: z.string() }) }) }),
});

/** https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/ */
export function createRazorpay({ keyId, keySecret, webhookSecret, address = "https://api.razorpay.com" }: RazorpaySettings): PaymentGateway {
  async function call<T>(path: string, schema: z.ZodType<T>, body?: unknown): Promise<T> {
    const res = await fetch(`${address}/v1${path}`, {
      method: body ? "POST" : "GET", signal: AbortSignal.timeout(15_000),
      headers: { authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`, "content-type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }).catch(() => null);
    const answer: unknown = await res?.json().catch(() => null);
    if (!res?.ok) {
      console.error("Razorpay refused a request:", res?.status, JSON.stringify(answer));
      throw new AppError(502, "Online payment is not working right now. Try again later. Nothing was charged.");
    }
    return schema.parse(answer);
  }
  const signed = (text: string | Buffer, secret: string, signature: string) => {
    const wanted = Buffer.from(createHmac("sha256", secret).update(text).digest("hex")), given = Buffer.from(signature);
    return wanted.length === given.length && timingSafeEqual(wanted, given);
  };

  return {
    publicKey: keyId,
    // Razorpay counts in paise
    async start(order) { return (await call("/orders", z.object({ id: z.string() }), { amount: order.price * 100, currency: "INR", receipt: order.code })).id; },
    async confirm(gatewayId, paymentId, signature, price) {
      if (!/^pay_\w+$/.test(paymentId) || !signed(`${gatewayId}|${paymentId}`, keySecret, signature)) return false;
      const status = z.object({ status: z.string() });
      const payment = await call(`/payments/${paymentId}`, status);
      // Money that is only reserved goes back to the customer after a few days, so collect it now
      const { status: now } = payment.status === "authorized" ? await call(`/payments/${paymentId}/capture`, status, { amount: price * 100, currency: "INR" }) : payment;
      return now === "captured";
    },
    readMessage(body, signature) {
      if (!webhookSecret || !signed(body, webhookSecret, signature)) return null;
      const result = messageSchema.safeParse(JSON.parse(body.toString("utf8")));
      if (!result.success) return null;
      const { id, order_id } = result.data.payload.payment.entity;
      return { gatewayId: order_id, paymentId: id };
    },
  };
}
