import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(
        new URL("./tests/stubs/server-only.ts", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    include: ["tests/live/**/*.live.test.ts"],
    clearMocks: true,
    mockReset: true,
    restoreMocks: true,
    fileParallelism: false,
    disableConsoleIntercept: true,
    retry: 0,
    testTimeout: 90_000,
  },
});
