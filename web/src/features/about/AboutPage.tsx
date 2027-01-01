import type { CSSProperties } from "react";
import { Link } from "react-router";
import { PageTop } from "@/app/PageTop";
import { useContent } from "@/features/content/contentStore";
import { Words } from "@/shared/ui";
import { useTitle } from "@/shared/useTitle";

export function AboutPage() {
  const { site } = useContent();
  useTitle(`About, ${site.name}`);
  return (
    <>
      <PageTop title="Hi, I’m Kajal" />
      <div className="wrap grid grid-cols-1 gap-x-16 gap-y-10 py-14 lg:grid-cols-2 lg:py-20">
        <img src={site.photo.src} alt={site.photo.alt} style={{ aspectRatio: site.photo.ratio }} className="w-full self-start rounded-[2rem] lg:sticky lg:top-24" />
        <div>
          <Words text={site.about} className="max-w-[42rem] text-xl leading-relaxed" />
          <div className="mt-9 flex flex-wrap gap-3"><Link to="/contact" className="button">Write to me</Link><Link to="/work" className="button-plain min-h-13 px-6 text-lg">See my work</Link></div>
        </div>
      </div>
      <section className="piece bg-sun" style={{ "--at": "64%" } as CSSProperties}><p className="wrap py-14 text-title font-semibold tracking-[-0.035em] text-balance lg:py-20">{site.statement}</p></section>
    </>
  );
}
