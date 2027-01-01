import { type ReactNode, useSyncExternalStore } from "react";

export const Problems = ({ list }: { list: string[] }) => (list.length === 0 ? null : (
  <div role="alert" className="rounded-k border-2 border-stop bg-white p-4 font-semibold text-stop">{list.map(text => <p key={text}>{text}</p>)}</div>
));

/** Plain text with a few signs: "## Heading", "- point", a web address, and ![description](picture). Never HTML. */
export function Words({ text, className = "" }: { text: string; className?: string }) {
  return <div className={`words ${className}`}>{text.split(/\n{2,}/).flatMap((block, i) => blocksOf(block.trim(), i))}</div>;
}
function blocksOf(block: string, key: number): ReactNode[] {
  if (!block) return [];
  const [first = "", ...rest] = block.split("\n"), heading = /^(#{2,3}) (.+)/.exec(first);
  if (heading) {
    const Tag = heading[1] === "##" ? "h2" : "h3";
    return [<Tag key={key}>{heading[2]}</Tag>, ...blocksOf(rest.join("\n").trim(), key + 1000)];
  }
  const picture = /^!\[([^\]]*)\]\(((?:https:\/\/|\/media\/|\/api\/)[^\s)]+)\)$/.exec(block);
  if (picture) return [<img key={key} src={picture[2]} alt={picture[1]} loading="lazy" className="my-8 w-full rounded-k" />];
  const lines = block.split("\n");
  if (lines.every(l => l.startsWith("- "))) return [<ul key={key}>{lines.map((l, i) => <li key={i}>{linked(l.slice(2))}</li>)}</ul>];
  const start = lines.findIndex(l => l.startsWith("- "));
  if (start > 0) return [...blocksOf(lines.slice(0, start).join("\n"), key), ...blocksOf(lines.slice(start).join("\n"), key + 2000)];
  return [<p key={key}>{lines.flatMap((l, i) => (i === 0 ? linked(l) : [<br key={`b${i}`} />, ...linked(l)]))}</p>];
}
const linked = (text: string): ReactNode[] => text.split(/(https:\/\/[^\s)]+[^\s).,;:!?])/).map((part, i) => (i % 2 ? <a key={i} href={part} className="link break-words">{part.replace(/^https:\/\/(www\.)?/, "")}</a> : part));

export function useMedia(query: string): boolean {
  return useSyncExternalStore(change => { const list = matchMedia(query); list.addEventListener("change", change); return () => list.removeEventListener("change", change); }, () => matchMedia(query).matches);
}
export const useCalm = () => useMedia("(prefers-reduced-motion: reduce)");
