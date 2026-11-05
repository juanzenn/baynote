import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/formal/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.join(root, "src"),
    },
  },
});
