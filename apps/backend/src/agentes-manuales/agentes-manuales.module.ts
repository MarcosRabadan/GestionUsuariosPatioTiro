import { Module } from "@nestjs/common";
import { AgentesModule } from "../agentes/agentes.module";
import { AgentesManualesController } from "./agentes-manuales.controller";
import { AgentesManualesService } from "./agentes-manuales.service";

@Module({
  // La ficha del Agente creado la arma el servicio de Agentes.
  imports: [AgentesModule],
  controllers: [AgentesManualesController],
  providers: [AgentesManualesService],
})
export class AgentesManualesModule {}
