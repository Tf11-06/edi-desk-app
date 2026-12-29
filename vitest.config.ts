import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig(({ mode }) => ({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    testTimeout: 120_000,
    // .env.test.local can set CORPUS_DIR to run the private 812 corpus test.
    env: loadEnv(mode, process.cwd(), ""),
  },
}));
