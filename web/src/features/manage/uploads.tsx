import type { Picture, ProductFile } from "@kajal/content";
import { type ReactNode, useEffect, useId, useState } from "react";
import { fileSize } from "@/features/shop/OrderPage";
import { IconButton, TextField } from "@/shared/form/fields";
import { problemsOf } from "@/shared/requests";
import { Problems } from "@/shared/ui";
import { api } from "./api";

/** A button that opens the file picker, and says what goes wrong. */
function Upload({ children, accept, many = false, onFile }: { children: ReactNode; accept?: string; many?: boolean; onFile(file: File): Promise<void> }) {
  const id = useId(), [busy, setBusy] = useState(false), [problems, setProblems] = useState<string[]>([]);
  async function take(files: File[]) {
    setBusy(true); setProblems([]);
    try { for (const file of files) await onFile(file); } catch (error) { setProblems(problemsOf(error)); }
    setBusy(false);
  }
  return (
    <div className="space-y-2">
      <input id={id} type="file" accept={accept} multiple={many} disabled={busy} className="peer sr-only" onChange={e => { const files = [...e.target.files ?? []]; e.target.value = ""; void take(files); }} />
      <label htmlFor={id} className="button-plain cursor-pointer peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-blue">{busy ? "Uploading" : children}</label>
      <Problems list={problems} />
    </div>
  );
}

const IMAGES = "image/png,image/jpeg,image/webp";
export const noPicture: Picture = { src: "", alt: "", ratio: 1 };

export function PictureField({ label, value, onChange }: { label: string; value: Picture; onChange(value: Picture): void }) {
  return (
    <fieldset>
      <legend className="font-semibold">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-5">
        {value.src && <img src={value.src} alt="" className="h-36 max-w-60 rounded-k object-contain" />}
        <div className="min-w-60 flex-1 space-y-3">
          <Upload accept={IMAGES} onFile={async file => onChange({ ...value, ...await api.addPicture(file) })}>{value.src ? "Choose another picture" : "Choose a picture"}</Upload>
          <TextField label="What the picture shows" value={value.alt} onChange={alt => onChange({ ...value, alt })} hint="For people who can’t see it, and for Google." />
        </div>
      </div>
    </fieldset>
  );
}

export function PicturesField({ label, hint, value, onChange, most }: { label: string; hint?: string; value: Picture[]; onChange(change: (now: Picture[]) => Picture[]): void; most: number }) {
  const swap = (i: number, by: number) => onChange(now => { const next = [...now], [item] = next.splice(i, 1); next.splice(i + by, 0, item!); return next; });
  return (
    <fieldset className="space-y-3">
      <legend className="font-semibold">{label}</legend>
      {hint && <p className="opacity-75">{hint}</p>}
      {value.map((p, i) => (
        <div key={p.src} className="flex flex-wrap items-center gap-3 rounded-k bg-mist p-3">
          <img src={p.src} alt="" className="h-20 w-20 rounded-lg object-cover" />
          <input aria-label={`What picture ${i + 1} shows`} placeholder="What the picture shows" value={p.alt} maxLength={300} className="field mt-0! min-w-40 flex-1" onChange={e => onChange(now => now.map((old, k) => (k === i ? { ...old, alt: e.target.value } : old)))} />
          <IconButton icon="up" label={`Move picture ${i + 1} up`} disabled={i === 0} onClick={() => swap(i, -1)} />
          <IconButton icon="down" label={`Move picture ${i + 1} down`} disabled={i === value.length - 1} onClick={() => swap(i, 1)} />
          <IconButton icon="bin" label={`Delete picture ${i + 1}`} onClick={() => onChange(now => now.filter((_, k) => k !== i))} />
        </div>
      ))}
      {value.length < most && <Upload accept={IMAGES} many onFile={async file => { const added = await api.addPicture(file); onChange(now => [...now, { ...added, alt: "" }].slice(0, most)); }}>Add pictures</Upload>}
    </fieldset>
  );
}

export function FilmField({ value, onChange }: { value: string; onChange(value: string): void }) {
  return (
    <fieldset>
      <legend className="font-semibold">Film</legend>
      <p className="opacity-75">Only for motion work. An MP4 file of at most 15 MB.</p>
      <div className="mt-2 flex flex-wrap items-start gap-4">
        {value && <video src={value} controls muted preload="metadata" className="h-36 rounded-k" />}
        <Upload accept="video/mp4" onFile={async file => onChange(await api.addFilm(file))}>{value ? "Choose another film" : "Choose a film"}</Upload>
        {value && <button type="button" className="button-plain" onClick={() => onChange("")}>Remove the film</button>}
      </div>
    </fieldset>
  );
}

/** What buyers download. These are stored at once, without the Save button. */
export function ProductFiles({ productId }: { productId: string }) {
  const [files, setFiles] = useState<ProductFile[] | null>(null), [problems, setProblems] = useState<string[]>([]);
  useEffect(() => { let current = true; api.files(productId).then(list => { if (current) setFiles(list); }, (error: unknown) => { if (current) setProblems(problemsOf(error)); }); return () => { current = false; }; }, [productId]);
  const remove = async (file: ProductFile) => {
    if (!confirm(`Delete ${file.name}? People who bought it can’t download it any more.`)) return;
    try { await api.removeFile(productId, file.id); setFiles(list => list?.filter(f => f.id !== file.id) ?? null); } catch (error) { setProblems(problemsOf(error)); }
  };
  return (
    <fieldset className="space-y-3">
      <legend className="font-semibold">Files for buyers</legend>
      <p className="opacity-75">ZIP, PDF or design files, at most 60 MB each. They are stored at once and have no public address.</p>
      {files?.map(f => <div key={f.id} className="flex items-center gap-3 rounded-k bg-mist p-3"><span className="min-w-0 flex-1 break-words"><strong>{f.name}</strong> {fileSize(f.size)}</span><IconButton icon="bin" label={`Delete ${f.name}`} onClick={() => void remove(f)} /></div>)}
      <Problems list={problems} />
      <Upload many onFile={async file => { const added = await api.addFile(productId, file); setFiles(list => [...list ?? [], added]); }}>Add files</Upload>
    </fieldset>
  );
}
