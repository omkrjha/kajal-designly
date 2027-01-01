import { rupees, STATES } from "@kajal/content";
import { useParams } from "react-router";
import { NotFoundPage } from "@/app/NotFoundPage";
import { useContent } from "@/features/content/contentStore";
import { Icon } from "@/shared/Icon";
import { Words } from "@/shared/ui";
import { useTitle } from "@/shared/useTitle";
import { BuyForm } from "./BuyForm";

export function ProductPage() {
  const { id } = useParams(), { site, products } = useContent(), product = products.find(p => p.id === id);
  useTitle(`${product?.title ?? "Not found"}, ${site.name}`);
  if (!product) return <NotFoundPage />;
  return (
    <article className="wrap grid grid-cols-1 gap-x-16 gap-y-10 pt-28 pb-24 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:pt-36">
      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="lg:sticky lg:top-28">
          <h1 className="text-title">{product.title}</h1>
          <p className="mt-4 text-big">{product.summary}</p>
          <p className="mt-2 text-lg text-soft">{product.kind}</p>
          <p className="mt-6 text-3xl font-semibold">{product.state === "soon" ? STATES.soon : rupees(product.price)}</p>
          <div className="mt-6"><BuyForm key={product.id} product={product} /></div>
          {product.demo && <a href={product.demo} className="button-plain mt-4 w-full">Try it first</a>}
        </div>
      </div>
      <ul className="space-y-5">{product.pictures.map(p => <li key={p.src}><img src={p.src} alt={p.alt} style={{ aspectRatio: p.ratio }} className="w-full rounded-k" /></li>)}</ul>
      <div className="lg:col-start-1">
        <Words text={product.details} className="max-w-[44rem] text-lg" />
        {product.includes.length > 0 && <><h2 className="mt-10 text-2xl">What you get</h2><ul className="mt-4 space-y-3 text-lg">{product.includes.map(text => <li key={text} className="flex gap-3"><Icon name="check" className="mt-1 size-5 text-blue" />{text}</li>)}</ul></>}
      </div>
    </article>
  );
}
