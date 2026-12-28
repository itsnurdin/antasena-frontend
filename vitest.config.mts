import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: { environment: "happy-dom", setupFiles: ["./src/test/setup.ts"], include: ["src/**/*.test.{ts,tsx}"], globals: false, coverage: { provider: "v8", include: ["src/lib/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"], exclude: ["**/*.test.{ts,tsx}", "**/*.d.ts"], thresholds: { lines: 80, statements: 80, branches: 70 } } },
});
