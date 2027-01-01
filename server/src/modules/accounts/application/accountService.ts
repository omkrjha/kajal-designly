import { createHash, randomBytes } from "node:crypto";
import { AppError } from "../../../shared/errors.ts";
import { type Account, type AccountRepository, SESSION_DAYS, type SessionRepository } from "../domain/account.ts";
import { hashPassword, passwordMatches } from "./passwords.ts";

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export interface Session { token: string; expiresAt: Date; account: Account }
export type AccountService = ReturnType<typeof createAccountService>;

/** There is one owner, set in the settings of the server. Nobody can sign up. */
export function createAccountService({ accounts, sessions }: { accounts: AccountRepository; sessions: SessionRepository }) {
  // Checking against this when there is no such account takes as long as a real check, so the time gives nothing away
  const nobody = hashPassword(randomBytes(16).toString("hex"));

  async function open(account: Account): Promise<Session> {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    await sessions.add(hashToken(token), account.id, expiresAt);
    return { token, expiresAt, account };
  }

  return {
    async signIn(email: string, password: string): Promise<Session> {
      const account = await accounts.findByEmail(email.trim().toLowerCase());
      const matches = await passwordMatches(password, account?.passwordHash ?? await nobody);
      if (!account || !matches) throw new AppError(401, "The email or password is wrong.");
      return open(account);
    },
    async accountOf(token: string | undefined): Promise<Account | null> {
      const id = token && await sessions.findAccountId(hashToken(token), new Date());
      return id ? accounts.findById(id) : null;
    },
    signOut: (token: string) => sessions.remove(hashToken(token)),

    /** Runs at every start. A new email or password in the settings replaces the old one and signs out every device. */
    async prepareOwner(email: string, password: string): Promise<void> {
      const address = email.trim().toLowerCase();
      const account = await accounts.findByEmail(address) ?? await accounts.add({ email: address, passwordHash: await hashPassword(password) });
      if (!account) return;
      if (!await passwordMatches(password, account.passwordHash)) {
        await accounts.setPassword(account.id, await hashPassword(password));
        await sessions.removeAllOf(account.id);
      }
      await accounts.keepOnly(account.id);
    },
  };
}
