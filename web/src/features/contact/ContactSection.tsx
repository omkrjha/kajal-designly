import { type CSSProperties, type FormEvent, useState } from "react";
import { useContent } from "@/features/content/contentStore";
import { TextField } from "@/shared/form/fields";
import { problemsOf, request } from "@/shared/requests";
import { API, dataSource } from "@/shared/settings";
import { Problems } from "@/shared/ui";

const EMPTY = { name: "", email: "", text: "", website: "" };

export function ContactSection({ place, heading: Heading = "h2", top = false }: { place?: string; heading?: "h1" | "h2"; top?: boolean }) {
  const { site } = useContent(), [form, setForm] = useState(EMPTY);
  const [state, setState] = useState<"writing" | "sending" | "sent">("writing"), [problems, setProblems] = useState<string[]>([]);
  const set = (key: keyof typeof EMPTY) => (value: string) => setForm(now => ({ ...now, [key]: value }));
  async function submit(e: FormEvent) {
    e.preventDefault(); setState("sending"); setProblems([]);
    try { await request(`${API}/messages`, { method: "POST", json: form }); setState("sent"); setForm(EMPTY); } catch (error) { setProblems(problemsOf(error)); setState("writing"); }
  }
  return (
    <section className={`on-dark bg-blue text-paper ${place ? "piece" : ""}`} style={{ "--at": place } as CSSProperties}>
      <div className={`wrap grid grid-cols-1 gap-x-16 gap-y-10 pb-16 lg:grid-cols-2 lg:pb-24 ${top ? "pt-28 lg:pt-40" : "pt-16 lg:pt-24"}`}>
        <div>
          <Heading className="text-title">{site.contact.title}</Heading>
          <p className="mt-5 max-w-[34rem] text-big text-haze">{site.contact.text}</p>
          {site.email && <p className="mt-6 text-lg"><a className="link" href={`mailto:${site.email}`}>{site.email}</a></p>}
          {site.instagram && <p className="mt-6 text-lg">Or send me a message on <a className="link" href={site.instagram}>Instagram</a>.</p>}
        </div>
        {dataSource === "api" && (state === "sent" ? (
          <div role="status" className="self-start rounded-k bg-deep p-8"><p className="text-2xl font-semibold">Your message is with me</p><p className="mt-2 text-lg text-haze">I’ll answer to the email address you typed.</p><button type="button" className="button-plain mt-6" onClick={() => setState("writing")}>Write another one</button></div>
        ) : (
          <form onSubmit={e => void submit(e)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Your name" value={form.name} onChange={set("name")} autoComplete="name" limit={100} required />
              <TextField label="Your email address" type="email" value={form.email} onChange={set("email")} autoComplete="email" limit={200} required />
            </div>
            <TextField label="Your message" long value={form.text} onChange={set("text")} limit={4000} required />
            <div className="hidden" aria-hidden="true"><label>Leave this empty<input tabIndex={-1} autoComplete="off" value={form.website} onChange={e => set("website")(e.target.value)} /></label></div>
            <Problems list={problems} />
            <button type="submit" className="button" disabled={state === "sending"}>{state === "sending" ? "Sending" : "Send message"}</button>
          </form>
        ))}
      </div>
    </section>
  );
}
