import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      // `server-only` throws outside a React Server build, by design.
      { find: "server-only", replacement: at("./tests/empty.ts") },
      { find: /^@\//, replacement: at("./") },
    ],
  },
  test: { include: ["tests/**/*.test.ts"] },
});
