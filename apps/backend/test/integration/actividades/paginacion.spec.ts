import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import * as XLSX from "xlsx";
import { UNIDADES } from "../../../src/libro/interpretacion/unidades";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { createTestApp } from "../support/test-app";

// Datos inventados: ningún dato es real.
interface AgenteDePrueba {
  tip: string;
  apellidos: string;
  unidad: string;
  /** Prácticas hechas, todas el mismo día. */
  practicas: ("TIRO" | "PATIO")[];
  fecha: string;
}

interface Respuesta {
  total: number;
  pagina: number;
  porPagina: number;
  agentes: { tip: string; apellidos: string; unidad: { codigo: string } }[];
}

const numero = (i: number) => String(i).padStart(3, "0");

/**
 * - 120 Agentes de NUS: los pares cumplen y los impares están Pendientes de patio (60).
 * - 3 Agentes de CINOLOGICO que cumplen: por Unidad van antes que los de NUS.
 * Se guardan desordenados para que el orden lo ponga el backend.
 */
function agentesDeLaActividad(fecha: string): AgenteDePrueba[] {
  const nus = Array.from({ length: 120 }, (_, i) => ({
    tip: `N${numero(i)}`,
    apellidos: `NUS ${numero(i)}`,
    unidad: "NUS",
    practicas: i % 2 === 0 ? (["TIRO", "PATIO"] as const) : (["TIRO"] as const),
    fecha,
  }));
  const cino = Array.from({ length: 3 }, (_, i) => ({
    tip: `C${numero(i)}`,
    apellidos: `ZZ CINO ${numero(i)}`,
    unidad: "CINOLOGICO",
    practicas: ["TIRO", "PATIO"] as const,
    fecha,
  }));
  return [...nus, ...cino].reverse().map((a) => ({ ...a, practicas: [...a.practicas] }));
}

