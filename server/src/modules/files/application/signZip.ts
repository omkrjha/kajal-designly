import { Readable } from "node:stream";
import { crc32 } from "node:zlib";

/** Reads a part of a stored file. `end` is not included. */
export type ReadPart = (start: number, end: number) => Readable;

const END = 0x06054b50, LOCAL = 0x04034b50, CENTRAL = 0x02014b50, END_SIZE = 22;
const MOST_CONTENTS = 16 * 1024 * 1024;

async function collect(data: Readable): Promise<Buffer> {
  const parts: Buffer[] = [];
  for await (const part of data) parts.push(part as Buffer);
  return Buffer.concat(parts);
}

/**
 * Adds a small text file to a ZIP while it is sent, without unpacking it or keeping it in memory.
 * A ZIP has its table of contents at the end, so the new file goes right before it.
 * Returns null if this is not a plain ZIP. It is then sent as it is.
 */
export async function signZip(size: number, read: ReadPart, name: string, text: string): Promise<{ size: number; data: Readable } | null> {
  if (size < END_SIZE) return null;
  const tailStart = Math.max(0, size - END_SIZE - 0xffff), tail = await collect(read(tailStart, size));
  let at = tail.length - END_SIZE;
  while (at >= 0 && !(tail.readUInt32LE(at) === END && at + END_SIZE + tail.readUInt16LE(at + 20) === tail.length)) at--;
  if (at < 0) return null;
  const end = tail.subarray(at), count = end.readUInt16LE(10), contentsSize = end.readUInt32LE(12), contentsStart = end.readUInt32LE(16);
  // Split files, ZIP64 and files with something in front of them are rare, and not worth the risk of breaking them
  const isPlain = end.readUInt32LE(4) === 0 && count === end.readUInt16LE(8) && count < 0xfffe && contentsStart + contentsSize === tailStart + at;
  if (!isPlain || contentsStart === 0 || contentsSize > MOST_CONTENTS) return null;

  const contents = await collect(read(contentsStart, contentsStart + contentsSize));
  const label = Buffer.from(name), body = Buffer.from(text);
  // Version 2.0, names in UTF-8, not compressed, 1 January 1980
  const facts = Buffer.alloc(26);
  facts.writeUInt16LE(20, 0); facts.writeUInt16LE(0x0800, 2); facts.writeUInt16LE(0x0021, 8);
  facts.writeUInt32LE(crc32(body), 10); facts.writeUInt32LE(body.length, 14); facts.writeUInt32LE(body.length, 18); facts.writeUInt16LE(label.length, 22);

  const local = Buffer.concat([Buffer.alloc(4), facts, label, body]);
  local.writeUInt32LE(LOCAL, 0);
  const entry = Buffer.concat([Buffer.alloc(6), facts, Buffer.alloc(14), label]);
  entry.writeUInt32LE(CENTRAL, 0); entry.writeUInt16LE(20, 4); entry.writeUInt32LE(contentsStart, 42);
  const newEnd = Buffer.from(end);
  newEnd.writeUInt16LE(count + 1, 8); newEnd.writeUInt16LE(count + 1, 10);
  newEnd.writeUInt32LE(contentsSize + entry.length, 12); newEnd.writeUInt32LE(contentsStart + local.length, 16);

  async function* pieces() {
    yield* read(0, contentsStart);
    yield Buffer.concat([local, contents, entry, newEnd]);
  }
  return { size: size + local.length + entry.length, data: Readable.from(pieces(), { objectMode: false }) };
}
