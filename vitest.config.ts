import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Only pick up vitest files; *.spec.ts are Deno.test files run via `deno task test`
    include: ["src/**/*.test.ts"],
  },
});
