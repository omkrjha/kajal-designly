import type { Site, Work } from "@kajal/content";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useCalm } from "@/shared/ui";
import { createJigsaw, type Jigsaw } from "./engine";

const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image); image.onerror = reject; image.src = src;
});

/** The top of the home page: one of Kajal's posters in pieces. Fit the last ones in, and it moves. */
export function JigsawHero({ site, posters }: { site: Site; posters: Work[] }) {
  const hero = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null), game = useRef<Jigsaw>(null);
  const [at, setAt] = useState(0), [left, setLeft] = useState(4), [done, setDone] = useState(false);
  const calm = useCalm(), poster = posters[at % posters.length];

  useEffect(() => {
    const section = hero.current!, surface = canvas.current!;
    const made = createJigsaw(surface, stage.current!, calm, { left: count => { setLeft(count); if (count > 0) setDone(false); }, done: () => setDone(true) });
    game.current = made;
    const point = (e: { clientX: number; clientY: number }) => { const box = surface.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top] as const; };
    let pointer: number | null = null;
    const isControl = (e: Event) => (e.target as Element).closest("a, button") !== null;
    const press = (e: PointerEvent) => {
      if (pointer !== null || e.button !== 0 || isControl(e) || !made.grab(...point(e))) return;
      pointer = e.pointerId; section.setPointerCapture(pointer); section.style.cursor = "grabbing"; e.preventDefault();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId === pointer) made.drag(...point(e));
      else if (pointer === null && e.pointerType === "mouse") section.style.cursor = !isControl(e) && made.isLooseAt(...point(e)) ? "grab" : "";
    };
    const release = (e: PointerEvent) => { if (e.pointerId === pointer) { pointer = null; section.style.cursor = ""; made.drop(); } };
    // A finger on a loose piece moves the piece. Anywhere else it scrolls the page.
    const touch = (e: TouchEvent) => { const finger = e.touches[0]; if (finger && !isControl(e) && made.isLooseAt(...point(finger))) e.preventDefault(); };
    section.addEventListener("pointerdown", press); section.addEventListener("pointermove", move);
    section.addEventListener("pointerup", release); section.addEventListener("pointercancel", release);
    section.addEventListener("touchstart", touch, { passive: false });
    const sizes = new ResizeObserver(() => made.place());
    sizes.observe(section); sizes.observe(stage.current!);
    return () => {
      made.stop(); sizes.disconnect(); game.current = null;
      section.removeEventListener("pointerdown", press); section.removeEventListener("pointermove", move);
      section.removeEventListener("pointerup", release); section.removeEventListener("pointercancel", release);
      section.removeEventListener("touchstart", touch);
    };
  }, [calm]);

  const src = poster?.cover.src, after = posters[(at + 1) % posters.length]?.cover.src;
  useEffect(() => {
    let current = true;
    if (src) void load(src).then(image => { if (current) game.current?.show(image); if (after) void load(after).catch(() => null); }, () => null);
    return () => { current = false; };
  }, [src, after, calm]);

  return (
    <section ref={hero} className="on-dark relative bg-blue text-paper select-none">
      <div className="wrap grid grid-cols-1 gap-x-10 pt-24 pb-14 lg:min-h-svh lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1fr)] lg:items-center lg:pt-28 lg:pb-16">
        <div className="relative z-10 max-lg:pointer-events-none max-lg:[&_a]:pointer-events-auto">
          <h1 className="text-huge">{site.headline.split("\n").map(line => <span key={line} className="block text-balance">{line} </span>)}</h1>
          <p className="mt-6 max-w-[36rem] text-big text-haze">{site.intro}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/work" className="button">See my work</Link>
            <Link to="/learn" className="button-plain min-h-13 px-6 text-lg">Learn with me</Link>
          </div>
        </div>
        {poster && (
          <div className="max-lg:mt-8">
            <div ref={stage} role="img" aria-label={`Jigsaw of my poster ${poster.title}. ${poster.cover.alt}`} className="h-[min(154vw,42rem)] sm:h-[36rem] lg:h-[min(76svh,48rem)]" />
            <div className="relative z-10 mt-3 flex min-h-11 flex-wrap items-center justify-center gap-x-5 gap-y-2 text-center">
              <p aria-live="polite">{done ? <Link to={`/work/${poster.id}`} className="link">{poster.title}</Link> : left === 1 ? "One piece left" : `Drag the ${left} loose pieces into place`}</p>
              {done
                ? <button type="button" className="button-plain" onClick={() => setAt(at + 1)}>Next poster</button>
                : <button type="button" className="link text-haze" onClick={() => game.current?.solve()}>Do it for me</button>}
            </div>
          </div>
        )}
      </div>
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 size-full" />
    </section>
  );
}
