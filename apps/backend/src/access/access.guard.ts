import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { decideAccess } from "./access";
import { ACCESS_KEY, type Access } from "./access.decorator";

/** Guard global: aplica la declaración de acceso de la ruta. */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const access = this.reflector.getAllAndOverride<Access | undefined>(ACCESS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (decideAccess(access) === "forbidden") throw new ForbiddenException();
    return true;
  }
}
