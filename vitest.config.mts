import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Permite usar el alias "@/..." de tsconfig.json en los tests.
    tsconfigPaths: true,
  },
  test: {
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
      // El motor de cálculo debe estar cubierto casi por completo (issue #3).
      include: ["src/domain/**/*.ts"],
      exclude: ["src/domain/**/*.test.ts", "src/domain/datos-prueba.ts"],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
      reporter: ["text", "html"],
    },
  },
});
