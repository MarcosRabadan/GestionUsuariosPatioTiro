import { client } from "@patio-tiro/api-types";

// Configura el cliente generado una sola vez. El backend sirve la web desde el mismo puerto,
// así que la API está en el mismo origen (en desarrollo, Vite la redirige al puerto 4000).
const API_URL = import.meta.env.VITE_API_URL ?? window.location.origin;

client.setConfig({ baseUrl: API_URL });
