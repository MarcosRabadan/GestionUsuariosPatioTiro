import { Module } from "@nestjs/common";
import { ExcelCompletoController } from "./excel-completo.controller";
import { ExcelCompletoService } from "./excel-completo.service";

@Module({
  controllers: [ExcelCompletoController],
  providers: [ExcelCompletoService],
})
export class ExcelCompletoModule {}
