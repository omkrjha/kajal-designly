import { KINDS, kinds } from "@kajal/content";
import { useSearchParams } from "react-router";
import { useContent } from "@/features/content/contentStore";
import { PageTop } from "@/app/PageTop";
import { Filter } from "@/shared/Filter";
import { useTitle } from "@/shared/useTitle";
import { WorkWall } from "./WorkWall";

export function WorkPage() {
  const { site, works } = useContent(), [params, setParams] = useSearchParams();
  useTitle(`Work, ${site.name}`);
  const used = kinds.filter(kind => works.some(w => w.kind === kind)), kind = used.find(k => k === params.get("kind"));
  return (
    <>
      <PageTop title="Work" />
      <div className="wrap py-10 lg:py-14">
        <Filter label="Show" value={kind ?? ""} options={[{ value: "", text: "Everything" }, ...used.map(k => ({ value: k, text: KINDS[k] }))]} onChange={value => setParams(value ? { kind: value } : {}, { replace: true, preventScrollReset: true })} />
        <div className="mt-8"><WorkWall works={works.filter(w => !kind || w.kind === kind)} heading="h2" /></div>
      </div>
    </>
  );
}
