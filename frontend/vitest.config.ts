import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    // src/lib/config.ts reads this at import time.
    env: {
      NEXT_PUBLIC_API_BASE: "http://api.test/api/v1",
      NEXT_PUBLIC_SHARE_URL: "http://app.test",
    },
  },
});
