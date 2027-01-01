import { type Connection, Schema, type Types } from "mongoose";
import type { PictureRepository, StoredPicture } from "../domain/picture.ts";

interface PictureRecord extends StoredPicture { _id: Types.ObjectId }

const recordSchema = new Schema<PictureRecord>({
  type: { type: String, required: true },
  bytes: { type: Buffer, required: true },
}, { timestamps: true, versionKey: false });

/** Pictures fit in the database, so there is no separate file service to pay for or look after. */
export function createMongoPictureRepository(connection: Connection): PictureRepository {
  const records = connection.model<PictureRecord>("Picture", recordSchema, "pictures");
  return {
    async add(picture) { return String((await records.create(picture))._id); },
    async find(id) {
      const record = await records.findById(id);
      return record && { type: record.type, bytes: record.bytes };
    },
  };
}
