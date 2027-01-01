import { Link } from "react-router";
import { PageTop } from "@/app/PageTop";
import { useContent } from "@/features/content/contentStore";
import { useTitle } from "@/shared/useTitle";
import { ProductList } from "./ProductList";

export function ShopPage() {
  const { site, products } = useContent();
  useTitle(`Shop, ${site.name}`);
  return (
    <>
      <PageTop title="Shop"><p className="mt-5 max-w-[42rem] text-big text-haze">Files you download once and keep. Change them, and make them your own.</p></PageTop>
      <div className="wrap py-12 lg:py-16">
        {products.length > 0 ? <ProductList products={products} heading="h2" /> : <p className="text-big">The shop is empty right now. The <Link to="/learn" className="link">tutorials</Link> are free.</p>}
        <p className="mt-14 text-lg">Bought something before? <Link to="/orders" className="link">Get your files again</Link></p>
      </div>
    </>
  );
}
