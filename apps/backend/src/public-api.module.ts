import { Module } from "@nestjs/common";
import { ActividadesModule } from "./actividades/actividades.module";
import { AgentesModule } from "./agentes/agentes.module";
import { AgentesManualesModule } from "./agentes-manuales/agentes-manuales.module";
import { BajasModule } from "./bajas/bajas.module";
import { AgentesBorradosModule } from "./agentes-borrados/agentes-borrados.module";
import { EquivalenciasModule } from "./equivalencias/equivalencias.module";
import { ExcelCompletoModule } from "./excel-completo/excel-completo.module";
import { HealthModule } from "./health/health.module";
import { ImportacionesModule } from "./importaciones/importaciones.module";
import { SesionesModule } from "./sesiones/sesiones.module";
import { SinSesionesModule } from "./sin-sesiones/sin-sesiones.module";
import { UnidadesModule } from "./unidades/unidades.module";

// Registro único de los módulos de la API: Swagger y openapi.json salen de aquí.
@Module({
  imports: [
    HealthModule,
    ImportacionesModule,
    ActividadesModule,
    AgentesModule,
    AgentesManualesModule,
    BajasModule,
    AgentesBorradosModule,
    SesionesModule,
    SinSesionesModule,
    EquivalenciasModule,
    UnidadesModule,
    ExcelCompletoModule,
  ],
})
export class PublicApiModule {}
