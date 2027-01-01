import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const envFile = fileURLToPath(new URL("../.env", import.meta.url));

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().default(4000),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, "must start with mongodb:// or mongodb+srv://"),
  /** Kept apart from the database of the old website, which stays as it is. */
  MONGODB_NAME: z.string().regex(/^[\w-]{1,60}$/, "can only have letters, numbers, _ and -").default("kajal_designly"),
  OWNER_EMAIL: z.email("must be an email address"),
  OWNER_PASSWORD: z.string().min(12, "must have at least 12 characters"),
  /** The address visitors use, like https://kajaldesignly.com. Changes are only accepted from there. */
  SITE_URL: z.union([z.literal(""), z.url()]).default("").transform(url => url.replace(/\/+$/, "")),
  /** How many proxies stand in front of the server. Netlify and Render together are 2. */
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  RAZORPAY_KEY_ID: z.string().trim().default(""),
  RAZORPAY_KEY_SECRET: z.string().trim().default(""),
  RAZORPAY_WEBHOOK_SECRET: z.string().trim().default(""),
  RESEND_API_KEY: z.string().trim().default(""),
  MAIL_FROM: z.string().trim().default("Kajal Designly <hello@kajaldesignly.com>"),
}).refine(c => (c.RAZORPAY_KEY_ID === "") === (c.RAZORPAY_KEY_SECRET === ""), { path: ["RAZORPAY_KEY_SECRET"], message: "fill in both Razorpay keys, or leave both empty" })
  .refine(c => c.RESEND_API_KEY === "" || c.SITE_URL !== "", { path: ["SITE_URL"], message: "is needed for the links in emails" });

export type Config = z.infer<typeof schema>;

export function readConfig(): Config {
  // Values already set by the host win over the file
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const result = schema.safeParse(process.env);
  if (result.success) return result.data;
  const problems = result.error.issues.map(issue => `  ${issue.path.join(".")}: ${issue.message}`);
  throw new Error(`Check the settings of the server (server/.env, or Environment on Render). These are missing or wrong:\n${problems.join("\n")}`);
}
