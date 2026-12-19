import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Permite usar el alias "@/..." de tsconfig.json en los tests.
    tsconfigPaths: true,
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
