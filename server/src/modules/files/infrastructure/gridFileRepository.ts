import { pipeline } from "node:stream/promises";
import type { ProductFile } from "@kajal/content";
import mongoose, { type Connection } from "mongoose";
import type { FileRepository } from "../domain/file.ts";

const { GridFSBucket, ObjectId } = mongoose.mongo;
const PART = 255 * 1024;
interface Stored { _id: InstanceType<typeof ObjectId>; filename: string; length: number }
const toDomain = ({ _id, filename, length }: Stored): ProductFile => ({ id: String(_id), name: filename, size: length });

/** MongoDB cuts large files into parts (GridFS), so they fit in the same database as everything else. */
export function createGridFileRepository(connection: Connection): FileRepository {
  const bucket = () => new GridFSBucket(connection.db!, { bucketName: "productFiles", chunkSizeBytes: PART });
  const find = async (productId: string, id: string) =>
    ObjectId.isValid(id) ? (await bucket().find({ _id: new ObjectId(id), "metadata.productId": productId }).toArray())[0] ?? null : null;
  return {
    async add(productId, name, data) {
      const upload = bucket().openUploadStream(name, { metadata: { productId } });
      try { await pipeline(data, upload); } catch (error) { await upload.abort().catch(() => undefined); throw error; }
      return { id: String(upload.id), name, size: upload.length };
    },
    async list(productId) { return (await bucket().find({ "metadata.productId": productId }).sort({ _id: 1 }).toArray()).map(toDomain); },
    async open(productId, id) {
      const stored = await find(productId, id);
      return stored && { file: toDomain(stored), read: (start, end) => bucket().openDownloadStream(stored._id, { start, end }) };
    },
    async remove(productId, id) {
      const stored = await find(productId, id);
      if (stored) await bucket().delete(stored._id);
      return stored !== null;
    },
  };
}
