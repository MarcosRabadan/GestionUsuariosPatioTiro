import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { UNIDADES } from "../../../src/libro/interpretacion/unidades";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { createTestApp } from "../support/test-app";

// Datos inventados: ningún dato es real. Las Sesiones se escriben directamente en la base de
// datos para poder probar el Extensible aunque la importación todavía no lo lea.
interface SesionDePrueba {
  fecha: string;
  practica: "TIRO" | "PATIO" | "EXTENSIBLE";
  unidad: string;
}

interface AgenteDePrueba {
  tip: string;
  apellidos: string;
  nombre: string;
  sesiones: SesionDePrueba[];
}

interface AgenteRespuesta {
  tip: string;
  cumple: boolean;
  faltan: string[];
  unidad: { codigo: string };
}

describe("Pendientes y filtros del estado de la Actividad", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  async function guardar(agentes: AgenteDePrueba[]): Promise<void> {
    await prisma.sesion.deleteMany();
    await prisma.agente.deleteMany();
    for (const u of UNIDADES) {
      const datos = { nombre: u.nombre, burocratica: u.burocratica };
      await prisma.unidad.upsert({
        where: { codigo: u.codigo },
        create: { codigo: u.codigo, ...datos },
        update: datos,
      });
    }
    for (const a of agentes) {
      await prisma.agente.create({
        data: {
          tip: a.tip,
          apellidos: a.apellidos,
          nombre: a.nombre,
          empleo: "GC",
          sesiones: {
            create: a.sesiones.map((s, i) => {
              const mes = Number(s.fecha.slice(5, 7));
              const anio = Number(s.fecha.slice(0, 4));
              return {
                fecha: s.fecha,
                practica: s.practica,
                unidadCodigo: s.unidad,
                actividadAnio: mes === 1 ? anio - 1 : anio,
                actividadNumero: mes >= 2 && mes <= 6 ? 1 : 2,
                pestana: s.unidad,
                fila: i + 1,
              };
            }),
          },
        },
      });
    }
  }

  async function estado(query: Record<string, string> = {}): Promise<AgenteRespuesta[]> {
    const respuesta = await request(app.getHttpServer())
      .get("/api/v1/actividades/2026/2/estado")
      .query(query)
      .expect(200);
    return respuesta.body.agentes;
  }

  const porTip = (agentes: AgenteRespuesta[], tip: string) => agentes.find((a) => a.tip === tip);

  describe("reglas para cumplir", () => {
    beforeAll(async () => {
      await guardar([
        {
          tip: "N1",
          apellidos: "COMPLETO",
          nombre: "ANA",
          sesiones: [
            { fecha: "2026-10-01", practica: "TIRO", unidad: "NUS" },
            { fecha: "2026-10-08", practica: "PATIO", unidad: "NUS" },
          ],
        },
        {
          tip: "N2",
          apellidos: "SOLO TIRO",
          nombre: "LUIS",
          sesiones: [{ fecha: "2026-10-01", practica: "TIRO", unidad: "NUS" }],
        },
        {
          tip: "N3",
          apellidos: "EXTENSIBLE",
          nombre: "EVA",
          sesiones: [
            { fecha: "2026-10-01", practica: "TIRO", unidad: "SSM" },
            { fecha: "2026-10-09", practica: "EXTENSIBLE", unidad: "SSM" },
          ],
        },
        {
          tip: "N4",
          apellidos: "SOLO EXTENSIBLE",
          nombre: "PEPE",
          sesiones: [{ fecha: "2026-10-09", practica: "EXTENSIBLE", unidad: "SSM" }],
        },
        {
          tip: "B1",
          apellidos: "ARMERO",
          nombre: "JUAN",
          sesiones: [{ fecha: "2026-10-05", practica: "TIRO", unidad: "I.ARMAS" }],
        },
        {
          tip: "B2",
          apellidos: "GATI SIN TIRO",
          nombre: "RITA",
          sesiones: [{ fecha: "2026-10-05", practica: "PATIO", unidad: "GATI" }],
        },
        {
          // Pasó de NUS a GATI dentro de la Actividad: su Unidad actual es GATI.
          tip: "M1",
          apellidos: "MOVIDO",
          nombre: "TEO",
          sesiones: [
            { fecha: "2026-09-10", practica: "PATIO", unidad: "NUS" },
            { fecha: "2026-11-10", practica: "TIRO", unidad: "GATI" },
          ],
        },
      ]);
    });

    it("una Unidad normal cumple con tiro y patio", async () => {
      expect(porTip(await estado(), "N1")).toMatchObject({ cumple: true, faltan: [] });
    });

    it("una Unidad normal con solo tiro está Pendiente de patio", async () => {
      expect(porTip(await estado(), "N2")).toMatchObject({ cumple: false, faltan: ["PATIO"] });
    });

    it("el Extensible no cuenta: con tiro y Extensible sigue Pendiente de patio", async () => {
      const agentes = await estado();
      expect(porTip(agentes, "N3")).toMatchObject({ cumple: false, faltan: ["PATIO"] });
      expect(porTip(agentes, "N4")).toMatchObject({ cumple: false, faltan: ["TIRO", "PATIO"] });
    });

    it("un Burocrático cumple con solo tiro", async () => {
      expect(porTip(await estado(), "B1")).toMatchObject({
        cumple: true,
        faltan: [],
        unidad: { codigo: "I.ARMAS", burocratica: true },
      });
    });

    it("un Burocrático sin tiro está Pendiente de tiro, aunque haya hecho patio", async () => {
      expect(porTip(await estado(), "B2")).toMatchObject({ cumple: false, faltan: ["TIRO"] });
    });

    it("la Unidad actual es la de su Sesión más reciente de la Actividad", async () => {
      expect(porTip(await estado(), "M1")).toMatchObject({
        unidad: { codigo: "GATI" },
        cumple: true,
      });
    });

    it("devuelve las Unidades de la Actividad para el filtro", async () => {
      const respuesta = await request(app.getHttpServer())
        .get("/api/v1/actividades/2026/2/estado")
        .query({ unidad: "NUS" })
        .expect(200);
      expect(respuesta.body.unidades.map((u: { codigo: string }) => u.codigo)).toEqual([
        "GATI",
        "I.ARMAS",
        "NUS",
        "SSM",
      ]);
    });
  });

  describe("filtros", () => {
    beforeAll(async () => {
      await guardar([
        {
          tip: "Z58871S",
          apellidos: "GARCÍA PEÑA",
          nombre: "ANA",
          sesiones: [{ fecha: "2026-10-01", practica: "TIRO", unidad: "NUS" }],
        },
        {
          tip: "D88090A",
          apellidos: "LÓPEZ RUIZ",
          nombre: "MARÍA",
          sesiones: [
            { fecha: "2026-10-01", practica: "TIRO", unidad: "NUS" },
            { fecha: "2026-10-02", practica: "PATIO", unidad: "NUS" },
            { fecha: "2026-10-09", practica: "EXTENSIBLE", unidad: "NUS" },
          ],
        },
        {
          tip: "C22222C",
          apellidos: "GARCÍA LÓPEZ",
          nombre: "PEDRO",
          sesiones: [{ fecha: "2026-10-01", practica: "PATIO", unidad: "CINOLOGICO" }],
        },
        {
          tip: "B11111B",
          apellidos: "MARTÍN",
          nombre: "GARCÍA",
          sesiones: [{ fecha: "2026-10-01", practica: "TIRO", unidad: "I.ARMAS" }],
        },
      ]);
    });

    const tips = (agentes: AgenteRespuesta[]) => agentes.map((a) => a.tip);

    it("sin filtros devuelve todos", async () => {
      expect(tips(await estado())).toEqual(["C22222C", "B11111B", "Z58871S", "D88090A"]);
    });

    it("filtra por Unidad", async () => {
      expect(tips(await estado({ unidad: "NUS" }))).toEqual(["Z58871S", "D88090A"]);
    });

    it("filtra solo los Pendientes", async () => {
      expect(tips(await estado({ soloPendientes: "true" }))).toEqual(["C22222C", "Z58871S"]);
      expect(tips(await estado({ soloPendientes: "false" }))).toHaveLength(4);
    });

    it("busca por apellidos, nombre o TIP, sin importar tildes ni mayúsculas", async () => {
      expect(tips(await estado({ buscar: "garcia" }))).toEqual(["C22222C", "B11111B", "Z58871S"]);
      expect(tips(await estado({ buscar: "maria" }))).toEqual(["D88090A"]);
      expect(tips(await estado({ buscar: "z-58871" }))).toEqual(["Z58871S"]);
      expect(tips(await estado({ buscar: "  peña ana " }))).toEqual(["Z58871S"]);
    });

    it("combina los filtros", async () => {
      expect(tips(await estado({ unidad: "NUS", soloPendientes: "true" }))).toEqual(["Z58871S"]);
      expect(tips(await estado({ buscar: "garcía", soloPendientes: "true" }))).toEqual([
        "C22222C",
        "Z58871S",
      ]);
      expect(
        tips(await estado({ buscar: "garcia", unidad: "CINOLOGICO", soloPendientes: "true" })),
      ).toEqual(["C22222C"]);
      expect(tips(await estado({ buscar: "lopez", unidad: "I.ARMAS" }))).toEqual([]);
    });

    it("las pestañas Tiro, Patio y Extensible dejan solo a quien ha hecho esa Práctica", async () => {
      expect(tips(await estado({ hecha: "TIRO" }))).toEqual(["B11111B", "Z58871S", "D88090A"]);
      expect(tips(await estado({ hecha: "PATIO" }))).toEqual(["C22222C", "D88090A"]);
      expect(tips(await estado({ hecha: "EXTENSIBLE" }))).toEqual(["D88090A"]);
      expect(tips(await estado({ hecha: "TIRO", unidad: "NUS", buscar: "garcia" }))).toEqual([
        "Z58871S",
      ]);
    });

    it("rechaza una pestaña que no es una Práctica", async () => {
      await request(app.getHttpServer())
        .get("/api/v1/actividades/2026/2/estado")
        .query({ hecha: "NATACION" })
        .expect(400);
    });

    it("rechaza un valor de «solo Pendientes» que no es sí o no", async () => {
      await request(app.getHttpServer())
        .get("/api/v1/actividades/2026/2/estado")
        .query({ soloPendientes: "quizá" })
        .expect(400);
    });
  });
});
