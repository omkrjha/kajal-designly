import { type Content, publicContent } from "@kajal/content";
import { AppError } from "../../../shared/errors.ts";
import type { ContentRepository, StoredContent } from "../domain/content.ts";

export type ContentService = ReturnType<typeof createContentService>;

export function createContentService(repository: ContentRepository, first: Content) {
  async function read(): Promise<StoredContent> {
    const stored = await repository.read();
    if (stored) return stored;
    await repository.addFirst(first);
    return await repository.read() ?? { revision: 1, content: first };
  }
  return {
    read,
    readPublic: async () => publicContent((await read()).content),
    async save(revision: number, content: Content): Promise<number> {
      if (!await repository.replace(revision, content)) throw new AppError(409, "Someone else saved a change after you opened this page. Copy your text, reload the page, and make the change again.");
      return revision + 1;
    },
  };
}
