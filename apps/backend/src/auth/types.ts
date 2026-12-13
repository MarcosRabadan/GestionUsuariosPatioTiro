import type { Role } from "@prisma/client";
import type { Request } from "express";

/** Lo que viaja dentro del token. */
export interface TokenPayload {
  sub: string;
  email: string;
  role: Role;
}

/** El usuario de la sesión, disponible en cada petición autenticada. */
export interface SessionUser {
  id: string;
  email: string;
  role: Role;
}

export interface AuthenticatedRequest extends Request {
  user?: SessionUser;
}
