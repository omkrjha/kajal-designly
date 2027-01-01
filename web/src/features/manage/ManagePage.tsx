import { type Content, contentSchema, explainErrors } from "@kajal/content";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { refreshContent } from "@/features/content/contentStore";
import { TextField } from "@/shared/form/fields";
import { problemsOf } from "@/shared/requests";
import { dataSource } from "@/shared/settings";
import { Problems } from "@/shared/ui";
import { useTitle } from "@/shared/useTitle";
import { useWarnBeforeLeaving } from "@/shared/useWarnBeforeLeaving";
import { api, type Stored } from "./api";
import { AboutTab, NotesTab, PoliciesTab, ShopTab, VideosTab, WorkTab } from "./contentTabs";
import { MessagesTab, OrdersTab } from "./InboxTabs";

const TABS = { work: "Work", videos: "Videos", notes: "Notes", shop: "Shop", about: "About and links", policies: "Policies", messages: "Messages", orders: "Orders" } as const;
type Tab = keyof typeof TABS;
const EDITORS = { work: WorkTab, videos: VideosTab, notes: NotesTab, shop: ShopTab, about: AboutTab, policies: PoliciesTab };

export function ManagePage() {
  useTitle("Manage the website");
  const [email, setEmail] = useState<string | null | undefined>(undefined), [problems, setProblems] = useState<string[]>([]), [tries, setTries] = useState(0);
  useEffect(() => { if (dataSource === "api") api.whoAmI().then(setEmail, (error: unknown) => setProblems(problemsOf(error))); }, [tries]);
  return (
    <div className="wrap min-h-[80svh] pt-28 pb-32">
      {dataSource !== "api" ? <><h1 className="text-title">This needs the server</h1><p className="mt-4 max-w-[40rem] text-lg">The website runs without a server right now. Set VITE_DATA_SOURCE=api in web/.env, or edit content/content.json.</p></>
        : email ? <Editor email={email} leave={() => setEmail(null)} />
        : email === null ? <SignIn enter={setEmail} />
        : problems.length > 0 ? <div className="max-w-[32rem] space-y-4"><h1 className="text-title">The server isn’t awake yet</h1><p className="text-lg">After a quiet time it needs up to a minute to start.</p><Problems list={problems} /><button type="button" className="button" onClick={() => { setProblems([]); setTries(tries + 1); }}>Try again</button></div>
        : <p role="status" className="text-lg">Waking up the server. This can take a minute.</p>}
    </div>
  );
}

function SignIn({ enter }: { enter(email: string): void }) {
  const [email, setEmail] = useState(""), [password, setPassword] = useState(""), [problems, setProblems] = useState<string[]>([]), [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setProblems([]);
    try { enter(await api.signIn(email, password)); } catch (error) { setProblems(problemsOf(error)); setBusy(false); }
  }
  return (
    <form onSubmit={e => void submit(e)} className="max-w-[30rem] space-y-5">
      <h1 className="text-title">Manage the website</h1>
      <TextField label="Email address" type="email" value={email} onChange={setEmail} autoComplete="username" required />
      <TextField label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" limit={200} required />
      <Problems list={problems} />
      <button type="submit" className="button" disabled={busy}>Sign in</button>
    </form>
  );
}

function Editor({ email, leave }: { email: string; leave(): void }) {
  const [stored, setStored] = useState<Stored | null>(null), [draft, setDraft] = useState<Content | null>(null), [tab, setTab] = useState<Tab>("work");
  const [problems, setProblems] = useState<string[]>([]), [state, setState] = useState<"idle" | "saving" | "saved">("idle"), [unread, setUnread] = useState(0);
  const unsaved = draft !== null && stored !== null && draft !== stored.content;
  useWarnBeforeLeaving(unsaved);
  useEffect(() => {
    api.load().then(loaded => { setStored(loaded); setDraft(loaded.content); }, (error: unknown) => setProblems(problemsOf(error)));
    api.messages().then(list => setUnread(list.filter(m => !m.read).length), () => null);
  }, []);
  const change = useCallback((edit: (now: Content) => Content) => { setState("idle"); setDraft(now => now && edit(now)); }, []);

  async function save() {
    if (!stored || !draft) return;
    const checked = contentSchema.safeParse(draft);
    if (!checked.success) { setProblems(explainErrors(checked.error)); return; }
    setState("saving"); setProblems([]);
    try {
      const revision = await api.save({ revision: stored.revision, content: checked.data });
      setStored({ revision, content: checked.data });
      // Someone may have typed on while it was saving
      setDraft(now => (now === draft ? checked.data : now));
      setState("saved");
      void refreshContent();
    } catch (error) { setProblems(problemsOf(error)); setState("idle"); }
  }

  const EditTab = tab === "messages" || tab === "orders" ? null : EDITORS[tab];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-title">Manage the website</h1>
        <p>{email} <button type="button" className="button-plain ml-2" onClick={() => { if (!unsaved || confirm("Your changes are not saved. Sign out anyway?")) void api.signOut().then(leave, leave); }}>Sign out</button></p>
      </div>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[14rem_minmax(0,52rem)]">
        <nav aria-label="Parts of the website" className="flex flex-wrap gap-2 lg:sticky lg:top-24 lg:flex-col">
          {(Object.keys(TABS) as Tab[]).map(id => <button key={id} type="button" aria-current={id === tab ? "page" : undefined} onClick={() => setTab(id)} className="min-h-11 rounded-k px-4 text-left text-lg font-semibold hover:bg-mist aria-[current=page]:bg-blue aria-[current=page]:text-paper">{TABS[id]}{id === "messages" && unread > 0 && <span className="ml-2 rounded-full bg-sun px-2.5 py-0.5 text-base text-ink">{unread}</span>}</button>)}
        </nav>
        <div>
          <h2 className="mb-5 text-3xl">{TABS[tab]}</h2>
          {tab === "messages" ? <MessagesTab onUnread={setUnread} /> : tab === "orders" ? <OrdersTab />
            : EditTab && stored && draft ? <EditTab key={tab} content={draft} change={change} saved={stored.content} /> : <Problems list={problems} />}
        </div>
      </div>
      {EditTab && stored && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink/15 bg-paper"><div className="wrap space-y-3 py-3">
          <div className="max-h-40 overflow-y-auto empty:hidden"><Problems list={problems} /></div>
          <div className="flex items-center gap-4"><button type="button" className="button" disabled={!unsaved || state === "saving"} onClick={() => void save()}>{state === "saving" ? "Saving" : "Save"}</button><p role="status">{unsaved ? "You have changes that visitors can’t see yet." : state === "saved" ? "Saved. Visitors see it now." : ""}</p></div>
        </div></div>
      )}
    </>
  );
}
