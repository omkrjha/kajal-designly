import { KINDS, type Work } from "@kajal/content";
import { type CSSProperties, useEffect, useRef } from "react";
import { Link } from "react-router";
import { useCalm } from "@/shared/ui";

/** A film plays without sound while it is on the screen, and stops when it leaves. */
function Film({ work }: { work: Work }) {
  const film = useRef<HTMLVideoElement>(null), calm = useCalm();
  useEffect(() => {
    const video = film.current;
    if (!video || calm) return;
    const seen = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) void video.play().catch(() => null); else video.pause(); }, { threshold: 0.4 });
    seen.observe(video);
    return () => seen.disconnect();
  }, [calm]);
  return <video ref={film} src={work.video} poster={work.cover.src} muted loop playsInline preload="none" aria-label={work.cover.alt} className="size-full object-cover" />;
}

export function WorkWall({ works, heading: Heading = "h3" }: { works: Work[]; heading?: "h2" | "h3" }) {
  return (
    <ul className="rows">
      {works.map(work => (
        <li key={work.id} style={{ "--ratio": work.cover.ratio } as CSSProperties}>
          <Link to={`/work/${work.id}`} className="group block">
            <span className="block overflow-hidden rounded-k bg-mist" style={{ aspectRatio: work.cover.ratio }}>
              {work.video ? <Film work={work} /> : <img src={work.cover.src} alt={work.cover.alt} loading="lazy" className="size-full object-cover" />}
            </span>
            <span className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4">
              <Heading className="text-lg leading-snug underline decoration-transparent decoration-2 underline-offset-4 transition-colors group-hover:decoration-sun">{work.title}</Heading>
              <span className="text-soft">{KINDS[work.kind]}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
