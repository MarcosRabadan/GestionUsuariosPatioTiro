/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [tailwindcss(), react()],
  // En desarrollo la web va en el 3000 y la API en el 4000: Vite le pasa las llamadas a /api.
  server: { proxy: { "/api": "http://127.0.0.1:4000" } },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    // El runner del CI es más lento que un equipo de desarrollo: 5 s se quedaban cortos.
    testTimeout: 15000,
  },
});
