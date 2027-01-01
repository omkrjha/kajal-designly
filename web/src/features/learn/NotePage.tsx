import { Link, useParams } from "react-router";
import { NotFoundPage } from "@/app/NotFoundPage";
import { useContent } from "@/features/content/contentStore";
import { Words } from "@/shared/ui";
import { useTitle } from "@/shared/useTitle";
import { showDate } from "./LearnPage";

export function NotePage() {
  const { id } = useParams(), { site, notes } = useContent(), note = notes.find(n => n.id === id);
  useTitle(`${note?.title ?? "Not found"}, ${site.name}`);
  if (!note) return <NotFoundPage />;
  return (
    <article className="wrap pt-28 pb-24 lg:pt-36">
      <div className="mx-auto max-w-[44rem]">
        <h1 className="text-title">{note.title}</h1>
        <p className="mt-4 text-soft">{showDate(note.date)}</p>
        <Words text={note.body} className="mt-10 text-lg" />
        <p className="mt-12"><Link to="/learn" className="link">All tutorials and notes</Link></p>
      </div>
    </article>
  );
}
