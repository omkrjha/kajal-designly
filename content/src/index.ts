import raw from "../content.json" with { type: "json" };
import { type Content, contentSchema } from "./schema.ts";

export * from "./messages.ts";
export * from "./pages.ts";
export * from "./schema.ts";
/** content.json: fills an empty database, and is what visitors see while the server is asleep or away. */
export const builtInContent: Content = contentSchema.parse(raw);
