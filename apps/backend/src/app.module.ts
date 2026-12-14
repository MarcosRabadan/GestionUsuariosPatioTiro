import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AccessModule } from "./access/access.module";
import { validateEnv } from "./env.validation";
import { PrismaModule } from "./prisma/prisma.module";
import { PublicApiModule } from "./public-api.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    PrismaModule,
    AccessModule,
    PublicApiModule,
  ],
})
export class AppModule {}
