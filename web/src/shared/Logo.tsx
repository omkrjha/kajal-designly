import { MARK, WORD } from "./logoPaths";

export const Mark = ({ className }: { className?: string }) => <svg viewBox={MARK.box} fill="currentColor" aria-hidden="true" className={className}><path d={MARK.path} /></svg>;
export const Wordmark = ({ className }: { className?: string }) => <svg viewBox={WORD.box} fill="currentColor" aria-hidden="true" className={className}><path d={WORD.path} /></svg>;
