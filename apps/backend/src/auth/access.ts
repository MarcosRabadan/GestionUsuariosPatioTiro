import type { Access } from "./decorators/access.decorator";
import type { SessionUser } from "./types";

export type AccessDecision = "allow" | "unauthenticated" | "forbidden";

/**
 * Decide si una petición entra, sin depender de Nest: así se prueba con tests unitarios.
 * Sin declaración de acceso se deniega siempre (default-deny).
 */
export function decideAccess(
  access: Access | undefined,
  user: SessionUser | undefined,
): AccessDecision {
  if (access === undefined) return "forbidden";
  if (access === "public") return "allow";
  if (!user) return "unauthenticated";
  if (access === "admin" && user.role !== "Admin") return "forbidden";
  return "allow";
}
