import { type CSSProperties, useRef } from "react";
import { Link } from "react-router";
import { ContactSection } from "@/features/contact/ContactSection";
import { useContent } from "@/features/content/contentStore";
import { JigsawHero } from "@/features/jigsaw/JigsawHero";
import { Tutorials } from "@/features/learn/Tutorials";
import { ProductList } from "@/features/shop/ProductList";
import { WorkWall } from "@/features/work/WorkWall";
import { Icon } from "@/shared/Icon";
import { useTitle } from "@/shared/useTitle";

const at = (place: string) => ({ "--at": place }) as CSSProperties;

export function HomePage() {
  const { site, works, videos, products } = useContent(), strip = useRef<HTMLUListElement>(null);
  useTitle(`${site.name}: ${site.headline.replaceAll("\n", " ")}`);
  const scroll = (by: number) => strip.current?.scrollBy({ left: by * strip.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <>
      <JigsawHero site={site} posters={works.filter(w => w.jigsaw)} />

      <section className="piece bg-paper" style={at("14%")}>
        <div className="wrap py-16 lg:py-24">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4 lg:mb-14">
            <h2 className="text-title">Things I’ve made</h2>
            <Link to="/work" className="button-plain">All my work</Link>
          </div>
          <WorkWall works={works.filter(w => w.onHome)} />
        </div>
      </section>

      {videos.length > 0 && (
        <section className="piece on-dark bg-ink text-paper" style={at("68%")}>
          <div className="wrap overflow-hidden py-16 lg:py-24">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
              <div><h2 className="text-title">Make one with me</h2><p className="mt-3 max-w-[36rem] text-lg text-haze">Each video is one effect or one design, step by step.</p></div>
              <div className="flex gap-2">
                <button type="button" aria-label="Earlier tutorials" className="button-plain w-13 px-0" onClick={() => scroll(-1)}><Icon name="left" /></button>
                <button type="button" aria-label="More tutorials" className="button-plain w-13 px-0" onClick={() => scroll(1)}><Icon name="right" /></button>
                <Link to="/learn" className="button-plain">All {videos.length} tutorials</Link>
              </div>
            </div>
            <Tutorials videos={videos.slice(0, 12)} strip list={strip} />
          </div>
        </section>
      )}

      <section className="piece bg-sun" style={at("24%")}>
        <div className="wrap grid grid-cols-1 items-center gap-x-16 gap-y-10 py-16 lg:grid-cols-[1.25fr_1fr] lg:py-24">
          <div>
            <p className="text-title font-semibold tracking-[-0.035em] text-balance">{site.statement}</p>
            <Link to="/about" className="button mt-9">About me</Link>
          </div>
          <img src={site.photo.src} alt={site.photo.alt} loading="lazy" style={{ aspectRatio: site.photo.ratio }} className="w-full rounded-[2rem] object-cover" />
        </div>
      </section>

      {products.length > 0 && (
        <section className="piece bg-paper" style={at("78%")}>
          <div className="wrap py-16 lg:py-24">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4"><h2 className="text-title">Yours to build on</h2><Link to="/shop" className="button-plain">Go to the shop</Link></div>
            <ProductList products={products.slice(0, 2)} />
          </div>
        </section>
      )}
      <ContactSection place="12%" />
    </>
  );
}
