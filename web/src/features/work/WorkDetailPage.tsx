import { useRef } from "react";
import { Link, useParams } from "react-router";
import { NotFoundPage } from "@/app/NotFoundPage";
import { useContent } from "@/features/content/contentStore";
import { Icon } from "@/shared/Icon";
import { Words } from "@/shared/ui";
import { useTitle } from "@/shared/useTitle";

export function WorkDetailPage() {
  const { id } = useParams(), { site, works } = useContent();
  const at = works.findIndex(w => w.id === id), work = works[at], next = works[(at + 1) % works.length];
  const slides = useRef<HTMLUListElement>(null);
  useTitle(`${work?.title ?? "Not found"}, ${site.name}`);
  if (!work) return <NotFoundPage />;

  const pictures = [work.cover, ...work.pictures], wide = work.video !== "" || work.cover.ratio > 1.3;
  const slide = (by: number) => slides.current?.scrollBy({ left: by * (slides.current.firstElementChild?.clientWidth ?? 300), behavior: "smooth" });
  return (
    <article>
      <div className={`wrap grid grid-cols-1 gap-x-16 gap-y-10 pt-28 pb-16 lg:pt-36 lg:pb-24 ${wide || pictures.length > 1 ? "" : "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"}`}>
        <div className={wide || pictures.length > 1 ? "grid gap-x-16 gap-y-6 lg:grid-cols-2" : "self-start lg:sticky lg:top-28"}>
          <div>
            <h1 className="text-title">{work.title}</h1>
            <p className="mt-5 text-big">{work.summary}</p>
          </div>
          <div className={wide || pictures.length > 1 ? "lg:pt-3" : "mt-8"}>
            <Words text={work.story} className="max-w-[40rem] text-lg" />
            {work.tools.length > 0 && <p className="mt-6 text-soft">Made with {new Intl.ListFormat("en").format(work.tools)}</p>}
          </div>
        </div>
        {work.video ? (
          <video key={work.id} src={work.video} poster={work.cover.src} controls playsInline preload="metadata" aria-label={work.cover.alt} className="w-full rounded-k bg-ink" style={{ aspectRatio: work.cover.ratio }} />
        ) : pictures.length > 1 ? (
          <div>
            <ul ref={slides} tabIndex={0} aria-label="Slides" className="strip">
              {pictures.map(p => <li key={p.src} className="w-[min(84vw,34rem)]"><img src={p.src} alt={p.alt} loading="lazy" style={{ aspectRatio: p.ratio }} className="w-full rounded-k border border-ink/10" /></li>)}
            </ul>
            <div className="mt-4 flex items-center gap-2">
              <button type="button" className="button-plain w-13 px-0" aria-label="Previous slide" onClick={() => slide(-1)}><Icon name="left" /></button>
              <button type="button" className="button-plain w-13 px-0" aria-label="Next slide" onClick={() => slide(1)}><Icon name="right" /></button>
              <span className="ml-2 text-soft">{pictures.length} slides</span>
            </div>
          </div>
        ) : <img src={work.cover.src} alt={work.cover.alt} style={{ aspectRatio: work.cover.ratio }} className="w-full rounded-k" />}
      </div>
      {next && next !== work && (
        <Link to={`/work/${next.id}`} className="piece on-dark group block bg-blue text-paper" style={{ "--at": "10%" } as React.CSSProperties}>
          <span className="wrap flex items-center justify-between gap-6 py-12 lg:py-16">
            <span><span className="block text-lg text-haze">Next</span><span className="block text-title font-semibold tracking-[-0.035em] group-hover:text-sun">{next.title}</span></span>
            <img src={next.cover.src} alt="" loading="lazy" className="h-28 rounded-k lg:h-44" />
          </span>
        </Link>
      )}
    </article>
  );
}
