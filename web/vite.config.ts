import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { pagesPlugin } from "./tools/pagesPlugin.ts";

const here = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), pagesPlugin((loadEnv(mode, here).VITE_SITE_URL ?? "").replace(/\/+$/, ""))],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    host: "127.0.0.1", port: 5173,
    // changeOrigin: false keeps the address of this page, which the server compares to refuse other websites
    proxy: { "/api": { target: `http://127.0.0.1:${process.env.API_PORT ?? 4000}`, changeOrigin: false } },
  },
}));