describe("Paginación y orden de las listas", () => {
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
    await prisma.baja.deleteMany();
    await prisma.convocatoria.deleteMany();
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
      const mes = Number(a.fecha.slice(5, 7));
      await prisma.agente.create({
        data: {
          tip: a.tip,
          apellidos: a.apellidos,
          nombre: "ANA",
          empleo: "GC",
          sesiones: {
            create: a.practicas.map((practica, i) => ({
              fecha: a.fecha,
              practica,
              unidadCodigo: a.unidad,
              actividadAnio: Number(a.fecha.slice(0, 4)),
              actividadNumero: mes >= 2 && mes <= 6 ? 1 : 2,
              pestana: a.unidad,
              fila: i + 1,
            })),
          },
        },
      });
    }
  }

  const tips = (r: Respuesta) => r.agentes.map((a) => a.tip);

  describe("estado de la Actividad", () => {
    beforeAll(async () => {
      await guardar(agentesDeLaActividad("2026-10-01"));
    });

    async function estado(query: Record<string, string | number> = {}): Promise<Respuesta> {
      const respuesta = await request(app.getHttpServer())
        .get("/api/v1/actividades/2026/2/estado")
        .query(query)
        .expect(200);
      return respuesta.body as Respuesta;
    }

    it("devuelve la primera página de 20 con el total", async () => {
      const r = await estado();

      expect(r).toMatchObject({ total: 123, pagina: 1, porPagina: 20 });
      expect(r.agentes).toHaveLength(20);
    });

    it("ordena por Unidad y después por apellidos, igual entre páginas", async () => {
      const paginas = [1, 2, 3].map((pagina) => ({ pagina, porPagina: 50 }));
      const respuestas = await Promise.all(paginas.map((q) => estado(q)));

      expect(respuestas.map((p) => p.agentes.length)).toEqual([50, 50, 23]);
      const todos = respuestas.flatMap(tips);
      expect(todos).toEqual([
        "C000",
        "C001",
        "C002",
        ...Array.from({ length: 120 }, (_, i) => `N${numero(i)}`),
      ]);
      expect(tips(await estado({ porPagina: 500 }))).toEqual(todos);
    });

    it("los filtros cuentan sobre todos los Agentes, no sobre la página", async () => {
      const pendientes = await estado({ unidad: "NUS", soloPendientes: "true", porPagina: 50 });
      expect(pendientes).toMatchObject({ total: 60, pagina: 1 });
      expect(pendientes.agentes).toHaveLength(50);

      const segunda = await estado({
        unidad: "NUS",
        soloPendientes: "true",
        pagina: 2,
        porPagina: 50,
      });
      expect(tips(segunda)).toEqual(
        Array.from({ length: 10 }, (_, i) => `N${numero(100 + 2 * i + 1)}`),
      );

      const busqueda = await estado({ buscar: "cino" });
      expect(busqueda).toMatchObject({ total: 3 });
      expect(tips(busqueda)).toEqual(["C000", "C001", "C002"]);
    });

    it("los totales por Unidad son de toda la Actividad, en cualquier página", async () => {
      const respuesta = await request(app.getHttpServer())
        .get("/api/v1/actividades/2026/2/estado")
        .query({ pagina: 3, unidad: "CINOLOGICO" })
        .expect(200);
      const totales = respuesta.body.totales as { unidad: { codigo: string }; cumplen: number }[];

      expect(totales.find((t) => t.unidad.codigo === "NUS")?.cumplen).toBe(60);
      expect(respuesta.body.unidades.map((u: { codigo: string }) => u.codigo)).toEqual([
        "CINOLOGICO",
        "NUS",
      ]);
    });

    it("una página más allá de la última devuelve la última", async () => {
      const r = await estado({ buscar: "cino", pagina: 7 });
      expect(r).toMatchObject({ total: 3, pagina: 1 });
      expect(r.agentes).toHaveLength(3);
    });

    it("rechaza una página o un tamaño no válidos", async () => {
      for (const query of [
        { pagina: 0 },
        { pagina: "dos" },
        { porPagina: 0 },
        { porPagina: 501 },
      ]) {
        await request(app.getHttpServer())
          .get("/api/v1/actividades/2026/2/estado")
          .query(query)
          .expect(400);
      }
    });

    it("la exportación de Pendientes saca todos los Pendientes, no solo una página", async () => {
      const respuesta = await request(app.getHttpServer())
        .get("/api/v1/actividades/2026/2/pendientes.xlsx")
        .buffer(true)
        .parse((res, callback) => {
          const trozos: Buffer[] = [];
          res.on("data", (trozo: Buffer) => trozos.push(trozo));
          res.on("end", () => callback(null, Buffer.concat(trozos)));
        })
        .expect(200);
      const libro = XLSX.read(respuesta.body as Buffer, { type: "buffer" });
      const filas = XLSX.utils.sheet_to_json<string[]>(libro.Sheets[libro.SheetNames[0]], {
        header: 1,
      });

      // La cabecera y los 60 Pendientes.
      expect(filas).toHaveLength(61);
    });
  });

  describe("Sin Sesiones", () => {
    beforeAll(async () => {
      // Todos con Sesiones en la 1ª Actividad 2026 y ninguna en la 2ª.
      await guardar(agentesDeLaActividad("2026-03-10"));
    });

    async function sinSesiones(query: Record<string, string | number> = {}) {
      const respuesta = await request(app.getHttpServer())
        .get("/api/v1/actividades/2026/2/sin-sesiones")
        .query(query)
        .expect(200);
      return respuesta.body as Respuesta & { deBaja: { tip: string }[] };
    }

    it("pagina de 20 en 20, por Unidad y apellidos, con el total", async () => {
      const primera = await sinSesiones();
      expect(primera).toMatchObject({ total: 123, pagina: 1, porPagina: 20 });
      expect(primera.agentes).toHaveLength(20);
      expect(tips(primera).slice(0, 4)).toEqual(["C000", "C001", "C002", "N000"]);

      const tercera = await sinSesiones({ pagina: 3, porPagina: 50 });
      expect(tips(tercera)).toEqual(Array.from({ length: 23 }, (_, i) => `N${numero(97 + i)}`));
    });

    it("el filtro de Unidad cuenta sobre todos y los de baja no cuentan ni se paginan", async () => {
      await request(app.getHttpServer())
        .post("/api/v1/agentes/N000/bajas")
        .send({ desde: "2026-09-01" })
        .expect(201);
      await request(app.getHttpServer())
        .post("/api/v1/agentes/N001/bajas")
        .send({ desde: "2026-09-01" })
        .expect(201);

      const nus = await sinSesiones({ unidad: "NUS", porPagina: 10 });
      expect(nus).toMatchObject({ total: 118, pagina: 1, porPagina: 10 });
      expect(tips(nus)[0]).toBe("N002");
      expect(nus.deBaja.map((d) => d.tip)).toEqual(["N000", "N001"]);
    });

    it("rechaza una página no válida", async () => {
      await request(app.getHttpServer())
        .get("/api/v1/actividades/2026/2/sin-sesiones")
        .query({ pagina: -1 })
        .expect(400);
    });
  });
});
