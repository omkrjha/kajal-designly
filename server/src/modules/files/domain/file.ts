import type { Readable } from "node:stream";
import type { ProductFile } from "@kajal/content";

/** The files people pay for. Nothing here has a public address. */
export interface FileRepository {
  add(productId: string, name: string, data: Readable): Promise<ProductFile>;
  list(productId: string): Promise<ProductFile[]>;
  /** `read` gives a part of the file; `end` is not included. */
  open(productId: string, id: string): Promise<{ file: ProductFile; read: (start: number, end: number) => Readable } | null>;
  remove(productId: string, id: string): Promise<boolean>;
}
