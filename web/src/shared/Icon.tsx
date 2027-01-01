/** Small drawings on a 24 by 24 grid. */
const ICONS = {
  check: "m4 12.500 5.500 5.500L20 6.500", cross: "M5 5l14 14M19 5L5 19", plus: "M12 4v16M4 12h16",
  up: "M12 20V5M5.500 11 12 4.500 18.500 11", down: "M12 4v15M5.500 13l6.500 6.500 6.500-6.500",
  left: "M20 12H5M11 5.500 4.500 12 11 18.500", right: "M4 12h15M13 5.500 19.500 12 13 18.500",
  bin: "M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13", menu: "M3 7h18M3 17h18",
} as const;
export type IconName = keyof typeof ICONS;

export const Icon = ({ name, className = "size-5" }: { name: IconName; className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}><path d={ICONS[name]} /></svg>
);
