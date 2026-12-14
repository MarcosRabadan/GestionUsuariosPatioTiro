import { Module } from "@nestjs/common";
import { AgentesBorradosController } from "./agentes-borrados.controller";
import { AgentesBorradosService } from "./agentes-borrados.service";

@Module({
  controllers: [AgentesBorradosController],
  providers: [AgentesBorradosService],
})
export class AgentesBorradosModule {}
