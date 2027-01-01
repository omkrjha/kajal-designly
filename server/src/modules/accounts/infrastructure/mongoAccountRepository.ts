import { type Connection, isValidObjectId, Schema, type Types } from "mongoose";
import type { Account, AccountRepository } from "../domain/account.ts";

interface AccountRecord { _id: Types.ObjectId; email: string; passwordHash: string }

const recordSchema = new Schema<AccountRecord>({
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
}, { timestamps: true, versionKey: false });

const isDuplicate = (error: unknown) => (error as { code?: unknown }).code === 11000;

export function createMongoAccountRepository(connection: Connection): AccountRepository {
  const records = connection.model<AccountRecord>("Account", recordSchema, "accounts");
  const toDomain = (record: AccountRecord | null): Account | null =>
    record && { id: String(record._id), email: record.email, passwordHash: record.passwordHash };
  return {
    async findByEmail(email) { return toDomain(await records.findOne({ email }).lean<AccountRecord>()); },
    async findById(id) { return isValidObjectId(id) ? toDomain(await records.findById(id).lean<AccountRecord>()) : null; },
    async add(account) {
      await records.init(); // the index that keeps addresses unique has to exist first
      try { return toDomain((await records.create(account)).toObject()); } catch (error) { if (isDuplicate(error)) return null; throw error; }
    },
    async setPassword(id, passwordHash) { await records.updateOne({ _id: id }, { passwordHash }); },
    async keepOnly(id) { await records.deleteMany({ _id: { $ne: id } }); },
  };
}
