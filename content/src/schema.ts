import { z } from "zod";

/** The rules for everything on the website. The forms, the server and content.json all use these. */
const line = (most = 200) => z.string().trim().max(most, `Use at most ${most} characters`);
const needed = (most = 200) => line(most).min(1, "Fill this in");
const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use small letters, numbers and hyphens, like pasta-poster").max(80);
const isWeb = (text: string) => /^https:\/\/[^\s]+$/.test(text);
const link = line(500).refine(text => text === "" || isWeb(text), "Start the link with https://");
/** A file of this website, or a full https address. Anything else, such as javascript:, is refused. */
const file = line(500).refine(text => /^\/(media|api)\/[\w./-]+$/.test(text) || isWeb(text), "Choose a file, or paste a link that starts with https://");
const maybeFile = z.union([z.literal(""), file]);

/** ratio is the width divided by the height. Pages keep room for a picture with it before it loads. */
export const pictureSchema = z.object({ src: file, alt: needed(300), ratio: z.number().min(0.1).max(10) });

export const KINDS = { poster: "Posters", social: "Social posts", logo: "Logos", motion: "Motion", screens: "App and web screens" } as const;
export const kinds = Object.keys(KINDS) as [Kind, ...Kind[]];
export type Kind = keyof typeof KINDS;

export const workSchema = z.object({
  id: slug,
  title: needed(100),
  kind: z.enum(kinds),
  summary: needed(300),
  story: line(6000),
  tools: z.array(needed(40)).max(8),
  cover: pictureSchema,
  pictures: z.array(pictureSchema).max(20),
  /** An MP4 file. Empty for work that stands still. */
  video: maybeFile,
  /** Show it on the home page. */
  onHome: z.boolean(),
  /** Cut it into a jigsaw at the top of the home page. */
  jigsaw: z.boolean(),
  hidden: z.boolean(),
});

export const APPS = ["Photoshop", "Illustrator", "After Effects", "Figma", "Other"] as const;
export const videoSchema = z.object({
  id: z.string().regex(/^[\w-]{11}$/, "Paste the link of the video on YouTube"),
  title: needed(120),
  app: z.enum(APPS),
  /** A Short is taller than it is wide. */
  short: z.boolean(),
});

export const noteSchema = z.object({ id: slug, title: needed(140), date: z.iso.date("Choose a date"), summary: needed(300), body: needed(30_000), hidden: z.boolean() });

export const STATES = { hidden: "Hidden", soon: "Coming soon", sale: "On sale" } as const;
export type SaleState = keyof typeof STATES;
export const productSchema = z.object({
  id: slug,
  title: needed(100),
  /** What it is in a few words, such as "Website kit" or "Ebook". */
  kind: needed(40),
  summary: needed(300),
  details: line(8000),
  includes: z.array(needed(200)).max(20),
  /** Whole rupees. 0 is free. */
  price: z.number("Type a number").int("Use whole rupees").min(0).max(500_000),
  pictures: z.array(pictureSchema).min(1, "Add at least one picture").max(8),
  demo: link,
  /** Sell it on another website instead. Empty means it is sold here. */
  elsewhere: link,
  state: z.enum(Object.keys(STATES) as [SaleState, ...SaleState[]]),
});

export const siteSchema = z.object({
  name: needed(60),
  /** One sentence per line. */
  headline: needed(120),
  intro: needed(400),
  /** What Google shows. */
  description: needed(200),
  statement: needed(300),
  about: needed(3000),
  photo: pictureSchema,
  next: z.object({ title: line(120), text: line(600) }),
  contact: z.object({ title: needed(100), text: needed(400) }),
  email: z.union([z.literal(""), z.email("Type a full email address")]),
  youtube: link, instagram: link, linkedin: link, behance: link,
});

const policy = needed(20_000);
export const policiesSchema = z.object({ privacy: policy, terms: policy, refunds: policy, licence: policy });
export type PolicyId = keyof z.infer<typeof policiesSchema>;
export const POLICY_TITLES: Record<PolicyId, string> = { privacy: "Privacy", terms: "Terms", refunds: "Refunds", licence: "Licence" };

const unique = (what: string) => (list: { id: string }[], ctx: z.RefinementCtx) => {
  list.forEach((item, i) => { if (list.findIndex(other => other.id === item.id) !== i) ctx.addIssue({ code: "custom", path: [i, "id"], message: `Another ${what} already has this address` }); });
};
export const contentSchema = z.object({
  site: siteSchema,
  works: z.array(workSchema).max(200).superRefine(unique("piece of work")),
  videos: z.array(videoSchema).max(500).superRefine(unique("video")),
  notes: z.array(noteSchema).max(300).superRefine(unique("note")),
  products: z.array(productSchema).max(100).superRefine(unique("product")),
  policies: policiesSchema,
});

export type Picture = z.infer<typeof pictureSchema>;
export type Work = z.infer<typeof workSchema>;
export type Video = z.infer<typeof videoSchema>;
export type Note = z.infer<typeof noteSchema>;
export type Product = z.infer<typeof productSchema>;
export type Site = z.infer<typeof siteSchema>;
export type Content = z.infer<typeof contentSchema>;

/** What a visitor may see. */
export const publicContent = (content: Content): Content => ({
  ...content,
  works: content.works.filter(w => !w.hidden),
  notes: content.notes.filter(n => !n.hidden).sort((a, b) => b.date.localeCompare(a.date)),
  products: content.products.filter(p => p.state !== "hidden"),
});

const WORDS: Record<string, string> = {
  works: "work", videos: "video", notes: "note", products: "product", pictures: "picture", tools: "tool", includes: "line", src: "file", alt: "description",
  id: "address", app: "program", next: "next series", site: "about", policies: "policies",
};
/** Turns "works.2.title" into words a person can use. */
export function explainErrors(error: z.ZodError): string[] {
  return error.issues.map(issue => {
    const parts: string[] = [];
    for (const key of issue.path) {
      if (typeof key === "number") parts.push(`${parts.pop() ?? "item"} ${key + 1}`);
      else parts.push(WORDS[String(key)] ?? String(key));
    }
    const path = parts.join(", ");
    return path ? `${path.charAt(0).toUpperCase()}${path.slice(1)}: ${issue.message}` : issue.message;
  });
}

/** "Pasta la vista!" becomes "pasta-la-vista". */
export const toSlug = (text: string) => text.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");

/** Reads the id out of any kind of YouTube link. */
export const youtubeId = (text: string) => /(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([\w-]{11})(?![\w-])/.exec(text)?.[1] ?? (/^[\w-]{11}$/.test(text.trim()) ? text.trim() : "");

export const rupees = (amount: number) => (amount === 0 ? "Free" : `₹${amount.toLocaleString("en-IN")}`);
