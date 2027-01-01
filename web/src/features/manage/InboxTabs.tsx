import { type Message, rupees } from "@kajal/content";
import { useCallback, useEffect, useState } from "react";
import { problemsOf } from "@/shared/requests";
import { Problems } from "@/shared/ui";
import { api, type OrderRow } from "./api";

const time = (date: string) => new Date(date).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** Loads a list from the server, and again after every change. */
function useList<T>(load: () => Promise<T[]>) {
  const [list, setList] = useState<T[] | null>(null), [problems, setProblems] = useState<string[]>([]);
  const refresh = useCallback(() => load().then(setList, (error: unknown) => setProblems(problemsOf(error))), [load]);
  useEffect(() => { void refresh(); }, [refresh]);
  const act = async (work: () => Promise<unknown>) => { setProblems([]); try { await work(); } catch (error) { setProblems(problemsOf(error)); } await refresh(); };
  return { list, problems, act };
}

export function MessagesTab({ onUnread }: { onUnread(count: number): void }) {
  const { list, problems, act } = useList<Message>(api.messages);
  const unread = list?.filter(m => !m.read).length;
  useEffect(() => { if (unread !== undefined) onUnread(unread); }, [unread, onUnread]);
  return (
    <div className="space-y-4">
      <Problems list={problems} />
      {list?.length === 0 && <p className="text-lg">No messages yet. What people write in the contact form appears here.</p>}
      {list?.map(m => (
        <article key={m.id} className={`rounded-k border-2 bg-white p-5 ${m.read ? "border-ink/15" : "border-blue"}`}>
          <h3 className="text-xl">{m.name}{!m.read && <span className="ml-3 rounded-full bg-sun px-3 py-1 text-base">New</span>}</h3>
          <p className="text-soft">{time(m.sentAt)}</p>
          <p className="my-4 break-words whitespace-pre-line">{m.text}</p>
          <div className="flex flex-wrap gap-2">
            <a className="button-plain" href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Your message to Kajal Designly")}`}>Answer {m.email}</a>
            <button type="button" className="button-plain" onClick={() => void act(() => api.markMessage(m.id, !m.read))}>{m.read ? "Mark as new" : "Mark as read"}</button>
            <button type="button" className="button-plain" onClick={() => { if (confirm(`Delete the message from ${m.name}?`)) void act(() => api.removeMessage(m.id)); }}>Delete</button>
          </div>
        </article>
      ))}
    </div>
  );
}

const MAIL = { off: "", waiting: " The email with the link has not been sent yet.", sent: " The link was sent by email.", failed: " The email could not be sent. Send a new link, or check the email address." } as const;
const ORDER_STATES = { due: "Not paid", paid: "Paid", refunded: "Refunded" } as const;

export function OrdersTab() {
  const { list, problems, act } = useList<OrderRow>(api.orders);
  const [fresh, setFresh] = useState<{ id: string; link: string } | null>(null);
  const sendAgain = (o: OrderRow) => act(async () => { const { link } = await api.sendAgain(o.id); setFresh(link ? { id: o.id, link: new URL(link, location.origin).href } : null); });
  const paid = list?.filter(o => o.state === "paid") ?? [];
  return (
    <div className="space-y-4">
      <Problems list={problems} />
      {list?.length === 0 && <p className="text-lg">No orders yet.</p>}
      {paid.length > 0 && <p className="text-lg"><strong>{paid.length}</strong> paid {paid.length === 1 ? "order" : "orders"}, <strong>{`₹${paid.reduce((sum, o) => sum + o.price, 0).toLocaleString("en-IN")}`}</strong> in total</p>}
      {list?.map(o => (
        <article key={o.id} className="rounded-k border-2 border-ink/15 bg-white p-5">
          <h3 className="text-xl">{o.title}, {rupees(o.price)}</h3>
          <p>{ORDER_STATES[o.state]}. {o.name}, <a className="link" href={`mailto:${encodeURIComponent(o.email)}`}>{o.email}</a>.{o.state === "paid" && MAIL[o.mail]}</p>
          <p className="text-soft">{o.code}, {time(o.placedAt)}{o.state === "paid" && `, downloaded ${o.downloads} ${o.downloads === 1 ? "time" : "times"}`}{o.paymentId && `, payment ${o.paymentId}`}</p>
          {fresh?.id === o.id && <p className="mt-3 rounded-k bg-mist p-4">No email was sent. Give this link to {o.name} yourself:<br /><strong className="break-all select-all">{fresh.link}</strong></p>}
          {o.state === "paid" && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="button-plain" onClick={() => void sendAgain(o)}>Send a new link</button>
              {o.price > 0 && <button type="button" className="button-plain" onClick={() => { if (confirm("This only closes the order here. First pay the money back in the Razorpay dashboard. Mark it as refunded?")) void act(() => api.refund(o.id)); }}>Mark as refunded</button>}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
