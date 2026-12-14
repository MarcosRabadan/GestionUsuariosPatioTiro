import { Module } from "@nestjs/common";
import { EquivalenciasController } from "./equivalencias.controller";
import { EquivalenciasService } from "./equivalencias.service";

@Module({
  controllers: [EquivalenciasController],
  providers: [EquivalenciasService],
})
export class EquivalenciasModule {}
