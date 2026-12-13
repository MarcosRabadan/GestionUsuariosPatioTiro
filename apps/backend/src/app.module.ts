import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ThrottlerModule } from "@nestjs/throttler";
import { validateEnv } from "./env.validation";
import { PrismaModule } from "./prisma/prisma.module";
import { PublicApiModule } from "./public-api.module";
import { DEFAULT_LIMIT } from "./throttling/throttle-policies";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot([{ name: "default", ...DEFAULT_LIMIT }]),
    PrismaModule,
    PublicApiModule,
  ],
})
export class AppModule {}
