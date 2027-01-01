import { type CookieOptions, type Request, type RequestHandler, Router } from "express";
import { z } from "zod";
import { AppError } from "../../../shared/errors.ts";
import { parse } from "../../../shared/http.ts";
import type { AccountService } from "../application/accountService.ts";

const COOKIE = "kajal_session";
const signInSchema = z.object({ email: z.string().max(200), password: z.string().max(200) });

function readToken(req: Request): string | undefined {
  const pair = req.get("cookie")?.split(";").map(part => part.trim()).find(part => part.startsWith(`${COOKIE}=`));
  return pair?.slice(COOKIE.length + 1);
}

export const createGuard = (accounts: AccountService): RequestHandler => async (req, _res, next) => {
  if (!await accounts.accountOf(readToken(req))) throw new AppError(401, "Sign in to continue.");
  next();
};

export function sessionRoutes(accounts: AccountService, slowDown: RequestHandler, secureCookies: boolean) {
  // httpOnly: scripts on the page can't read the cookie. strict: other sites can't send it.
  const cookie: CookieOptions = { httpOnly: true, sameSite: "strict", secure: secureCookies, path: "/api" };
  return Router()
    .get("/", async (req, res) => { res.json({ email: (await accounts.accountOf(readToken(req)))?.email ?? null }); })
    .post("/", slowDown, async (req, res) => {
      const { email, password } = parse(signInSchema, req.body);
      const { token, expiresAt, account } = await accounts.signIn(email, password);
      res.cookie(COOKIE, token, { ...cookie, expires: expiresAt }).json({ email: account.email });
    })
    .delete("/", async (req, res) => {
      const token = readToken(req);
      if (token) await accounts.signOut(token);
      res.clearCookie(COOKIE, cookie).json({ email: null });
    });
}
