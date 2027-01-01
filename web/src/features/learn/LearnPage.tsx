import { APPS } from "@kajal/content";
import { Link, useSearchParams } from "react-router";
import { PageTop } from "@/app/PageTop";
import { useContent } from "@/features/content/contentStore";
import { Filter } from "@/shared/Filter";
import { useTitle } from "@/shared/useTitle";
import { Tutorials } from "./Tutorials";

export const showDate = (date: string) => new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

export function LearnPage() {
  const { site, videos, notes } = useContent(), [params, setParams] = useSearchParams();
  useTitle(`Learn, ${site.name}`);
  const used = APPS.filter(app => videos.some(v => v.app === app)), app = used.find(a => a === params.get("app"));
  return (
    <>
      <PageTop title="Learn">
        <p className="mt-5 max-w-[42rem] text-big text-haze">Short tutorials with one effect or one design each. Open the program next to the video and follow along.</p>
        {site.youtube && <a href={site.youtube} className="button mt-7">Subscribe on YouTube</a>}
      </PageTop>
      <div className="wrap py-10 lg:py-14">
        {used.length > 1 && <Filter label="Program" value={app ?? ""} options={[{ value: "", text: "All" }, ...used.map(a => ({ value: a, text: a }))]} onChange={value => setParams(value ? { app: value } : {}, { replace: true, preventScrollReset: true })} />}
        <div className="mt-8"><Tutorials videos={videos.filter(v => !app || v.app === app)} /></div>
      </div>
      {site.next.title && (
        <section className="piece bg-sun" style={{ "--at": "72%" } as React.CSSProperties}>
          <div className="wrap grid grid-cols-1 gap-6 py-14 lg:grid-cols-2 lg:gap-16 lg:py-20"><h2 className="text-title">{site.next.title}</h2><p className="self-end text-big">{site.next.text}</p></div>
        </section>
      )}
      {notes.length > 0 && (
        <section className="wrap py-14 lg:py-20">
          <h2 className="text-title">Notes</h2>
          <ul className="mt-8 grid gap-10 md:grid-cols-2">
            {notes.map(n => <li key={n.id}><Link to={`/learn/${n.id}`} className="group block"><h3 className="text-2xl leading-snug group-hover:underline">{n.title}</h3><p className="mt-2 text-lg">{n.summary}</p><p className="mt-2 text-soft">{showDate(n.date)}</p></Link></li>)}
          </ul>
        </section>
      )}
    </>
  );
}
