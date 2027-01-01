import { builtInContent, type Content, contentSchema, publicContent } from "@kajal/content";
import { useSyncExternalStore } from "react";
import { request } from "@/shared/requests";
import { API, dataSource } from "@/shared/settings";

const KEY = "kajal-content-2";

/** What this browser saw last time, if it still follows the rules. */
function remembered(): Content | null {
  try {
    const result = contentSchema.safeParse(JSON.parse(localStorage.getItem(KEY) ?? "null"));
    return result.success ? result.data : null;
  } catch { return null; }
}

// The page is there at once, with what it knows. The server may need a minute to wake up, so nobody waits for it.
let content = (dataSource === "api" && remembered()) || publicContent(builtInContent);
const listeners = new Set<() => void>();

/** Asks the server for the newest content. If there is no answer, everything stays as it is. */
export async function refreshContent(): Promise<void> {
  if (dataSource !== "api") return;
  const result = contentSchema.safeParse(await request<unknown>(`${API}/content`).catch(() => null));
  if (!result.success) return;
  const text = JSON.stringify(result.data);
  try { localStorage.setItem(KEY, text); } catch { /* private window, or no room */ }
  if (text === JSON.stringify(content)) return;
  content = result.data;
  for (const tell of listeners) tell();
}

export const useContent = () => useSyncExternalStore(tell => { listeners.add(tell); return () => listeners.delete(tell); }, () => content);
