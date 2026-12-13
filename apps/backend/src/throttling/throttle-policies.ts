// Límites de peticiones. Un test los fija: cambiarlos es una decisión, no un descuido.

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

/** Registro e inicio de sesión: 5 intentos cada 15 minutos por IP. */
export const AUTH_ATTEMPTS = { limit: 5, ttl: FIFTEEN_MINUTES_MS };

/** Límite por defecto para las rutas que usen ThrottlerGuard sin @Throttle propio. */
export const DEFAULT_LIMIT = { limit: 100, ttl: 60 * 1000 };
