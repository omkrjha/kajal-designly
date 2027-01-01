import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test, vi } from "vitest";
import { ask, bank, base, buy, change, connection, HOOK, KEY, openShop, post, send, sign, signIn } from "./startServer.ts";

const download = (id: string, key: string, file: string) => fetch(`${base}/orders/${id}/files/${file}?key=${key}`);
const letterTo = (to: string, from = 0) => vi.waitFor(() => { const found = post.letters.slice(from).find(l => l.to[0] === to); if (!found) throw new Error("no letter yet"); return found; }, 3000);
/** The id and key from the link in an email. */
const linkIn = (text: string) => { const [, id, key] = /\/orders\/([\w-]{36})#([\w-]+)/.exec(text) ?? []; return { id: id!, key: key! }; };

test("someone pays, and gets the file", async () => {
  const { product } = await openShop();
  const { status, body } = await buy(product.id, 299);
  expect(status).toBe(201);
  expect(body.order).toMatchObject({ state: "due", price: 299, email: "asha@example.com" });
  expect(body.files).toEqual([]); // nothing before paying
  expect(bank.orders).toEqual([{ amount: 29900, currency: "INR", receipt: body.order.code }]);
  const { id } = body.order, { key } = body, { gatewayId } = body.payOnline;
  const paid = await ask("POST", `/orders/${id}/paid?key=${key}`, { paymentId: "pay_1", signature: sign(`${gatewayId}|pay_1`, KEY) });
  expect(paid.body.order.state).toBe("paid"); expect(paid.body.payOnline).toBeNull();
  const res = await download(id, key, paid.body.files[0].id);
  expect(res.headers.get("content-disposition")).toContain("kit.zip"); expect(await res.text()).toBe("the kit");
  expect((await ask("GET", `/orders/${id}?key=${key}`)).body.files[0].left).toBe(4);
});

test("a payment that is made up, or not collected, opens nothing", async () => {
  const { product, cookie } = await openShop(), { body } = await buy(product.id, 299), { id } = body.order, { key } = body;
  expect((await send("POST", `/orders/${id}/paid?key=${key}`, { paymentId: "pay_1", signature: "0".repeat(64) })).status).toBe(402);
  bank.status = "failed";
  expect((await send("POST", `/orders/${id}/paid?key=${key}`, { paymentId: "pay_1", signature: sign(`${body.payOnline.gatewayId}|pay_1`, KEY) })).status).toBe(402);
  const [file] = (await ask("GET", `/products/${product.id}/files`, undefined, cookie)).body;
  expect((await download(id, key, file.id)).status).toBe(403);
});

test("money that is only reserved is collected", async () => {
  const { product } = await openShop(), { body } = await buy(product.id, 299);
  bank.status = "authorized";
  expect((await send("POST", `/orders/${body.order.id}/paid?key=${body.key}`, { paymentId: "pay_1", signature: sign(`${body.payOnline.gatewayId}|pay_1`, KEY) })).status).toBe(200);
  expect(bank.captured).toBe(29900);
});

test("the message from Razorpay also marks an order as paid, unless it is fake", async () => {
  const { product } = await openShop(), { body } = await buy(product.id, 299);
  const text = JSON.stringify({ event: "order.paid", payload: { payment: { entity: { id: "pay_2", order_id: body.payOnline.gatewayId } } } });
  const tell = (signature: string) => fetch(`${base}/gateway/razorpay`, { method: "POST", headers: { "content-type": "application/json", "x-razorpay-signature": signature }, body: text });
  const state = async () => (await ask("GET", `/orders/${body.order.id}?key=${body.key}`)).body.order.state;
  await tell(sign(text, "wrong")); expect(await state()).toBe("due");
  await tell(sign(text, HOOK)); expect(await state()).toBe("paid");
});

test("the server decides what is for sale and for how much", async () => {
  const { product, cookie } = await openShop();
  expect((await buy(product.id, 1)).status).toBe(409);
  expect((await buy("robot-dock", 299)).status).toBe(409); // coming soon
  expect((await buy("nothing", 299)).status).toBe(404);
  await change(cookie, c => { c.products[1]!.state = "sale"; });
  expect((await buy("robot-dock", 299)).status).toBe(409); // no files yet
  expect(bank.orders).toHaveLength(0);
});

test("the same order sent twice is one order", async () => {
  const { product, cookie } = await openShop(), id = crypto.randomUUID();
  const [a, b] = await Promise.all([buy(product.id, 299, id), buy(product.id, 299, id)]);
  expect(a.body.order.code).toBe(b.body.order.code);
  expect((await ask("GET", "/orders", undefined, cookie)).body).toHaveLength(1);
});

test("free things need no payment, and a file can be downloaded five times", async () => {
  const { product, cookie } = await openShop(0), { body } = await buy(product.id, 0), { id } = body.order, file = body.files[0].id;
  expect(body.order.state).toBe("paid");
  const all = await Promise.all(Array.from({ length: 8 }, async () => { const res = await download(id, body.key, file); await res.arrayBuffer(); return res.status; }));
  expect(all.filter(s => s === 200)).toHaveLength(5);
  await letterTo("asha@example.com");
  expect((await ask("POST", `/orders/${id}/send-again`, undefined, cookie)).body).toEqual({ sent: true, link: null });
  const fresh = linkIn(post.letters.filter(l => l.to[0] === "asha@example.com").at(-1)!.text);
  expect((await download(id, fresh.key, file)).status).toBe(200);
  expect((await send("POST", `/orders/${id}/send-again`)).status).toBe(401);
});

test("a paid order sends the link to the buyer and the news to the owner, once", async () => {
  const { product, cookie } = await openShop(), { body } = await buy(product.id, 299), { id } = body.order, { gatewayId } = body.payOnline;
  expect(post.letters).toEqual([]); // nothing before paying
  const text = JSON.stringify({ event: "order.paid", payload: { payment: { entity: { id: "pay_1", order_id: gatewayId } } } });
  await Promise.all([
    send("POST", `/orders/${id}/paid?key=${body.key}`, { paymentId: "pay_1", signature: sign(`${gatewayId}|pay_1`, KEY) }),
    fetch(`${base}/gateway/razorpay`, { method: "POST", headers: { "content-type": "application/json", "x-razorpay-signature": sign(text, HOOK) }, body: text }),
  ]);
  const letter = await letterTo("asha@example.com"), news = await letterTo("owner@example.com");
  expect(linkIn(letter.text)).toEqual({ id, key: body.key });
  expect(letter.text).not.toContain("Asha"); // the name is the buyer's own words
  expect(news.subject).toContain("₹299");
  await new Promise(resolve => setTimeout(resolve, 100));
  expect(post.letters).toHaveLength(2);
  const [row] = (await ask("GET", "/orders", undefined, cookie)).body;
  expect(row.mail).toBe("sent"); expect(row).not.toHaveProperty("key");
});

test("a link runs out, and a new one goes only to the buyer's inbox", async () => {
  const { product } = await openShop(0), { body } = await buy(product.id, 0), { id, code } = body.order, file = body.files[0].id;
  await letterTo("asha@example.com");
  expect((await download(id, "wrong", file)).status).toBe(410);
  expect((await send("GET", `/orders/${id}`)).status).toBe(422); // the number of the order alone opens nothing
  await connection().collection("orders").updateOne({ code }, { $set: { openUntil: new Date(Date.now() - 1000), placedAt: new Date(Date.now() - 73 * 3600_000) } });
  expect((await download(id, body.key, file)).status).toBe(410);
  // Sending the old order again must not give the key away
  expect((await buy(product.id, 0, id)).status).toBe(409);
  const before = post.letters.length;
  expect((await send("POST", "/orders/find", { email: "other@example.com", code })).status).toBe(404);
  expect((await ask("POST", "/orders/find", { email: "ASHA@example.com", code: code.toLowerCase() })).body).toEqual({ sent: true, link: null });
  const fresh = linkIn((await letterTo("asha@example.com", before)).text);
  expect(fresh.key).not.toBe(body.key);
  expect((await download(id, body.key, file)).status).toBe(410);
  expect((await download(id, fresh.key, file)).status).toBe(200);
});

test("a broken email service doesn't stop a sale, and the owner sees it", async () => {
  const { product, cookie } = await openShop(0); post.status = 500;
  const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const { status, body } = await buy(product.id, 0);
  expect(status).toBe(201); expect(body.files).toHaveLength(1);
  await vi.waitFor(async () => expect((await ask("GET", "/orders", undefined, cookie)).body[0].mail).toBe("failed"), 3000);
  const again = (await ask("POST", `/orders/${body.order.id}/send-again`, undefined, cookie)).body;
  expect(again.sent).toBe(false); expect(linkIn(again.link).id).toBe(body.order.id);
  expect((await send("POST", "/orders/find", { email: "asha@example.com", code: body.order.code })).status).toBe(502);
  quiet.mockRestore();
});

test("a refund closes the link", async () => {
  const { product, cookie } = await openShop(0), { body } = await buy(product.id, 0), { id } = body.order;
  expect((await send("POST", `/orders/${id}/refund`, undefined, cookie)).status).toBe(200);
  expect((await download(id, body.key, body.files[0].id)).status).toBe(403);
  expect((await send("POST", `/orders/${id}/send-again`, undefined, cookie)).status).toBe(409);
});

test("a ZIP gets a note with the buyer's name, and still opens", async () => {
  const { product, cookie } = await openShop(0), folder = mkdtempSync(path.join(tmpdir(), "kajal-"));
  try {
    writeFileSync(path.join(folder, "design.txt"), "the design ".repeat(60_000));
    execFileSync("zip", ["-q", "-z", "pack.zip", "design.txt"], { cwd: folder, input: "a comment\n.\n" });
    await fetch(`${base}/products/${product.id}/files?name=pack.zip`, { method: "POST", headers: { ...cookie, "content-type": "application/zip" }, body: readFileSync(path.join(folder, "pack.zip")) });
    const { body } = await buy(product.id, 0), file = body.files.find((f: { name: string }) => f.name === "pack.zip");
    const res = await download(body.order.id, body.key, file.id), data = Buffer.from(await res.arrayBuffer());
    expect(Number(res.headers.get("content-length"))).toBe(data.length);
    writeFileSync(path.join(folder, "signed.zip"), data);
    expect(execFileSync("unzip", ["-t", "signed.zip"], { cwd: folder }).toString()).toContain("No errors");
    expect(execFileSync("unzip", ["-p", "signed.zip", "Your copy.txt"], { cwd: folder }).toString()).toContain(`belongs to Asha.\r\nOrder ${body.order.code}`);
    expect(execFileSync("unzip", ["-p", "signed.zip", "design.txt"], { cwd: folder }).toString()).toBe("the design ".repeat(60_000));
  } finally { rmSync(folder, { recursive: true }); }
});

test("files of other products and strange names are refused", async () => {
  const { product } = await openShop(0), cookie = await signIn(), { body } = await buy(product.id, 0);
  const add = (name: string) => fetch(`${base}/products/robot-dock/files?name=${encodeURIComponent(name)}`, { method: "POST", headers: { ...cookie, "content-type": "application/zip" }, body: "x" });
  expect((await add("../evil.zip")).status).toBe(422); expect((await add("run.exe")).status).toBe(422);
  const other = await (await add("tea.zip")).json() as { id: string };
  expect((await download(body.order.id, body.key, other.id)).status).toBe(404);
  expect((await send("DELETE", `/products/robot-dock/files/${other.id}`, undefined, cookie)).status).toBe(204);
});
