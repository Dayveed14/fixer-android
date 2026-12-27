import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Capacitor serves the build from the app's root.
  base: "/",
  build: { outDir: "dist", sourcemap: false, chunkSizeWarningLimit: 900 },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.js"],
    globals: true,
    // Festive effects off in tests, so results don't depend on the date CI runs
    // (src/test/festive.test.jsx turns them back on).
    env: { VITE_SEASONAL: "off" },
  },
});
