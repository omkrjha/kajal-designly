import type { OrderView } from "@kajal/content";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { useContent } from "@/features/content/contentStore";
import { RequestError, problemsOf, request } from "@/shared/requests";
import { API } from "@/shared/settings";
import { Problems } from "@/shared/ui";
import { useTitle } from "@/shared/useTitle";
import { FindOrderForm } from "./FindOrderForm";
import { openPayment } from "./payOnline";

export const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** Where someone pays, and then downloads. The key is behind the # of the address, which browsers never send to a server by themselves. */
export function OrderPage() {
  const { id = "" } = useParams(), { hash } = useLocation();
  // Another link starts a new page, so nothing of the old one stays behind
  return <OpenOrder key={id + hash} id={id} />;
}

function OpenOrder({ id }: { id: string }) {
  const { site } = useContent(), location = useLocation(), key = `key=${encodeURIComponent(location.hash.slice(1))}`;
  const [view, setView] = useState<OrderView | null>(null), [problems, setProblems] = useState<string[]>([]), [busy, setBusy] = useState(false), [closed, setClosed] = useState(false);
  const wantsToPay = useRef((location.state as { pay?: boolean } | null)?.pay === true);
  useTitle(`Your order, ${site.name}`);

  const pay = useCallback(async (due: OrderView) => {
    setBusy(true); setProblems([]);
    try {
      const paid = await openPayment(due, site.name);
      if (paid) setView(await request<OrderView>(`${API}/orders/${due.order.id}/paid?${key}`, { method: "POST", json: paid }));
    } catch (error) { setProblems(error instanceof RequestError ? error.problems : ["The payment window didn’t open. Check your internet connection, or switch off your ad blocker for this page, and try again."]); }
    setBusy(false);
  }, [site.name, key]);

  useEffect(() => {
    let current = true;
    request<OrderView>(`${API}/orders/${encodeURIComponent(id)}?${key}`).then(found => {
      if (!current) return;
      setView(found);
      if (wantsToPay.current && found.payOnline) { wantsToPay.current = false; void pay(found); }
    }, (error: unknown) => { if (current) { setProblems(problemsOf(error)); setClosed(error instanceof RequestError && error.status === 410); } });
    return () => { current = false; };
  }, [id, key, pay]);

  const state = view?.order.state;
  return (
    <div className="wrap min-h-[80svh] pt-28 pb-24 lg:pt-36">
      <div className="max-w-[44rem]">
        <h1 className="text-title">{state === "paid" ? "Your files are ready" : state === "refunded" ? "This order was refunded" : state === "due" ? "Almost there" : closed ? "This link has run out" : "Your order"}</h1>
        {view && <p className="mt-4 text-lg">{view.order.title}, order number <strong className="select-all">{view.order.code}</strong></p>}
        {closed ? <div className="mt-6"><p className="mb-6 text-lg">A download link works for a few days. Get a new one here; it costs nothing.</p><FindOrderForm /></div> : <div className="mt-6 empty:hidden"><Problems list={problems} /></div>}
        {view && state === "paid" && (
          <>
            <ul className="mt-8 space-y-3">
              {view.files.map(f => (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 rounded-k bg-mist p-4">
                  <span className="min-w-0"><strong className="break-words">{f.name}</strong><span className="block text-soft">{fileSize(f.size)}, {f.left} {f.left === 1 ? "download" : "downloads"} left</span></span>
                  {f.left > 0 ? <a href={`${API}/orders/${view.order.id}/files/${f.id}?${key}`} download className="button">Download</a> : <span>No downloads left. <Link to="/contact" className="link">Write to me</Link></span>}
                </li>
              ))}
            </ul>
            <p className="mt-8 text-lg">{view.order.mail === "off" ? "Save the address of this page." : <>The link to this page is also on its way to <strong>{view.order.email}</strong>.</>}{view.order.openUntil && ` It works until ${new Date(view.order.openUntil).toLocaleString("en-IN", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}.`}</p>
            <p className="mt-3 text-lg">Need it later? With your email address and order number you can <Link to="/orders" className="link">get a new link</Link>.</p>
          </>
        )}
        {view?.payOnline && <div className="mt-8"><p className="mb-5 text-lg">Nothing has been charged yet. Your files appear here as soon as the payment is through.</p><button type="button" className="button" disabled={busy} onClick={() => void pay(view)}>{busy ? "The payment window is open" : `Pay ₹${view.order.price.toLocaleString("en-IN")}`}</button></div>}
      </div>
    </div>
  );
}
