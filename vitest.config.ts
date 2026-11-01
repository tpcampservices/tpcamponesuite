import { defineConfig } from "vitest/config";

// Unit tests must exercise server-function handlers, not Vite-generated RPC stubs.
export default defineConfig({
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  test: { include: ["src/**/*.test.ts"] },
});