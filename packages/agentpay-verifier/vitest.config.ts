import { defineConfig } from "vitest/config";
// CI runners are slower than dev machines: the 40-request checkpoint test needs more than vitest's 5 s default.
export default defineConfig({ test: { testTimeout: 30_000 } });
