/**
 * Starts everything needed to run and change the website on this computer: npm run dev
 * VITE_DATA_SOURCE in web/.env decides what that is:
 *   api     the website, the server and a database
 *   static  only the website, with the built-in content
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const inProject = (...parts) => path.join(root, ...parts);
const say = text => console.log(`\n${text}`);
const stop = text => { say(text); process.exit(1); };
const readEnv = file => (existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {});

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 22)) {
  stop(`This computer has Node.js ${process.versions.node}, which is too old.\nInstall the LTS version from https://nodejs.org, then try again.`);
}

/** Installs what the project needs the first time, and again after an update or on another kind of computer. */
function setUp() {
  const stamp = inProject("node_modules", ".kajal-ready");
  const wanted = createHash("sha256").update(readFileSync(inProject("package-lock.json"))).update(process.platform + process.arch).digest("hex");
  if (existsSync(stamp) && readFileSync(stamp, "utf8") === wanted) return;
  say("Setting up for the first time. This needs the internet and can take a few minutes.");
  const result = spawnSync("npm ci --no-audit --no-fund", { cwd: root, stdio: "inherit", shell: true });
  if (result.status !== 0) stop("Setup did not finish. Check your internet connection, then try again.");
  writeFileSync(stamp, wanted);
}

/** Makes server/.env with a random password the first time. */
function prepareServerSettings() {
  const file = inProject("server", ".env");
  if (!existsSync(file)) {
    const example = readFileSync(inProject("server", ".env.example"), "utf8");
    writeFileSync(file, example.replace("OWNER_PASSWORD=\n", `OWNER_PASSWORD=${randomBytes(12).toString("base64url")}\n`), { mode: 0o600 });
    say("Made server/.env with your sign-in email and password. Open that file to see or change them.");
  }
  const settings = readEnv(file);
  // PORT may be set on this computer for another program
  return { ...settings, ...process.env, PORT: settings.PORT || "4000" };
}

/** A small MongoDB that runs only while this window is open. Its data stays in server/.data. */
async function startDatabase() {
  say("Starting a database on this computer. The first time, it has to be downloaded.");
  const { MongoMemoryServer } = await import("mongodb-memory-server-core");
  const dbPath = inProject("server", ".data");
  mkdirSync(dbPath, { recursive: true });
  return MongoMemoryServer.create({ instance: { dbPath, storageEngine: "wiredTiger", dbName: "kajal" } });
}

process.chdir(root); // the downloaded database is kept in node_modules/.cache
setUp();
const source = process.env.VITE_DATA_SOURCE ?? readEnv(inProject("web", ".env")).VITE_DATA_SOURCE ?? "api";
if (source !== "static" && source !== "api") stop(`VITE_DATA_SOURCE in web/.env is "${source}". It can be static or api.`);

const children = [];
let database = null;
let stopping = false;
async function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  await database?.stop({ doCleanup: false });
  process.exit(code);
}
process.on("SIGINT", () => void stopAll());
process.on("SIGTERM", () => void stopAll());

function run(folder, args, env) {
  const child = spawn(process.execPath, args, { cwd: inProject(folder), stdio: "inherit", env });
  child.on("exit", code => void stopAll(code ?? 0));
  children.push(child);
}

const webEnv = { ...process.env, VITE_DATA_SOURCE: source };
if (source === "api") {
  const env = prepareServerSettings();
  if (!env.MONGODB_URI) {
    database = await startDatabase();
    env.MONGODB_URI = database.getUri("kajal");
  }
  run("server", ["--watch", "src/main.ts"], env);
  webEnv.API_PORT = env.PORT;
}
const openPage = process.argv.includes("--no-open") ? [] : ["--open", "/"];
run("web", [inProject("node_modules", "vite", "bin", "vite.js"), ...openPage], webEnv);
say("Keep this window open while you work. To change the website, open /manage in the browser.");
