import { type Connection, Schema, type Types } from "mongoose";
import type { MessageRepository } from "../domain/message.ts";

interface MessageRecord { _id: Types.ObjectId; name: string; email: string; text: string; read: boolean; createdAt: Date }
const text = { type: String, required: true };
const recordSchema = new Schema<MessageRecord>({ name: text, email: text, text, read: { type: Boolean, default: false } }, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

export function createMongoMessageRepository(connection: Connection): MessageRepository {
  const records = connection.model<MessageRecord>("Message", recordSchema, "messages");
  return {
    async add(message) { return String((await records.create(message))._id); },
    async latest(limit) {
      const list = await records.find().sort({ _id: -1 }).limit(limit).lean<MessageRecord[]>();
      return list.map(({ _id, createdAt, ...rest }) => ({ ...rest, id: String(_id), sentAt: createdAt.toISOString() }));
    },
    async setRead(id, read) { return (await records.updateOne({ _id: id }, { read })).matchedCount === 1; },
    async remove(id) { return (await records.deleteOne({ _id: id })).deletedCount === 1; },
  };
}
