import type { Content } from "./schema.ts";
import { POLICY_TITLES, type PolicyId } from "./schema.ts";

export interface PageWords { path: string; title: string; description: string; picture?: string }

/** Every public page with the words that Google and WhatsApp show. The build, the server and the sitemap use this list. */
export function pagesOf({ site, works, notes, products, policies }: Content): PageWords[] {
  const name = site.name, named = (title: string) => `${title}, ${name}`;
  return [
    { path: "/", title: `${name}: ${site.headline.replaceAll("\n", " ")}`, description: site.description },
    { path: "/work", title: named("Work"), description: `Posters, logos, social posts and motion by ${name}.` },
    ...works.map(w => ({ path: `/work/${w.id}`, title: named(w.title), description: w.summary, picture: w.cover.src })),
    { path: "/learn", title: named("Learn"), description: "Short tutorials for Photoshop, Illustrator, After Effects and Figma." },
    ...notes.map(n => ({ path: `/learn/${n.id}`, title: named(n.title), description: n.summary })),
    ...(products.length > 0 ? [{ path: "/shop", title: named("Shop"), description: products.map(p => p.title).join(", ").slice(0, 190) }] : []),
    ...products.map(p => ({ path: `/shop/${p.id}`, title: named(p.title), description: p.summary, ...(p.pictures[0] && { picture: p.pictures[0].src }) })),
    { path: "/about", title: named("About"), description: site.intro },
    { path: "/contact", title: named("Contact"), description: site.contact.text },
    ...(Object.keys(policies) as PolicyId[]).map(id => ({ path: `/${id}`, title: named(POLICY_TITLES[id]), description: `${POLICY_TITLES[id]} of ${name}.` })),
  ];
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

/** Puts those words into index.html. */
export function describePage(html: string, page: PageWords, siteUrl: string): string {
  const title = escapeHtml(page.title), description = escapeHtml(page.description);
  const picture = page.picture && /^https:/.test(page.picture) ? page.picture : siteUrl + (page.picture ?? "/share.jpg");
  const set = (kind: "name" | "property", key: string, value: string) => (text: string) =>
    text.replace(new RegExp(`(<meta ${kind}="${key}" content=")[^"]*`), (_all, start: string) => start + value);
  return [
    (text: string) => text.replace(/<title>.*?<\/title>/s, () => `<title>${title}</title>`),
    (text: string) => text.replace(/(<link rel="canonical" href=")[^"]*/, (_all, start: string) => start + escapeHtml(siteUrl + page.path)),
    set("name", "description", description), set("property", "og:title", title), set("property", "og:description", description),
    set("property", "og:image", escapeHtml(picture)), set("property", "og:url", escapeHtml(siteUrl + page.path)),
  ].reduce((text, change) => change(text), html);
}
