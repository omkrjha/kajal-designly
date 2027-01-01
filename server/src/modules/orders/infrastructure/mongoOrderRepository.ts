import { type Connection, type QueryFilter, Schema } from "mongoose";
import type { OrderRepository, StoredOrder } from "../domain/order.ts";

interface OrderRecord extends Omit<StoredOrder, "id" | "placedAt" | "openUntil"> { _id: string; placedAt: Date; openUntil: Date | null }

const text = { type: String, default: "" };
const recordSchema = new Schema<OrderRecord>({
  _id: { type: String, required: true },
  code: { type: String, required: true, unique: true },
  productId: text, title: text, price: { type: Number, required: true }, name: text, email: { ...text, index: true },
  state: { type: String, required: true },
  placedAt: { type: Date, required: true, index: true },
  paymentId: text, gatewayId: { type: String, default: null, index: true },
  downloads: { type: Schema.Types.Mixed, default: {} },
  key: { type: String, required: true }, openUntil: { type: Date, default: null }, mail: { type: String, default: "off" },
}, { versionKey: false, minimize: false });

export function createMongoOrderRepository(connection: Connection): OrderRepository {
  const records = connection.model<OrderRecord>("Order", recordSchema, "orders");
  const toDomain = ({ _id, placedAt, openUntil, ...rest }: OrderRecord): StoredOrder => ({ id: _id, placedAt: placedAt.toISOString(), openUntil: openUntil?.toISOString() ?? null, ...rest });
  const date = (text: string | null) => (text ? new Date(text) : null);
  const list = async (filter: QueryFilter<OrderRecord>, limit: number) => (await records.find(filter).sort({ placedAt: -1 }).limit(limit).lean<OrderRecord[]>()).map(toDomain);
  const one = async (filter: QueryFilter<OrderRecord>) => (await list(filter, 1))[0] ?? null;
  return {
    find: id => one({ _id: id }),
    findByGatewayId: gatewayId => one({ gatewayId }),
    findPaid: (email, code) => one({ email, code, state: "paid" }),
    async add({ id, placedAt, openUntil, ...rest }) {
      await records.init(); // the index that keeps order numbers unique has to exist first
      try { await records.create({ _id: id, placedAt: new Date(placedAt), openUntil: date(openUntil), ...rest }); return true; } catch (error) { if ((error as { code?: unknown }).code === 11000) return false; throw error; }
    },
    latest: limit => list({}, limit),
    async setState(id, from, to, { paymentId, openUntil } = {}) { return (await records.updateOne({ _id: id, state: from }, { $set: { state: to, ...(paymentId && { paymentId }), ...(openUntil && { openUntil: date(openUntil) }) } })).matchedCount === 1; },
    async countDownload(id, fileId, most) {
      const field = `downloads.${fileId}`;
      return (await records.updateOne({ _id: id, state: "paid", $or: [{ [field]: { $exists: false } }, { [field]: { $lt: most } }] }, { $inc: { [field]: 1 } })).modifiedCount === 1;
    },
    async setMail(id, mail) { await records.updateOne({ _id: id }, { $set: { mail } }); },
    async renew(id, { key, openUntil }, forgetDownloads) {
      const done = await records.updateOne({ _id: id, state: "paid" }, { $set: { key, openUntil: date(openUntil), ...(forgetDownloads && { downloads: {} }) } });
      return done.matchedCount === 1 ? one({ _id: id }) : null;
    },
  };
}
