import type { OrderView } from "@kajal/content";

interface Paid { razorpay_payment_id: string; razorpay_signature: string }
declare global { interface Window { Razorpay?: new (options: Record<string, unknown>) => { open(): void } } }

const ADDRESS = "https://checkout.razorpay.com/v1/checkout.js";

/** Loaded only when someone pays, so nobody else's visit is shared with the payment company. */
function loadWindow(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = Object.assign(document.createElement("script"), { src: ADDRESS, onload: () => resolve(), onerror: () => { script.remove(); reject(new Error("The payment window did not load")); } });
    document.head.append(script);
  });
}

/** Opens the payment window. Returns null if the buyer closed it. Only the server decides whether the payment is real. */
export async function openPayment({ order, payOnline }: OrderView, seller: string): Promise<{ paymentId: string; signature: string } | null> {
  if (!payOnline) return null;
  await loadWindow();
  return new Promise(resolve => {
    new window.Razorpay!({
      key: payOnline.key, order_id: payOnline.gatewayId, name: seller, description: order.title, amount: order.price * 100, currency: "INR", theme: { color: "#383e9e" },
      prefill: { name: order.name, email: order.email },
      handler: (paid: Paid) => resolve({ paymentId: paid.razorpay_payment_id, signature: paid.razorpay_signature }),
      modal: { ondismiss: () => resolve(null) },
    }).open();
  });
}
