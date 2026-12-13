import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module";
import { HealthModule } from "./health/health.module";
import { UsersModule } from "./users/users.module";

// Registro único de los módulos de la API: Swagger y openapi.json salen de aquí.
@Module({
  imports: [AuthModule, HealthModule, UsersModule],
})
export class PublicApiModule {}
