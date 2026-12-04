import { sveltekit } from "@sveltejs/kit/vite";
import adapter from "@sveltejs/adapter-auto";
import { defineConfig } from "vitest/config";
import { playwright } from "@vitest/browser-playwright";
import { svelteTesting } from "@testing-library/svelte/vite";

export default defineConfig({
  plugins: [
    sveltekit({
      adapter: adapter(),
    }),
  ],
  test: {
    projects: [{
      extends: "./vite.config.ts",
      test: {
        name: "client",
        include: ["tests/**/*.svelte.test.ts"],
        browser: {
          enabled: true,
          provider: playwright(),
          headless: true,
          instances: [{ browser: "chromium" }]
        },
        setupFiles: ["./tests/client-setup.ts"],
      },
    }, {
      extends: "./vite.config.ts",
      plugins: [svelteTesting()],
      test: {
        name: "simulation",
        environment: "jsdom",
        clearMocks: true,
        include: [
          "tests/**/*.svelte.sim.test.ts",
          "tests/_core.test.ts",
          "tests/prep.test.ts",
        ],
        setupFiles: ["./tests/sim-setup.ts"],
      },
    }],
  },
});
