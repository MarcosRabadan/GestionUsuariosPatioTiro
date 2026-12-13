import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { AuthenticatedRequest, SessionUser } from "../types";

/** El usuario de la sesión, tal y como lo deja el AccessGuard en la petición. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): SessionUser | undefined =>
    ctx.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
