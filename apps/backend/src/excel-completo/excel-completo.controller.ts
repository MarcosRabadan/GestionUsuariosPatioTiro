import { Controller, Get, StreamableFile } from "@nestjs/common";
import { ApiOkResponse, ApiProduces, ApiTags } from "@nestjs/swagger";
import { Public } from "../access/access.decorator";
import { XLSX_MIME } from "../libro/escritor-libro";
import { ExcelCompletoService, nombreDeFichero } from "./excel-completo.service";

@ApiTags("excel-completo")
@Controller()
export class ExcelCompletoController {
  constructor(private readonly excelCompleto: ExcelCompletoService) {}

  /**
   * Excel con el estado actual, incluidas las correcciones a mano, con la misma estructura que
   * el mensual: el Cuadrante del último mes importado, BUROCRATICO, una pestaña por Unidad y
   * EXTENSIBLE. Se puede volver a importar.
   */
  @Get("excel-completo.xlsx")
  @Public()
  @ApiProduces(XLSX_MIME)
  @ApiOkResponse({
    description: "Libro .xlsx con el estado actual",
    schema: { type: "string", format: "binary" },
  })
  async descargar(): Promise<StreamableFile> {
    const libro = await this.excelCompleto.libro();
    return new StreamableFile(libro, {
      type: XLSX_MIME,
      disposition: `attachment; filename="${nombreDeFichero()}"`,
    });
  }
}
