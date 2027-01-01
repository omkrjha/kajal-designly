import { type Content, contentSchema } from "@kajal/content";
import { type Connection, Schema } from "mongoose";
import type { ContentRepository } from "../domain/content.ts";

interface ContentRecord { _id: string; revision: number; content: unknown }
const ID = "website";

const recordSchema = new Schema<ContentRecord>({
  _id: { type: String, required: true },
  revision: { type: Number, required: true },
  content: { type: Schema.Types.Mixed, required: true },
}, { timestamps: true, versionKey: false, minimize: false });

/** The whole website is one small document, so a save is always complete. */
export function createMongoContentRepository(connection: Connection): ContentRepository {
  const records = connection.model<ContentRecord>("Content", recordSchema, "content");
  return {
    async read() {
      const record = await records.findById(ID).lean<ContentRecord>();
      return record && { revision: record.revision, content: contentSchema.parse(record.content) };
    },
    async addFirst(content: Content) { await records.updateOne({ _id: ID }, { $setOnInsert: { revision: 1, content } }, { upsert: true }); },
    async replace(revision, content) { return (await records.updateOne({ _id: ID, revision }, { $set: { content, revision: revision + 1 } })).matchedCount === 1; },
  };
}
