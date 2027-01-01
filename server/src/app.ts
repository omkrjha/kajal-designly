import type { Content } from "@kajal/content";
import express, { type RequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { createAccountService } from "./modules/accounts/application/accountService.ts";
import type { AccountRepository, SessionRepository } from "./modules/accounts/domain/account.ts";
import { createGuard, sessionRoutes } from "./modules/accounts/http/accountRoutes.ts";
import { createContentService } from "./modules/content/application/contentService.ts";
import type { ContentRepository } from "./modules/content/domain/content.ts";
import { contentRoutes } from "./modules/content/http/contentRoutes.ts";
import type { FileRepository } from "./modules/files/domain/file.ts";
import { fileRoutes } from "./modules/files/http/fileRoutes.ts";
import { createPostOffice } from "./modules/mail/application/postOffice.ts";
import type { Mailer } from "./modules/mail/domain/mailer.ts";
import type { MessageRepository } from "./modules/messages/domain/message.ts";
import { messageRoutes } from "./modules/messages/http/messageRoutes.ts";
import { createOrderService } from "./modules/orders/application/orderService.ts";
import type { OrderRepository, PaymentGateway } from "./modules/orders/domain/order.ts";
import { gatewayRoutes, orderRoutes } from "./modules/orders/http/orderRoutes.ts";
import type { PictureRepository } from "./modules/pictures/domain/picture.ts";
import { pictureRoutes } from "./modules/pictures/http/pictureRoutes.ts";
import { AppError } from "./shared/errors.ts";
import { answerErrors, ownSiteOnly } from "./shared/http.ts";
import { website } from "./shared/website.ts";

export interface Repositories {
  content: ContentRepository; pictures: PictureRepository; files: FileRepository; messages: MessageRepository;
  orders: OrderRepository; accounts: AccountRepository; sessions: SessionRepository;
}

export interface AppOptions {
  repositories: Repositories;
  /** Fills an empty database. */
  first: Content;
  websiteFolder: string;
  /** Without one, only free products can be had. */
  gateway?: PaymentGateway | null;
  /** Without one, no emails are sent, and a new download link is shown on the page instead. */
  mail?: { mailer: Mailer; ownerEmail: string } | null;
  siteUrl?: string;
  trustProxy?: number;
  secureCookies?: boolean;
}

const perQuarterHour = (limit: number, problem: string, skipSuccessfulRequests = false): RequestHandler =>
  rateLimit({ windowMs: 15 * 60 * 1000, limit, skipSuccessfulRequests, standardHeaders: "draft-8", legacyHeaders: false, message: { problems: [problem] } });

const RAZORPAY = "https://*.razorpay.com";

/** Builds the app from its parts. It never opens a port or a database, so tests can pass in their own parts. */
export function createApp({ repositories, first, websiteFolder, gateway = null, mail = null, siteUrl = "", trustProxy = 0, secureCookies = false }: AppOptions) {
  const content = createContentService(repositories.content, first);
  const post = mail && createPostOffice({ ...mail, content, siteUrl });
  const orders = createOrderService({ orders: repositories.orders, files: repositories.files, content, gateway, post, siteUrl });
  const accounts = createAccountService(repositories);
  const ownerOnly = createGuard(accounts);

  const api = express.Router()
    .use("/gateway", gatewayRoutes(orders)) // Razorpay is another website, and proves itself with a signature
    .use(ownSiteOnly(siteUrl))
    .use("/pictures", pictureRoutes(repositories.pictures, ownerOnly))
    .use((_req, res, next) => { res.set("cache-control", "no-store"); next(); })
    .use("/products/:productId/files", fileRoutes(repositories.files, ownerOnly))
    .use(express.json({ limit: "2mb" }))
    .use("/content", contentRoutes(content, ownerOnly))
    .use("/session", sessionRoutes(accounts, perQuarterHour(10, "Too many wrong attempts. Try again in 15 minutes.", true), secureCookies))
    .use("/messages", messageRoutes(repositories.messages, ownerOnly, perQuarterHour(8, "Too many messages from here. Try again in 15 minutes."), post))
    .use("/orders", orderRoutes(orders, ownerOnly, {
      place: perQuarterHour(15, "Too many orders from here. Try again in 15 minutes."),
      find: perQuarterHour(10, "Too many attempts. Try again in 15 minutes."),
    }))
    .use(() => { throw new AppError(404, "There is nothing at this address."); });

  const app = express()
    .set("trust proxy", trustProxy)
    .use(helmet({
      // The payment window of Razorpay needs to talk to this page
      crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
      contentSecurityPolicy: { directives: {
        scriptSrc: ["'self'", "https://checkout.razorpay.com"], connectSrc: ["'self'", RAZORPAY],
        frameSrc: ["https://www.youtube-nocookie.com", RAZORPAY],
        imgSrc: ["'self'", "data:", "blob:", "https:"], mediaSrc: ["'self'", "blob:", "https:"], upgradeInsecureRequests: null,
      } },
    }))
    .get("/api/health", (_req, res) => { res.json({ ok: true }); })
    .use("/api/v1", api)
    .use(website(websiteFolder, siteUrl, content.readPublic))
    .use(answerErrors);
  return { app, accounts };
}
