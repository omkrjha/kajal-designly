import { type PlacedOrder, type Product, rupees } from "@kajal/content";
import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";
import { TextField } from "@/shared/form/fields";
import { problemsOf, request } from "@/shared/requests";
import { API, dataSource } from "@/shared/settings";
import { Problems } from "@/shared/ui";

export function BuyForm({ product }: { product: Product }) {
  const [id] = useState(() => crypto.randomUUID()), [name, setName] = useState(""), [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false), [problems, setProblems] = useState<string[]>([]);
  const navigate = useNavigate();

  if (product.state === "soon") return <p className="rounded-k bg-mist p-5 text-lg">This isn’t on sale yet. <Link to="/contact" className="link">Write to me</Link> if you want to know when it is.</p>;
  if (product.elsewhere) return <a href={product.elsewhere} className="button w-full">{product.price === 0 ? "Get it" : `Buy for ${rupees(product.price)}`}</a>;
  if (dataSource !== "api") return <p className="rounded-k bg-mist p-5 text-lg">To buy this, <Link to="/contact" className="link">write to me</Link>.</p>;

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setProblems([]);
    try {
      const view = await request<PlacedOrder>(`${API}/orders`, { method: "POST", json: { id, productId: product.id, name, email, expectedPrice: product.price } });
      // The order page takes the payment, so a closed window or a lost connection can be tried again there
      await navigate(`/orders/${view.order.id}#${view.key}`, { state: { pay: view.payOnline !== null } });
    } catch (error) { setProblems(problemsOf(error)); setBusy(false); }
  }
  return (
    <form onSubmit={e => void submit(e)} className="space-y-4">
      <TextField label="Your name" value={name} onChange={setName} autoComplete="name" limit={100} required />
      <TextField label="Your email address" type="email" value={email} onChange={setEmail} autoComplete="email" limit={200} required hint="Your download link goes there, so check it twice." />
      <Problems list={problems} />
      <button type="submit" className="button w-full" disabled={busy}>{busy ? "One moment" : product.price === 0 ? "Get it for free" : `Pay ${rupees(product.price)}`}</button>
      <p className="text-soft">You download the files right after{product.price > 0 && " paying"}. Your copy has your name in it, so please don’t pass it on. By ordering you agree to the <Link to="/terms" className="link">terms</Link>, <Link to="/licence" className="link">licence</Link> and <Link to="/refunds" className="link">refund rules</Link>.</p>
    </form>
  );
}
