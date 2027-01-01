/** A picture or a short MP4 film that visitors may see. */
export interface StoredPicture { type: string; bytes: Buffer }

export interface PictureRepository {
  /** Returns the id of the new picture. */
  add(picture: StoredPicture): Promise<string>;
  find(id: string): Promise<StoredPicture | null>;
}

const startsWith = (bytes: Buffer, text: string, at = 0) => bytes.subarray(at, at + text.length).toString("latin1") === text;

/** Looks at the first bytes of a file, because its name and declared type can say anything. */
export function detectType(bytes: Buffer): string | null {
  if (startsWith(bytes, "\x89PNG\r\n\x1a\n")) return "image/png";
  if (startsWith(bytes, "\xff\xd8\xff")) return "image/jpeg";
  if (startsWith(bytes, "RIFF") && startsWith(bytes, "WEBP", 8)) return "image/webp";
  if (startsWith(bytes, "ftyp", 4)) return "video/mp4";
  return null;
}
