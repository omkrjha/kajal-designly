import { type Connection, Schema } from "mongoose";
import type { SessionRepository } from "../domain/account.ts";

interface SessionRecord { _id: string; accountId: string; expiresAt: Date }

const recordSchema = new Schema<SessionRecord>({
  _id: { type: String, required: true },
  accountId: { type: String, required: true, index: true },
  // MongoDB deletes each session by itself once this time has passed
  expiresAt: { type: Date, required: true, expires: 0 },
}, { versionKey: false });

export function createMongoSessionRepository(connection: Connection): SessionRepository {
  const records = connection.model<SessionRecord>("Session", recordSchema, "sessions");
  return {
    async add(tokenHash, accountId, expiresAt) { await records.create({ _id: tokenHash, accountId, expiresAt }); },
    async findAccountId(tokenHash, now) { return (await records.findOne({ _id: tokenHash, expiresAt: { $gt: now } }).lean<SessionRecord>())?.accountId ?? null; },
    async remove(tokenHash) { await records.deleteOne({ _id: tokenHash }); },
    async removeAllOf(accountId) { await records.deleteMany({ accountId }); },
  };
}
