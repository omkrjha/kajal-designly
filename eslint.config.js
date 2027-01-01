import js from "@eslint/js";
import hooks from "eslint-plugin-react-hooks";
import ts from "typescript-eslint";

export default ts.config(
  { ignores: ["**/dist", "**/node_modules", "release"] },
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ["web/src/**/*.{ts,tsx}"], ...hooks.configs.flat.recommended },
  { files: ["tools/*.mjs"], languageOptions: { globals: { process: "readonly", console: "readonly", URL: "readonly", fetch: "readonly", AbortSignal: "readonly", Buffer: "readonly" } } },
);
