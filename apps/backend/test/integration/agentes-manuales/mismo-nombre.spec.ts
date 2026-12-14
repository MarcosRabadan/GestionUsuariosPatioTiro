import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { CABECERA_REGISTRO, construirLibro, serieExcel } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Datos inventados: ningún dato es real.
function alta(cambios: Record<string, unknown> = {}) {
  return {
    actividad: { anio: 2026, numero: 2 },
    tip: "M24680Q",
    apellidos: "GARCÍA ORTIZ",
    nombre: "Mª EUGENIA",
    unidad: "NUS",
    sesiones: [{ practica: "TIRO", fecha: "2026-10-01" }],
    ...cambios,
  };
}

describe("Alta de un Agente manual con el mismo nombre que otro", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.sesion.deleteMany();
    await prisma.agente.deleteMany();
    await prisma.tipDudosoRevisado.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  const servidor = () => app.getHttpServer();
  const crear = (datos: Record<string, unknown>) =>
    request(servidor()).post("/api/v1/agentes-manuales").send(datos);

  // El mismo nombre escrito de otra forma: sin tildes, `MARIA` por `Mª` y espacios de más.
  const otraPersona = (cambios: Record<string, unknown> = {}) =>
    alta({ tip: "N13579R", apellidos: "garcia  ortiz", nombre: "maria eugenia", ...cambios });

  it("sin confirmar, responde 409 MISMO_NOMBRE con el Agente que coincide y no crea nada", async () => {
    await crear(alta()).expect(201);

    const respuesta = await crear(otraPersona()).expect(409);

    expect(respuesta.body).toMatchObject({
      motivo: "MISMO_NOMBRE",
      message:
        "Ya hay un Agente llamado GARCÍA ORTIZ, Mª EUGENIA con el TIP M24680Q. ¿Es otra persona?",
      agente: { tip: "M24680Q", apellidos: "GARCÍA ORTIZ", nombre: "Mª EUGENIA" },
    });
    expect(await prisma.agente.count()).toBe(1);
    expect(await prisma.sesion.count()).toBe(1);
    expect(await prisma.tipDudosoRevisado.count()).toBe(0);
  });

  it("compara el nombre entero: un apellido distinto no es el mismo nombre", async () => {
    await crear(alta()).expect(201);

    await crear(otraPersona({ apellidos: "GARCÍA ORTÍN" })).expect(201);
  });

  it("al confirmar que es otra persona, lo crea y guarda el TIP dudoso revisado", async () => {
    await crear(alta()).expect(201);

    const respuesta = await crear(otraPersona({ esOtraPersona: true })).expect(201);

    expect(respuesta.body).toMatchObject({ tip: "N13579R", apellidos: "GARCIA  ORTIZ" });
    expect(await prisma.tipDudosoRevisado.findMany()).toEqual([
      expect.objectContaining({
        clave: "MISMO_NOMBRE:M24680Q|N13579R",
        tipo: "MISMO_NOMBRE",
        decision: "DISTINTOS",
        tipA: "M24680Q",
        nombreA: "GARCÍA ORTIZ Mª EUGENIA",
        tipB: "N13579R",
        nombreB: "GARCIA  ORTIZ MARIA EUGENIA",
      }),
    ]);
  });

  it("una importación posterior con los dos Agentes no pregunta ese caso", async () => {
    await crear(alta()).expect(201);
    await crear(otraPersona({ esOtraPersona: true })).expect(201);

    const libro = construirLibro({
      NUS: [
        CABECERA_REGISTRO,
        [serieExcel("2026-10-05"), "NUS", "GC", "GARCÍA ORTIZ", "Mª EUGENIA", "M24680Q", "TIRO"],
        [
          serieExcel("2026-10-06"),
          "NUS",
          "GC",
          "GARCIA ORTIZ",
          "MARIA EUGENIA",
          "N13579R",
          "PATIO",
        ],
      ],
    });
    const subida = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro, "jornadas.xls")
      .expect(201);

    expect(subida.body.tipsDudosos).toEqual([]);
  });
});
