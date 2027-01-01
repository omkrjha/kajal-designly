import { POLICY_TITLES, type PolicyId } from "@kajal/content";
import { useContent } from "@/features/content/contentStore";
import { Words } from "@/shared/ui";
import { useTitle } from "@/shared/useTitle";

export function PolicyPage({ id }: { id: PolicyId }) {
  const { site, policies } = useContent();
  useTitle(`${POLICY_TITLES[id]}, ${site.name}`);
  return <article className="wrap pt-28 pb-24 lg:pt-36"><h1 className="text-title">{POLICY_TITLES[id]}</h1><Words text={policies[id]} className="mt-10 max-w-[44rem] text-lg" /></article>;
}
