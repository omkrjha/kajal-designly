interface FilterProps { label: string; value: string; options: { value: string; text: string }[]; onChange(value: string): void }

export const Filter = ({ label, value, options, onChange }: FilterProps) => (
  <div role="group" aria-label={label} className="flex flex-wrap gap-2">
    {options.map(o => (
      <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)} className="min-h-11 rounded-k bg-mist px-4 font-semibold transition-colors hover:bg-haze aria-pressed:bg-blue aria-pressed:text-paper">{o.text}</button>
    ))}
  </div>
);
