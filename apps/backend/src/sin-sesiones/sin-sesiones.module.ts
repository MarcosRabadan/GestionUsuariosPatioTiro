import { Module } from "@nestjs/common";
import { SinSesionesController } from "./sin-sesiones.controller";
import { SinSesionesService } from "./sin-sesiones.service";

@Module({
  controllers: [SinSesionesController],
  providers: [SinSesionesService],
})
export class SinSesionesModule {}
