import type { Access } from "./access.decorator";

export type AccessDecision = "allow" | "forbidden";

/**
 * Decide si una petición entra, sin depender de Nest: así se prueba con tests unitarios.
 * Sin declaración de acceso se deniega siempre (default-deny).
 */
export function decideAccess(access: Access | undefined): AccessDecision {
  return access === "public" ? "allow" : "forbidden";
}
