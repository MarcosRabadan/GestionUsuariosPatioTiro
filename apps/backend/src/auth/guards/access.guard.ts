import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { decideAccess } from "../access";
import { ACCESS_KEY, type Access } from "../decorators/access.decorator";
import type { AuthenticatedRequest, SessionUser, TokenPayload } from "../types";

/** Guard global: lee el token (si lo hay) y aplica la declaración de acceso de la ruta. */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const access = this.reflector.getAllAndOverride<Access | undefined>(ACCESS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = await this.userFromToken(request);
    if (user) request.user = user;

    const decision = decideAccess(access, user);
    if (decision === "unauthenticated") throw new UnauthorizedException();
    if (decision === "forbidden") throw new ForbiddenException();
    return true;
  }

  private async userFromToken(request: AuthenticatedRequest): Promise<SessionUser | undefined> {
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) return undefined;
    try {
      const payload = await this.jwt.verifyAsync<TokenPayload>(header.slice(7));
      return { id: payload.sub, email: payload.email, role: payload.role };
    } catch {
      return undefined;
    }
  }
}
