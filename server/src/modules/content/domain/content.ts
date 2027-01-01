import type { Content } from "@kajal/content";

/** The revision goes up with every save, so two open tabs can't overwrite each other unnoticed. */
export interface StoredContent { revision: number; content: Content }

export interface ContentRepository {
  read(): Promise<StoredContent | null>;
  /** Does nothing if there is content already. */
  addFirst(content: Content): Promise<void>;
  /** Returns false if someone saved in between. */
  replace(revision: number, content: Content): Promise<boolean>;
}
