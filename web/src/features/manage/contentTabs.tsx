import { APPS, type Content, KINDS, kinds, type Note, POLICY_TITLES, type PolicyId, type Product, type SaleState, STATES, toSlug, type Video, type Work, youtubeId } from "@kajal/content";
import { Cards, Choice, LinesField, NumberField, TextField, Tick } from "@/shared/form/fields";
import { FilmField, noPicture, PictureField, PicturesField, ProductFiles } from "./uploads";

export interface TabProps {
  content: Content;
  /** Takes the newest content, so two uploads at the same time can't undo each other. */
  change(edit: (now: Content) => Content): void;
  saved: Content;
}

/** The address follows the title until the thing is saved for the first time. After that it stays, so links keep working. */
const AddressField = ({ id, title, start, fixed, onChange }: { id: string; title: string; start: string; fixed: boolean; onChange(id: string): void }) => (
  <TextField label="Address" value={id} onChange={onChange} limit={80} hint={fixed ? `kajaldesignly.com${start}${id}. If you change this, old links stop working.` : `kajaldesignly.com${start}${id || toSlug(title) || "..."}`} />
);
const follow = <T extends { id: string; title: string }>(item: T, title: string, fixed: boolean): Partial<T> => ({ title, ...(!fixed && (item.id === "" || item.id === toSlug(item.title)) && { id: toSlug(title) }) }) as Partial<T>;

const newWork = (): Work => ({ id: "", title: "", kind: "poster", summary: "", story: "", tools: [], cover: noPicture, pictures: [], video: "", onHome: true, jigsaw: false, hidden: false });

export function WorkTab({ content, change, saved }: TabProps) {
  return (
    <Cards items={content.works} name={w => `${w.title}${w.hidden ? " (hidden)" : ""}`} noun="piece of work" most={200} create={newWork} first onChange={works => change(now => ({ ...now, works }))}>
      {(w, set, i) => {
        const fixed = saved.works.some(s => s.id === w.id);
        const update = (edit: (now: Work) => Partial<Work>) => change(now => ({ ...now, works: now.works.map((old, k) => (k === i ? { ...old, ...edit(old) } : old)) }));
        return (
          <>
            <TextField label="Title" value={w.title} onChange={title => set(follow(w, title, fixed))} limit={100} />
            <Choice label="Kind" value={w.kind} options={kinds.map(k => ({ value: k, text: KINDS[k] }))} onChange={kind => set({ kind })} />
            <PictureField label="Main picture" value={w.cover} onChange={cover => update(() => ({ cover }))} />
            <TextField label="One sentence about it" value={w.summary} onChange={summary => set({ summary })} />
            <TextField label="More about it" long value={w.story} onChange={story => set({ story })} limit={6000} hint="What was it for? What did you try? Leave an empty line between paragraphs." />
            <LinesField label="Program" value={w.tools} onChange={tools => set({ tools })} add="Add a program" placeholder="Photoshop" most={8} />
            <PicturesField label="More pictures" hint="For a carousel: the slides after the first one." value={w.pictures} onChange={edit => update(now => ({ pictures: edit(now.pictures) }))} most={20} />
            <FilmField value={w.video} onChange={video => update(() => ({ video }))} />
            <Tick label="Show on the home page" checked={w.onHome} onChange={onHome => set({ onHome })} />
            <Tick label="Use as a jigsaw at the top of the home page" hint="Best for portrait pictures of 1080 by 1350 pixels." checked={w.jigsaw} onChange={jigsaw => set({ jigsaw })} />
            <Tick label="Hide from visitors" checked={w.hidden} onChange={hidden => set({ hidden })} />
            <AddressField id={w.id} title={w.title} start="/work/" fixed={fixed} onChange={id => set({ id })} />
          </>
        );
      }}
    </Cards>
  );
}

export function VideosTab({ content, change }: TabProps) {
  return (
    <Cards items={content.videos} name={v => v.title} noun="video" most={500} create={(): Video => ({ id: "", title: "", app: "Photoshop", short: true })} first onChange={videos => change(now => ({ ...now, videos }))}>
      {(v, set) => (
        <>
          <TextField label="Link on YouTube" value={v.id && youtubeId(v.id) === v.id ? `https://www.youtube.com/watch?v=${v.id}` : v.id} onChange={text => set({ id: youtubeId(text) || text, ...(text.includes("/shorts/") && { short: true }) })} hint="Paste the link of the video or the Short. The cover comes from YouTube." />
          <TextField label="Title" value={v.title} onChange={title => set({ title })} limit={120} />
          <Choice label="Program" value={v.app} options={APPS.map(a => ({ value: a, text: a }))} onChange={app => set({ app })} />
          <Tick label="This is a Short" hint="A Short is taller than it is wide." checked={v.short} onChange={short => set({ short })} />
        </>
      )}
    </Cards>
  );
}

const WRITING = "An empty line starts a new paragraph. ## makes a heading. Lines that start with - make a list.";

export function NotesTab({ content, change, saved }: TabProps) {
  return (
    <Cards items={content.notes} name={n => `${n.title}${n.hidden ? " (hidden)" : ""}`} noun="note" most={300} create={(): Note => ({ id: "", title: "", date: new Date().toLocaleDateString("en-CA"), summary: "", body: "", hidden: false })} first onChange={notes => change(now => ({ ...now, notes }))}>
      {(n, set) => {
        const fixed = saved.notes.some(s => s.id === n.id);
        return (
          <>
            <TextField label="Title" value={n.title} onChange={title => set(follow(n, title, fixed))} limit={140} />
            <TextField label="Date" type="date" value={n.date} onChange={date => set({ date })} />
            <TextField label="One or two sentences for the list" value={n.summary} onChange={summary => set({ summary })} />
            <TextField label="Text" long value={n.body} onChange={body => set({ body })} limit={30_000} hint={`${WRITING} ![what it shows](https://link-to-picture) puts a picture on its own line.`} />
            <Tick label="Hide from visitors" checked={n.hidden} onChange={hidden => set({ hidden })} />
            <AddressField id={n.id} title={n.title} start="/learn/" fixed={fixed} onChange={id => set({ id })} />
          </>
        );
      }}
    </Cards>
  );
}

