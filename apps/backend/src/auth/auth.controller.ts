import { Body, Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { AUTH_ATTEMPTS } from "../throttling/throttle-policies";
import { AuthService } from "./auth.service";
import { Public } from "./decorators/access.decorator";
import { AuthTokenDto } from "./dto/auth-token.dto";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";

@ApiTags("auth")
@Controller("auth")
@UseGuards(ThrottlerGuard)
@Throttle({ default: AUTH_ATTEMPTS })
@ApiTooManyRequestsResponse({ description: "Demasiados intentos" })
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("register")
  @Public()
  @ApiCreatedResponse({ type: AuthTokenDto })
  @ApiConflictResponse({ description: "El email ya está registrado" })
  register(@Body() dto: RegisterDto): Promise<AuthTokenDto> {
    return this.auth.register(dto);
  }

  @Post("login")
  @HttpCode(200)
  @Public()
  @ApiOkResponse({ type: AuthTokenDto })
  @ApiUnauthorizedResponse({ description: "Email o contraseña incorrectos" })
  login(@Body() dto: LoginDto): Promise<AuthTokenDto> {
    return this.auth.login(dto);
  }
}
