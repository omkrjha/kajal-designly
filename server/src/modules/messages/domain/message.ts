import type { Message } from "@kajal/content";

export interface MessageRepository {
  /** Returns its id. */
  add(message: Omit<Message, "id" | "sentAt" | "read">): Promise<string>;
  /** Newest first. */
  latest(limit: number): Promise<Message[]>;
  setRead(id: string, read: boolean): Promise<boolean>;
  remove(id: string): Promise<boolean>;
}