const newProduct = (): Product => ({ id: "", title: "", kind: "", summary: "", details: "", includes: [], price: 0, pictures: [], demo: "", elsewhere: "", state: "hidden" });

export function ShopTab({ content, change, saved }: TabProps) {
  return (
    <Cards items={content.products} name={p => `${p.title} (${STATES[p.state].toLowerCase()})`} noun="product" most={100} create={newProduct} first onChange={products => change(now => ({ ...now, products }))}>
      {(p, set, i) => {
        const fixed = saved.products.some(s => s.id === p.id);
        return (
          <>
            <TextField label="Title" value={p.title} onChange={title => set(follow(p, title, fixed))} limit={100} />
            <Choice label="Visitors see it as" value={p.state} options={(Object.keys(STATES) as SaleState[]).map(s => ({ value: s, text: STATES[s] }))} onChange={state => set({ state })} />
            <TextField label="What it is" value={p.kind} onChange={kind => set({ kind })} placeholder="Ebook" limit={40} />
            <NumberField label="Price" before="₹, 0 is free" value={p.price} onChange={price => set({ price })} />
            <TextField label="One sentence about it" value={p.summary} onChange={summary => set({ summary })} />
            <TextField label="More about it" long value={p.details} onChange={details => set({ details })} limit={8000} hint={WRITING} />
            <LinesField label="Thing in the box" value={p.includes} onChange={includes => set({ includes })} add="Add a line" most={20} />
            <PicturesField label="Pictures" hint="The first one is the cover. Landscape pictures look best." value={p.pictures} onChange={edit => change(now => ({ ...now, products: now.products.map((old, k) => (k === i ? { ...old, pictures: edit(old.pictures) } : old)) }))} most={8} />
            {fixed ? <ProductFiles productId={p.id} /> : <p className="rounded-k bg-mist p-4">Save the product first. Then you can add the files for buyers here.</p>}
            <TextField label="Link to try it" value={p.demo} onChange={demo => set({ demo })} placeholder="https://" limit={500} />
            <TextField label="Sell it somewhere else" value={p.elsewhere} onChange={elsewhere => set({ elsewhere })} placeholder="https://" limit={500} hint="Only if another shop, such as Gumroad or Topmate, takes the payment. The button then goes there." />
            {!fixed && <AddressField id={p.id} title={p.title} start="/shop/" fixed={fixed} onChange={id => set({ id })} />}
          </>
        );
      }}
    </Cards>
  );
}

export function AboutTab({ content: { site }, change }: TabProps) {
  const set = (part: Partial<typeof site>) => change(now => ({ ...now, site: { ...now.site, ...part } }));
  return (
    <div className="space-y-5">
      <TextField label="Headline" long value={site.headline} onChange={headline => set({ headline })} limit={120} hint="One sentence per line." />
      <TextField label="Introduction under the headline" long value={site.intro} onChange={intro => set({ intro })} limit={400} />
      <TextField label="What Google shows" long value={site.description} onChange={description => set({ description })} limit={200} />
      <TextField label="The large sentence next to your photo" long value={site.statement} onChange={statement => set({ statement })} />
      <PictureField label="Your photo" value={site.photo} onChange={photo => set({ photo })} />
      <TextField label="About you" long value={site.about} onChange={about => set({ about })} />
      <TextField label="Next series, title" value={site.next.title} onChange={title => set({ next: { ...site.next, title } })} limit={120} hint="Leave it empty to hide this part of the Learn page." />
      <TextField label="Next series, text" long value={site.next.text} onChange={text => set({ next: { ...site.next, text } })} limit={600} />
      <TextField label="Contact form, title" value={site.contact.title} onChange={title => set({ contact: { ...site.contact, title } })} limit={100} />
      <TextField label="Contact form, text" long value={site.contact.text} onChange={text => set({ contact: { ...site.contact, text } })} limit={400} />
      <TextField label="Email address" type="email" value={site.email} onChange={email => set({ email })} hint="Everyone can see it. Leave it empty to use only the form." />
      {(["youtube", "instagram", "linkedin", "behance"] as const).map(key => <TextField key={key} label={`Link to ${{ youtube: "YouTube", instagram: "Instagram", linkedin: "LinkedIn", behance: "Behance" }[key]}`} value={site[key]} onChange={text => set({ [key]: text })} placeholder="https://" limit={500} />)}
      <TextField label="Name of the website" value={site.name} onChange={name => set({ name })} limit={60} />
    </div>
  );
}

export function PoliciesTab({ content: { policies }, change }: TabProps) {
  return (
    <div className="space-y-5">
      <p>Check these texts before you sell anything. Razorpay asks for the privacy, terms and refund pages when you open an account.</p>
      {(Object.keys(POLICY_TITLES) as PolicyId[]).map(id => <TextField key={id} label={POLICY_TITLES[id]} long value={policies[id]} onChange={text => change(now => ({ ...now, policies: { ...now.policies, [id]: text } }))} limit={20_000} hint={WRITING} />)}
    </div>
  );
}
