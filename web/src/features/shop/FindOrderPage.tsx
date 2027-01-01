import { useContent } from "@/features/content/contentStore";
import { useTitle } from "@/shared/useTitle";
import { FindOrderForm } from "./FindOrderForm";

export function FindOrderPage() {
  useTitle(`Find your order, ${useContent().site.name}`);
  return <div className="wrap min-h-[80svh] pt-28 pb-24 lg:pt-36"><h1 className="mb-8 text-title">Get your files again</h1><FindOrderForm /></div>;
}
