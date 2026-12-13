import { client } from "@patio-tiro/api-types";
import { tokenStore } from "../../features/session/utils/token-store";

// Configura el cliente generado una sola vez: URL del backend y token de la sesión.
const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

client.setConfig({ baseUrl: API_URL });

client.interceptors.request.use((request) => {
  const token = tokenStore.get();
  if (token) request.headers.set("Authorization", `Bearer ${token}`);
  return request;
});
