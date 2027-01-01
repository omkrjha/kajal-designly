import { type Product, rupees, STATES } from "@kajal/content";
import { Link } from "react-router";

export function ProductList({ products, heading: Heading = "h3" }: { products: Product[]; heading?: "h2" | "h3" }) {
  return (
    <ul className="grid gap-x-8 gap-y-12 md:grid-cols-2">
      {products.map(p => (
        <li key={p.id}>
          <Link to={`/shop/${p.id}`} className="group block">
            <span className="block aspect-16/10 overflow-hidden rounded-k bg-mist"><img src={p.pictures[0]!.src} alt={p.pictures[0]!.alt} loading="lazy" className="size-full object-cover object-top" /></span>
            <span className="mt-4 flex items-baseline justify-between gap-4">
              <Heading className="text-2xl group-hover:underline">{p.title}</Heading>
              <span className="text-xl font-semibold whitespace-nowrap">{p.state === "soon" ? STATES.soon : rupees(p.price)}</span>
            </span>
            <span className="mt-1 block text-lg">{p.summary}</span>
            <span className="block text-soft">{p.kind}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
