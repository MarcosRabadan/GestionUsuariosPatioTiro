import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { User } from "@prisma/client";
import { compare, hash } from "bcryptjs";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthTokenDto } from "./dto/auth-token.dto";
import type { LoginDto } from "./dto/login.dto";
import type { RegisterDto } from "./dto/register.dto";
import type { TokenPayload } from "./types";

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthTokenDto> {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException("Ya existe una cuenta con ese email");

    const user = await this.prisma.user.create({
      data: { email, name: dto.name.trim(), passwordHash: await hash(dto.password, 10) },
    });
    return this.tokenFor(user);
  }

  async login(dto: LoginDto): Promise<AuthTokenDto> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Mismo mensaje si el email no existe o la clave falla: no se revela qué cuentas hay.
    if (!user || !(await compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException("Email o contraseña incorrectos");
    }
    return this.tokenFor(user);
  }

  private async tokenFor(user: User): Promise<AuthTokenDto> {
    const payload: TokenPayload = { sub: user.id, email: user.email, role: user.role };
    return { accessToken: await this.jwt.signAsync(payload) };
  }
}
