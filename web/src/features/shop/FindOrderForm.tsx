import type { NewLink } from "@kajal/content";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";
import { TextField } from "@/shared/form/fields";
import { problemsOf, request } from "@/shared/requests";
import { API } from "@/shared/settings";
import { Problems } from "@/shared/ui";

/** Sends a new download link to the email address of an order. */
export function FindOrderForm() {
  const navigate = useNavigate();
  const [email, setEmail] = useState(""), [code, setCode] = useState(""), [problems, setProblems] = useState<string[]>([]), [state, setState] = useState<"writing" | "busy" | "sent">("writing");
  async function submit(e: FormEvent) {
    e.preventDefault(); setState("busy"); setProblems([]);
    try {
      const { link } = await request<NewLink>(`${API}/orders/find`, { method: "POST", json: { email, code } });
      if (!link) return setState("sent");
      const { pathname, hash } = new URL(link, location.origin); // no email service is connected
      await navigate(pathname + hash);
    } catch (error) { setProblems(problemsOf(error)); setState("writing"); }
  }
  if (state === "sent") return <div role="status" className="rounded-k bg-mist p-6 text-lg"><p className="font-semibold">A new link is on its way to {email}</p><p>It can take a few minutes. Look in the spam folder too. Older links have stopped working.</p></div>;
  return (
    <form onSubmit={e => void submit(e)} className="max-w-[32rem] space-y-5">
      <TextField label="Email address you ordered with" type="email" value={email} onChange={setEmail} autoComplete="email" required />
      <TextField label="Order number" value={code} onChange={setCode} placeholder="KD-4F7K2M" limit={12} required hint="It is in the email you got after ordering." />
      <Problems list={problems} />
      <button type="submit" className="button" disabled={state === "busy"}>{state === "busy" ? "One moment" : "Get a new link"}</button>
    </form>
  );
}
