import { fileURLToPath } from "node:url";
import { builtInContent } from "@kajal/content";
import mongoose from "mongoose";
import { createApp } from "./app.ts";
import { type Config, readConfig } from "./config.ts";
import { createMongoAccountRepository } from "./modules/accounts/infrastructure/mongoAccountRepository.ts";
import { createMongoSessionRepository } from "./modules/accounts/infrastructure/mongoSessionRepository.ts";
import { createMongoContentRepository } from "./modules/content/infrastructure/mongoContentRepository.ts";
import { createGridFileRepository } from "./modules/files/infrastructure/gridFileRepository.ts";
import { createResend } from "./modules/mail/infrastructure/resend.ts";
import { createMongoMessageRepository } from "./modules/messages/infrastructure/mongoMessageRepository.ts";
import { createMongoOrderRepository } from "./modules/orders/infrastructure/mongoOrderRepository.ts";
import { createRazorpay } from "./modules/orders/payments/razorpay.ts";
import { createMongoPictureRepository } from "./modules/pictures/infrastructure/mongoPictureRepository.ts";

const RETRY_MS = 10_000;

/** Keeps trying, so a database that wakes up late doesn't need a restart of the server. */
async function connect({ MONGODB_URI, MONGODB_NAME }: Config) {
  for (;;) {
    try {
      await mongoose.connect(MONGODB_URI, { dbName: MONGODB_NAME, serverSelectionTimeoutMS: 5000 });
      console.log(`Database connected (${MONGODB_NAME})`);
      return;
    } catch (error) {
      console.error(`Database not connected: ${error instanceof Error ? error.message : "unknown reason"}. Trying again in 10 seconds.`);
      await new Promise(resolve => setTimeout(resolve, RETRY_MS));
    }
  }
}

function start(config: Config) {
  // Without a database, answer at once instead of waiting. The website then shows its built-in content.
  mongoose.set("bufferCommands", false);
  mongoose.set("autoCreate", false);
  const db = mongoose.connection;
  const { RAZORPAY_KEY_ID: keyId, RAZORPAY_KEY_SECRET: keySecret, RAZORPAY_WEBHOOK_SECRET: webhookSecret } = config;

  const { app, accounts } = createApp({
    repositories: {
      content: createMongoContentRepository(db), pictures: createMongoPictureRepository(db), files: createGridFileRepository(db),
      messages: createMongoMessageRepository(db), orders: createMongoOrderRepository(db),
      accounts: createMongoAccountRepository(db), sessions: createMongoSessionRepository(db),
    },
    first: builtInContent,
    websiteFolder: fileURLToPath(new URL("../../web/dist", import.meta.url)),
    gateway: keyId ? createRazorpay({ keyId, keySecret, webhookSecret }) : null,
    mail: config.RESEND_API_KEY ? { mailer: createResend({ apiKey: config.RESEND_API_KEY, from: config.MAIL_FROM }), ownerEmail: config.OWNER_EMAIL } : null,
    siteUrl: config.SITE_URL,
    trustProxy: config.TRUST_PROXY,
    secureCookies: config.NODE_ENV === "production",
  });

  const server = app.listen(config.PORT, error => {
    if (error) { console.error(`Could not use port ${config.PORT}: ${error.message}`); process.exit(1); }
    console.log(`Server ready on http://localhost:${config.PORT}`);
  });
  void connect(config)
    .then(() => accounts.prepareOwner(config.OWNER_EMAIL, config.OWNER_PASSWORD))
    .catch((error: unknown) => { console.error("The owner's account could not be made:", error); });

  const stop = () => server.close(() => { void mongoose.disconnect().finally(() => process.exit(0)); });
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
}

try {
  start(readConfig());
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
