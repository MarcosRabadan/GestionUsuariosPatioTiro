import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { createTestApp } from "../support/test-app";

// Datos inventados: ningún dato es real.
const SEGUNDA_2026 = { anio: 2026, numero: 2 };

function alta(cambios: Record<string, unknown> = {}) {
  return {
    actividad: SEGUNDA_2026,
    tip: "z-58871 s",
    apellidos: "  garcía peña ",
    nombre: " ana ",
    empleo: "GC",
    unidad: "NUS",
    sesiones: [
      { practica: "TIRO", fecha: "2026-10-01" },
      { practica: "PATIO", fecha: "2026-10-02" },
    ],
    ...cambios,
  };
}

describe("Alta de un Agente manual", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.sesion.deleteMany();
    await prisma.agente.deleteMany();
    await prisma.agenteBorrado.deleteMany();
    await prisma.equivalenciaTip.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  const servidor = () => app.getHttpServer();
  const crear = (datos: Record<string, unknown>) =>
    request(servidor()).post("/api/v1/agentes-manuales").send(datos);

  it("crea el Agente con sus Sesiones manuales y devuelve su ficha", async () => {
    const respuesta = await crear(alta()).expect(201);

    expect(respuesta.body).toMatchObject({
      tip: "Z58871S",
      apellidos: "GARCÍA PEÑA",
      nombre: "ANA",
      empleo: "GC",
      unidad: { codigo: "NUS" },
    });
    const ficha = await request(servidor()).get("/api/v1/agentes/Z58871S").expect(200);
    expect(ficha.body.actividades).toEqual([
      expect.objectContaining({
        actividad: expect.objectContaining({ anio: 2026, numero: 2 }),
        sesiones: [
          expect.objectContaining({ fecha: "2026-10-01", practica: "TIRO", origen: "MANUAL" }),
          expect.objectContaining({ fecha: "2026-10-02", practica: "PATIO", origen: "MANUAL" }),
        ],
      }),
    ]);
  });

  it("sin Excel importado, la Actividad aparece en la lista y el Agente en su estado", async () => {
    await crear(alta({ sesiones: [{ practica: "TIRO", fecha: "2026-10-01" }] })).expect(201);
    await crear(
      alta({ tip: "X12345Y", apellidos: "LÓPEZ", nombre: "LUIS", empleo: undefined }),
    ).expect(201);

    const actividades = await request(servidor()).get("/api/v1/actividades").expect(200);
    expect(actividades.body).toEqual([expect.objectContaining({ anio: 2026, numero: 2 })]);

    const estado = await request(servidor()).get("/api/v1/actividades/2026/2/estado").expect(200);
    const porTip = Object.fromEntries(
      (estado.body.agentes as { tip: string; cumple: boolean; empleo: string }[]).map((a) => [
        a.tip,
        a,
      ]),
    );
    expect(porTip.Z58871S).toMatchObject({ cumple: false });
    expect(porTip.X12345Y).toMatchObject({ cumple: true, empleo: "" });
  });

  it("bloquea un TIP que ya es de un Agente con un 409 tipado", async () => {
    await crear(alta()).expect(201);

    const respuesta = await crear(alta({ tip: "Z58871S", nombre: "OTRA" })).expect(409);

    expect(respuesta.body).toMatchObject({
      motivo: "AGENTE_EXISTE",
      message: "Ya existe: GARCÍA PEÑA, ANA",
      agente: { tip: "Z58871S", apellidos: "GARCÍA PEÑA", nombre: "ANA" },
    });
    expect(await prisma.sesion.count()).toBe(2);
  });

  it("bloquea el TIP de un Agente borrado con un 409 AGENTE_BORRADO y sus datos", async () => {
    await prisma.agenteBorrado.create({
      data: {
        tip: "Z58871S",
        apellidos: "RUIZ MORA",
        nombre: "EVA",
        empleo: "GC",
        sesiones: 3,
        sesionesManuales: "[]",
      },
    });

    const respuesta = await crear(alta()).expect(409);

    expect(respuesta.body).toMatchObject({
      motivo: "AGENTE_BORRADO",
      message: "Ese TIP es de un Agente borrado: RUIZ MORA, EVA",
      agente: { tip: "Z58871S", apellidos: "RUIZ MORA", nombre: "EVA" },
    });
    expect(await prisma.agente.count()).toBe(0);
    expect(await prisma.sesion.count()).toBe(0);
  });

  it.each([
    ["sin guiones", "F88974X"],
    ["con guiones", "f-88974-x"],
  ])(
    "bloquea el TIP erróneo de una Equivalencia de TIP escrito %s con un 409 TIP_ERRONEO",
    async (_caso, tip) => {
      await crear(alta({ tip: "E70003C" })).expect(201);
      await prisma.equivalenciaTip.create({
        data: { tipErroneo: "F88974X", tipCorrecto: "E70003C" },
      });

      const respuesta = await crear(alta({ tip })).expect(409);

      expect(respuesta.body).toMatchObject({
        motivo: "TIP_ERRONEO",
        message: "Ese TIP es el erróneo de E70003C",
        tipCorrecto: "E70003C",
        agente: { tip: "E70003C", apellidos: "GARCÍA PEÑA", nombre: "ANA" },
      });
      expect(await prisma.agente.count()).toBe(1);
      expect(await prisma.sesion.count()).toBe(2);
    },
  );

  it.each([
    ["sin formato letra + 5 dígitos + letra", { tip: "Z5887S" }, "tip"],
    ["con un TIP vacío", { tip: " - " }, "tip"],
    ["con una Unidad que no existe", { unidad: "NOEXISTE" }, undefined],
    ["sin apellidos", { apellidos: "  " }, undefined],
    ["sin nombre", { nombre: "" }, undefined],
    ["sin Sesiones", { sesiones: [] }, undefined],
    [
      "con una Práctica repetida",
      {
        sesiones: [
          { practica: "TIRO", fecha: "2026-10-01" },
          { practica: "TIRO", fecha: "2026-10-02" },
        ],
      },
      "sesiones",
    ],
    [
      "con una fecha inexistente",
      { sesiones: [{ practica: "TIRO", fecha: "2026-02-30" }] },
      "TIRO",
    ],
    ["con una fecha futura", { sesiones: [{ practica: "TIRO", fecha: "2099-10-01" }] }, "TIRO"],
    [
      "con una fecha de julio o agosto",
      { sesiones: [{ practica: "PATIO", fecha: "2026-08-10" }] },
      "PATIO",
    ],
    [
      "con una fecha de otra Actividad",
      { sesiones: [{ practica: "EXTENSIBLE", fecha: "2026-06-05" }] },
      "EXTENSIBLE",
    ],
    [
      "en una Actividad futura",
      {
        actividad: { anio: 2099, numero: 1 },
        sesiones: [{ practica: "TIRO", fecha: "2026-10-01" }],
      },
      "actividad",
    ],
  ])("rechaza el alta %s con un 400 y no guarda nada", async (_caso, cambios, campo) => {
    const respuesta = await crear(alta(cambios)).expect(400);

    if (campo) expect(respuesta.body).toMatchObject({ campo });
    expect(await prisma.agente.count()).toBe(0);
    expect(await prisma.sesion.count()).toBe(0);
  });

  it("explica por qué la fecha no vale", async () => {
    const fuera = await crear(alta({ sesiones: [{ practica: "TIRO", fecha: "2026-06-05" }] }));
    expect(fuera.body.message).toBe(
      "La fecha 05/06/2026 no está en la 2ª Actividad 2026 (del 01/09/2026 al 31/01/2027)",
    );
    const verano = await crear(alta({ sesiones: [{ practica: "TIRO", fecha: "2026-08-10" }] }));
    expect(verano.body.message).toBe(
      "La fecha 10/08/2026 no está en ninguna Actividad: en julio y agosto no hay Actividad",
    );
    const futura = await crear(alta({ sesiones: [{ practica: "TIRO", fecha: "2099-10-01" }] }));
    expect(futura.body.message).toBe(
      "La fecha 01/10/2099 es futura: una Sesión es una asistencia ya hecha",
    );
  });
});
