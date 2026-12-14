import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import * as XLSX from "xlsx";
import { UNIDADES } from "../../../src/libro/interpretacion/unidades";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { createTestApp } from "../support/test-app";

// Datos inventados: ningún dato es real.
interface EstadoAgente {
  tip: string;
  cumple: boolean;
  deBaja: boolean;
}

interface Estado {
  agentes: EstadoAgente[];
  totales: { unidad: { codigo: string }; cumplen: number }[];
}

/**
 * Todos de NUS:
 * - B1: solo tiro en la 1ª y en la 2ª Actividad 2026. Baja de octubre a noviembre de 2026: se
 *   solapa con la 2ª y no con la 1ª.
 * - B2: cumple en la 1ª y en la 2ª. Baja sin fecha hasta desde marzo de 2026: afecta a las dos.
 * - C1: cumple en la 2ª, sin Baja.
 */
const AGENTES = [
  {
    tip: "B1",
    apellidos: "BAJA TEMPORAL",
    sesiones: [
      ["2026-03-10", "TIRO"],
      ["2026-10-10", "TIRO"],
    ],
  },
  {
    tip: "B2",
    apellidos: "BAJA SIN FIN",
    sesiones: [
      ["2026-02-10", "TIRO"],
      ["2026-02-12", "PATIO"],
      ["2026-10-10", "TIRO"],
      ["2026-10-12", "PATIO"],
    ],
  },
  {
    tip: "C1",
    apellidos: "CUMPLE",
    sesiones: [
      ["2026-10-10", "TIRO"],
      ["2026-10-12", "PATIO"],
    ],
  },
];

