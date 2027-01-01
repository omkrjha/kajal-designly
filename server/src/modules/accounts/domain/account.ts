export const SESSION_DAYS = 30;

/** Someone who may change the website. Visitors and buyers don't have accounts. */
export interface Account { id: string; email: string; passwordHash: string }

export interface AccountRepository {
  findByEmail(email: string): Promise<Account | null>;
  findById(id: string): Promise<Account | null>;
  /** Returns null if the email address already has an account. */
  add(account: Omit<Account, "id">): Promise<Account | null>;
  setPassword(id: string, passwordHash: string): Promise<void>;
  /** Removes everyone except this account. */
  keepOnly(id: string): Promise<void>;
}

export interface SessionRepository {
  /** Only a hash of the token is stored, so a leaked database can't be used to sign in. */
  add(tokenHash: string, accountId: string, expiresAt: Date): Promise<void>;
  findAccountId(tokenHash: string, now: Date): Promise<string | null>;
  remove(tokenHash: string): Promise<void>;
  removeAllOf(accountId: string): Promise<void>;
}
