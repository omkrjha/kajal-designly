import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// scrypt is slow and needs a lot of memory on purpose, so a stolen database can't be guessed through quickly
const COST = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, LENGTH = 32;
const derive = (password: string, salt: Buffer) => new Promise<Buffer>((resolve, reject) => {
  scrypt(password.normalize("NFKC"), salt, LENGTH, COST, (error, key) => (error ? reject(error) : resolve(key)));
});

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("base64")}.${(await derive(password, salt)).toString("base64")}`;
}

export async function passwordMatches(password: string, stored: string): Promise<boolean> {
  const [salt = "", key = ""] = stored.split(".");
  const wanted = Buffer.from(key, "base64"), given = await derive(password, Buffer.from(salt, "base64"));
  return wanted.length === given.length && timingSafeEqual(wanted, given);
}
