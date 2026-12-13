import { defineConfig } from "@hey-api/openapi-ts";

// Lee la especificación del backend y genera tipos, cliente fetch y hooks de React Query en src/.
export default defineConfig({
  input: "../../apps/backend/openapi.json",
  output: { path: "src", clean: true },
  plugins: ["@hey-api/typescript", "@hey-api/client-fetch", "@tanstack/react-query"],
});
