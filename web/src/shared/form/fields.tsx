import { type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";
import { Icon, type IconName } from "@/shared/Icon";

interface FieldProps {
  label: string; value: string; onChange(value: string): void;
  hint?: string; type?: string; long?: boolean; limit?: number; placeholder?: string; autoComplete?: string; required?: boolean;
}

export function TextField({ label, value, onChange, hint, type = "text", long = false, limit = long ? 3000 : 300, ...rest }: FieldProps) {
  const id = useId();
  const shared = { id, value, className: "field", maxLength: limit, "aria-describedby": hint ? `${id}-hint` : undefined, onChange: (e: { target: { value: string } }) => onChange(e.target.value), ...rest };
  return (
    <div>
      <label htmlFor={id} className="font-semibold">{label}</label>
      {long ? <textarea rows={3} {...shared} /> : <input type={type} {...shared} />}
      {hint && <p id={`${id}-hint`} className="mt-1 opacity-75">{hint}</p>}
    </div>
  );
}

export function IconButton({ icon, label, ...rest }: { icon: IconName; label: string; disabled?: boolean; onClick(): void }) {
  return <button type="button" aria-label={label} title={label} className="button-plain w-11 shrink-0 px-0" {...rest}><Icon name={icon} className="size-4" /></button>;
}

interface LinesProps { label: string; hint?: string; value: string[]; onChange(value: string[]): void; add: string; placeholder?: string; long?: boolean; most: number }

/** A list of texts. Enter starts the next one, Backspace in an empty one removes it, and a pasted list is split into lines. */
export function LinesField({ label, hint, value, onChange, add, placeholder, long = false, most }: LinesProps) {
  const list = useRef<HTMLDivElement>(null);
  const focus = (i: number) => requestAnimationFrame(() => list.current?.querySelectorAll<HTMLElement>(".field")[i]?.focus());
  const insert = (at: number, texts: string[]) => { onChange([...value.slice(0, at), ...texts, ...value.slice(at)].slice(0, most)); focus(Math.min(at + texts.length, most) - 1); };
  const remove = (i: number) => onChange(value.filter((_, k) => k !== i));
  const keys = (e: KeyboardEvent, i: number) => {
    if (e.nativeEvent.isComposing) return; // choosing a word while typing Hindi, Japanese and others
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (value.length < most) insert(i + 1, [""]); }
    if (e.key === "Backspace" && !value[i] && value.length > 1) { e.preventDefault(); remove(i); focus(Math.max(0, i - 1)); }
  };
  return (
    <fieldset>
      <legend className="font-semibold">{label}s</legend>
      {hint && <p className="text-soft">{hint}</p>}
      <div ref={list} className="space-y-2">
        {value.map((text, i) => {
          const shared = {
            "aria-label": `${label} ${i + 1}`, value: text, placeholder, className: "field", maxLength: long ? 3000 : 300,
            onChange: (e: { target: { value: string } }) => onChange(value.map((old, k) => (k === i ? e.target.value : old))),
            onKeyDown: (e: KeyboardEvent) => keys(e, i),
            onPaste: (e: React.ClipboardEvent) => {
              const lines = e.clipboardData.getData("text").split(/\r?\n/).map(line => line.replace(/^\s*[•\-–*▪●]\s*/, "").trim()).filter(Boolean);
              if (lines.length < 2 || text) return;
              e.preventDefault();
              onChange([...value.slice(0, i), ...lines, ...value.slice(i + 1)].slice(0, most));
            },
          };
          return (
            <div key={i} className="flex items-start gap-2">
              {long ? <textarea rows={1} {...shared} /> : <input {...shared} />}
              <span className="mt-2"><IconButton icon="cross" label={`Delete ${label.toLowerCase()} ${i + 1}`} onClick={() => remove(i)} /></span>
            </div>
          );
        })}
      </div>
      {value.length < most && <button type="button" className="button-plain mt-2" onClick={() => insert(value.length, [""])}><Icon name="plus" className="size-3.5" />{add}</button>}
    </fieldset>
  );
}

interface CardsProps<T> { items: T[]; name(item: T): string; noun: string; create(): T; onChange(items: T[]): void; most?: number; /** New things go to the top of the list. */ first?: boolean; children(item: T, change: (part: Partial<T>) => void, index: number): ReactNode }

