import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    // Playwright specs live in tests/ and run under `npm run test:e2e`.
    exclude: ["tests/**", "node_modules/**", ".next/**"],
  },
});
