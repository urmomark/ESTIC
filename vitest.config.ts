import { defineConfig } from "vitest/config";
import { resolve } from "node:path";
import { existsSync } from "node:fs";

if (existsSync(".env") && !process.env.DATABASE_URL) process.loadEnvFile(".env");

export default defineConfig({
  resolve: { alias: { "server-only": resolve(__dirname, "tests/stubs/server-only.ts"), "@": resolve(__dirname) } },
  test: { include: ["tests/**/*.test.ts"], fileParallelism: false, testTimeout: 20000 },
});
