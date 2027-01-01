import { builtInContent, type Content } from "@kajal/content";
import { expect, test, vi } from "vitest";
import { ask, base, change, owner, post, send, service, signIn } from "./startServer.ts";

test("an empty database starts with the built-in content", async () => {
  const { body } = await ask<Content>("GET", "/content");
  expect(body.works.map(w => w.id)).toEqual(builtInContent.works.map(w => w.id));
});

test("visitors never receive hidden things", async () => {
  const cookie = await signIn();
  expect((await change(cookie, c => { c.works[0]!.hidden = true; c.products[0]!.state = "hidden"; })).status).toBe(200);
  const { body } = await ask<Content>("GET", "/content");
  expect(body.works).toHaveLength(builtInContent.works.length - 1);
  expect(body.products).toHaveLength(builtInContent.products.length - 1);
});

test("nobody can make an account, and only the owner gets in", async () => {
  for (const path of ["/account", "/register", "/auth/register"]) expect((await send("POST", path, { ...owner, email: "me@example.com" })).status).toBe(404);
  expect((await send("POST", "/session", { ...owner, password: "wrong password" })).status).toBe(401);
  for (const [method, path] of [["GET", "/content/all"], ["PUT", "/content"], ["GET", "/messages"], ["GET", "/orders"], ["GET", "/products/deco-house/files"], ["POST", "/products/deco-house/files?name=a.zip"], ["POST", "/pictures"], ["POST", `/orders/${crypto.randomUUID()}/refund`]] as const) {
    expect((await send(method, path, method === "GET" ? undefined : {})).status, path).toBe(401);
  }
});

test("the session cookie is out of reach for scripts and other websites", async () => {
  const raw = (await send("POST", "/session", owner)).headers.get("set-cookie") ?? "";
  expect(raw).toMatch(/HttpOnly/); expect(raw).toMatch(/SameSite=Strict/);
  const cookie = await signIn();
  expect((await send("PUT", "/content", {}, { ...cookie, origin: "https://evil.example" })).status).toBe(403);
  expect((await send("PUT", "/content", {}, { ...cookie, origin: "https://kajal.example" })).status).toBe(422);
});

test("a new password in the settings signs out the old sessions, and a new email replaces the old one", async () => {
  const cookie = await signIn();
  await service.prepareOwner(owner.email, "a completely new one");
  expect((await send("GET", "/content/all", undefined, cookie)).status).toBe(401);
  await service.prepareOwner("new@example.com", owner.password);
  expect((await send("POST", "/session", { email: owner.email, password: "a completely new one" })).status).toBe(401);
});

test("two open tabs can't overwrite each other", async () => {
  const cookie = await signIn();
  const { body } = await ask("GET", "/content/all", undefined, cookie);
  expect((await send("PUT", "/content", body, cookie)).status).toBe(200);
  expect((await send("PUT", "/content", body, cookie)).status).toBe(409);
});

test("wrong content is refused with words a person understands", async () => {
  const cookie = await signIn();
  const wrong = await change(cookie, c => { c.works[1]!.title = ""; c.site.youtube = "javascript:alert(1)"; c.works[2]!.id = c.works[0]!.id; });
  expect(wrong.status).toBe(422);
  expect(wrong.body.problems.join("\n")).toMatch(/Work 2, title: Fill this in/);
  expect(wrong.body.problems.join("\n")).toMatch(/youtube: Start the link with https/);
  expect(wrong.body.problems.join("\n")).toMatch(/Work 3, address: Another piece of work/);
});

test("pictures and films are checked by what is in them, and films can be read in parts", async () => {
  const cookie = await signIn(), upload = (type: string, body: Uint8Array<ArrayBuffer>) => fetch(`${base}/pictures`, { method: "POST", headers: { ...cookie, "content-type": type }, body });
  expect((await upload("image/png", new TextEncoder().encode("<script>"))).status).toBe(415);
  const film = new TextEncoder().encode("0000ftypisom and the rest"), made = await upload("video/mp4", film);
  expect(made.status).toBe(201);
  const { picture } = await made.json() as { picture: string }, address = base.replace("/api/v1", "") + picture;
  const part = await fetch(address, { headers: { range: "bytes=4-7" } });
  expect([part.status, part.headers.get("content-range"), await part.text()]).toEqual([206, `bytes 4-7/${film.length}`, "ftyp"]);
  expect((await fetch(address, { headers: { range: "bytes=900-" } })).status).toBe(416);
  expect(await (await fetch(address)).text()).toBe("0000ftypisom and the rest");
});

test("messages reach the owner, and spam is dropped without saying so", async () => {
  const hello = { name: "Ravi", email: "ravi@example.com", text: "I need a poster for my café." };
  expect((await send("POST", "/messages", { ...hello, text: "hi" })).status).toBe(422);
  expect((await send("POST", "/messages", { ...hello, website: "spam.example" })).status).toBe(201);
  expect((await send("POST", "/messages", hello)).status).toBe(201);
  await vi.waitFor(() => expect(post.letters).toHaveLength(1));
  expect(post.letters[0]).toMatchObject({ to: ["owner@example.com"], reply_to: hello.email });
  const cookie = await signIn(), { body } = await ask("GET", "/messages", undefined, cookie);
  expect(body).toHaveLength(1); expect(body[0]).toMatchObject({ ...hello, read: false });
  await send("PUT", `/messages/${body[0].id}`, { read: true }, cookie);
  expect((await ask("GET", "/messages", undefined, cookie)).body[0].read).toBe(true);
  expect((await send("DELETE", `/messages/${body[0].id}`, undefined, cookie)).status).toBe(204);
  expect((await send("DELETE", `/messages/${body[0].id}`, undefined, cookie)).status).toBe(404);
});