let made = 0;
const newKey = () => ++made;

/** A list of larger things, such as jobs, that can be added, edited, moved and deleted. */
export function Cards<T extends object>({ items, name, noun, create, onChange, most = 30, first = false, children }: CardsProps<T>) {
  // Items have no id of their own. These keys travel with them, so an open card stays open when it moves.
  const [keys, setKeys] = useState(() => items.map(newKey));
  const [opened, setOpened] = useState<number | undefined>(items.length === 1 ? keys[0] : undefined);
  if (keys.length !== items.length) setKeys(items.map((_, i) => keys[i] ?? newKey()));

  const move = (from: number, to: number) => {
    const swap = <V,>(list: V[]) => { const next = [...list], [item] = next.splice(from, 1); next.splice(to, 0, item as V); return next; };
    setKeys(swap(keys)); onChange(swap(items));
  };
  const add = () => { const key = newKey(); setKeys(first ? [key, ...keys] : [...keys, key]); setOpened(key); onChange(first ? [create(), ...items] : [...items, create()]); };
  const addButton = items.length < most && <button type="button" className="button" onClick={add}><Icon name="plus" className="size-4" />Add {/^[aeiou]/.test(noun) ? "an" : "a"} {noun}</button>;
  const remove = (i: number) => { setKeys(keys.filter((_, k) => k !== i)); onChange(items.filter((_, k) => k !== i)); };

  return (
    <div className="space-y-3">
      {first && addButton}
      {items.map((item, i) => {
        const title = name(item).trim() || `New ${noun}`, key = keys[i], open = key === opened;
        return (
          <section key={key} className="rounded-k border-2 border-ink/20 bg-white">
            <div className="flex items-center gap-2 p-2 pl-4">
              <h3 className="mr-auto min-w-0 flex-1"><button type="button" aria-expanded={open} className="w-full text-left text-lg leading-tight break-words" onClick={() => setOpened(open ? undefined : key)}>{title}</button></h3>
              <IconButton icon="up" label={`Move ${title} up`} disabled={i === 0} onClick={() => move(i, i - 1)} />
              <IconButton icon="down" label={`Move ${title} down`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)} />
              <IconButton icon="bin" label={`Delete ${title}`} onClick={() => { if (confirm(`Delete ${title}?`)) remove(i); }} />
            </div>
            {open && <div className="space-y-4 border-t-2 border-ink/20 p-4">{children(item, part => onChange(items.map((old, k) => (k === i ? { ...old, ...part } : old))), i)}</div>}
          </section>
        );
      })}
      {!first && addButton}
    </div>
  );
}

interface ChoiceProps<T extends string> { label: string; value: T; options: { value: T; text: string }[]; onChange(value: T): void }

/** A few choices next to each other, one of which is on. */
export function Choice<T extends string>({ label, value, options, onChange }: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset>
      <legend className="font-semibold">{label}</legend>
      <div className="mt-1 inline-flex flex-wrap overflow-hidden rounded-k border-2 border-ink bg-white text-ink">
        {options.map(option => (
          <label key={option.value} className="cursor-pointer border-ink px-4 py-2.5 font-semibold not-first:border-l-2 has-checked:bg-ink has-checked:text-white has-focus-visible:outline-3 has-focus-visible:-outline-offset-4">
            <input type="radio" name={name} className="sr-only" checked={option.value === value} onChange={() => onChange(option.value)} />{option.text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A whole number. The text someone is typing may be empty for a moment, so it is kept apart from the number. */
export function NumberField({ label, value, onChange, hint, before }: { label: string; value: number; onChange(value: number): void; hint?: string; before?: string }) {
  const [typed, setTyped] = useState(String(value));
  if (typed !== "" && Number(typed) !== value) setTyped(String(value));
  return <TextField label={before ? `${label} (${before})` : label} type="number" limit={9} value={typed} {...(hint && { hint })} onChange={text => { setTyped(text); onChange(text === "" ? 0 : Math.round(Number(text))); }} />;
}

export const Tick = ({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange(on: boolean): void }) => (
  <label className="flex cursor-pointer gap-3"><input type="checkbox" className="mt-0.5 size-6 shrink-0 accent-blue" checked={checked} onChange={e => onChange(e.target.checked)} /><span><strong>{label}</strong>{hint && <span className="block text-soft">{hint}</span>}</span></label>
);