describe("Bajas", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const servidor = () => app.getHttpServer();

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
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
    for (const { sesiones, ...agente } of AGENTES) {
      await prisma.agente.create({
        data: {
          ...agente,
          nombre: "ANA",
          empleo: "GC",
          sesiones: {
            create: sesiones.map(([fecha, practica], fila) => ({
              fecha,
              practica,
              unidadCodigo: "NUS",
              actividadAnio: 2026,
              actividadNumero: Number(fecha.slice(5, 7)) >= 9 ? 2 : 1,
              pestana: "NUS",
              fila,
            })),
          },
        },
      });
    }
  });

  afterAll(async () => {
    await prisma.baja.deleteMany();
    await app.close();
  });

  const ponerBaja = (tip: string, periodo: { desde: string; hasta?: string | null }) =>
    request(servidor()).post(`/api/v1/agentes/${tip}/bajas`).send(periodo);

  async function estado(ruta: string, query: Record<string, string> = {}): Promise<Estado> {
    const respuesta = await request(servidor())
      .get(`/api/v1/actividades/${ruta}/estado`)
      .query(query)
      .expect(200);
    return respuesta.body as Estado;
  }

  const de = (e: Estado, tip: string) => e.agentes.find((a) => a.tip === tip);
  const cumplenEnNus = (e: Estado) => e.totales.find((t) => t.unidad.codigo === "NUS")?.cumplen;

  async function pendientesXlsx(ruta: string): Promise<string[]> {
    const respuesta = await request(servidor())
      .get(`/api/v1/actividades/${ruta}/pendientes.xlsx`)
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
      defval: "",
    });
    return filas.slice(1).map((f) => f[4]);
  }

  describe("con las Bajas puestas", () => {
    let idTemporal: number;

    beforeAll(async () => {
      const temporal = await ponerBaja("b-1", { desde: "2026-10-01", hasta: "2026-11-30" }).expect(
        201,
      );
      idTemporal = temporal.body.id;
      await ponerBaja("B2", { desde: "2026-03-01" }).expect(201);
    });

    it("se crean con el TIP normalizado y la fecha hasta opcional", async () => {
      const bajas = await request(servidor()).get("/api/v1/agentes/b1/bajas").expect(200);
      expect(bajas.body).toEqual([
        { id: idTemporal, tip: "B1", desde: "2026-10-01", hasta: "2026-11-30" },
      ]);
      const sinFin = await request(servidor()).get("/api/v1/agentes/B2/bajas").expect(200);
      expect(sinFin.body).toMatchObject([{ tip: "B2", desde: "2026-03-01", hasta: null }]);
    });

    it("una Baja que se solapa con la Actividad lo deja de baja y fuera de los Pendientes", async () => {
      const segunda = await estado("2026/2");
      expect(de(segunda, "B1")).toMatchObject({ cumple: false, deBaja: true });
      expect(de(segunda, "C1")).toMatchObject({ cumple: true, deBaja: false });

      const pendientes = await estado("2026/2", { soloPendientes: "true" });
      expect(pendientes.agentes.map((a) => a.tip)).toEqual([]);
      expect(await pendientesXlsx("2026/2")).toEqual([]);
    });

    it("la misma Baja no afecta a la Actividad con la que no se solapa", async () => {
      const primera = await estado("2026/1");
      expect(de(primera, "B1")).toMatchObject({ cumple: false, deBaja: false });

      const pendientes = await estado("2026/1", { soloPendientes: "true" });
      expect(pendientes.agentes.map((a) => a.tip)).toEqual(["B1"]);
      expect(await pendientesXlsx("2026/1")).toEqual(["B1"]);
    });

    it("una Baja sin fecha hasta afecta a todas las Actividades desde que empieza", async () => {
      expect(de(await estado("2026/1"), "B2")).toMatchObject({ cumple: true, deBaja: true });
      expect(de(await estado("2026/2"), "B2")).toMatchObject({ cumple: true, deBaja: true });
    });

    it("quien está de baja no cuenta en las cifras frente a Presentes", async () => {
      // En la 2ª cumplen B2 y C1, pero B2 está de baja.
      expect(cumplenEnNus(await estado("2026/2"))).toBe(1);
      // En la 1ª cumple B2, que está de baja.
      expect(cumplenEnNus(await estado("2026/1"))).toBe(0);
    });

    it("al modificarla o quitarla, el estado cambia al momento", async () => {
      // Acaba antes de la 2ª Actividad: deja de afectarla.
      const modificada = await request(servidor())
        .put(`/api/v1/bajas/${idTemporal}`)
        .send({ desde: "2026-07-01", hasta: "2026-08-31" })
        .expect(200);
      expect(modificada.body).toMatchObject({ desde: "2026-07-01", hasta: "2026-08-31" });
      expect(de(await estado("2026/2"), "B1")).toMatchObject({ deBaja: false });

      // Sin hasta, vuelve a afectarla.
      await request(servidor())
        .put(`/api/v1/bajas/${idTemporal}`)
        .send({ desde: "2026-07-01", hasta: null })
        .expect(200);
      expect(de(await estado("2026/2"), "B1")).toMatchObject({ deBaja: true });

      await request(servidor()).delete(`/api/v1/bajas/${idTemporal}`).expect(204);
      expect(de(await estado("2026/2"), "B1")).toMatchObject({ deBaja: false });
      expect(await pendientesXlsx("2026/2")).toEqual(["B1"]);
      await request(servidor()).get("/api/v1/agentes/B1/bajas").expect(200, []);
    });
  });

  describe("validación", () => {
    it("rechaza fechas que no existen o una fecha hasta anterior a la desde", async () => {
      await ponerBaja("C1", { desde: "2026-02-30" }).expect(400);
      await ponerBaja("C1", { desde: "1/10/2026" }).expect(400);
      await ponerBaja("C1", { desde: "2026-10-10", hasta: "2026-10-09" }).expect(400);
      await request(servidor()).post("/api/v1/agentes/C1/bajas").send({}).expect(400);
      await request(servidor()).get("/api/v1/agentes/C1/bajas").expect(200, []);
    });

    it("responde 404 si el Agente o la Baja no existen", async () => {
      await ponerBaja("NADIE", { desde: "2026-10-01" }).expect(404);
      await request(servidor()).get("/api/v1/agentes/NADIE/bajas").expect(404);
      await request(servidor())
        .put("/api/v1/bajas/999999")
        .send({ desde: "2026-10-01" })
        .expect(404);
      await request(servidor()).delete("/api/v1/bajas/999999").expect(404);
    });
  });
});
