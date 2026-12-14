import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import * as XLSX from "xlsx";
import { PrismaService } from "../../../src/prisma/prisma.service";
import { CABECERA_REGISTRO, construirLibro, serieExcel, type FilaDeLibro } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Libros inventados: ningún dato es real. Los TIP y nombres son propios de este fichero.
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const serie = serieExcel;

function registro(
  fecha: string,
  unidad: string,
  agente: { tip: string; apellidos: string },
  practica: string,
): FilaDeLibro {
  return [serie(fecha), unidad, "GC", agente.apellidos, "ANA", agente.tip, practica];
}

const ROJO = { tip: "R-10001-A", apellidos: "ROJO ALBA" }; // cumple las dos Actividades
const VERDE = { tip: "R10002B", apellidos: "VERDE BRISA" }; // le falta patio en la 2ª
const AZUL = { tip: "R10003C", apellidos: "AZUL CIELO" }; // se le pondrá una Baja
const GRIS = { tip: "R10004D", apellidos: "GRIS NUBE" }; // se borrará
const OCRE = { tip: "R10005E", apellidos: "OCRE TIERRA" }; // Burocrático
const MALVA = { tip: "R10006F", apellidos: "MALVA FLOR" }; // CINOLÓGICO
const CABECERA_UNIDADES: FilaDeLibro = [null, "CODIGO", "CATALOGO", "PRESENTES"];
const CABECERA_ANEXO: FilaDeLibro = [
  "Nº",
  "FECHAS",
  null,
  "UNIDAD",
  "EMPLEO",
  "APELLIDOS",
  "NOMBRE",
  "TIP",
];

const CUADRANTE = "ENERO 27  2027";

function libroOriginal(): Buffer {
  return construirLibro({
    [CUADRANTE]: [
      ["ANEXO II-ENERO 2027"],
      ["PERSONAL ASISTENTE JORNADAS PATIO/TIRO  2ª ACTIVIDAD 2026"],
      CABECERA_REGISTRO,
      [serie("2026-12-30"), "NUS", "GC", VERDE.apellidos, "ANA", VERDE.tip, "PATIO"],
      [serie("2027-01-12"), "NUS", "GC", AZUL.apellidos, "ANA", AZUL.tip, "TIRO"],
      [serie("2027-01-12"), "NUS", null, null, null, null, "TIRO"],
      [],
      CABECERA_UNIDADES,
      ["NUS", 5082, 94, 76],
      ["CINO", 7001, 12, 10],
      ["I.ARMAS", 9001, 5, 4],
      ["TOTAL", null, null, 90],
    ],
    BUROCRATICO: [CABECERA_REGISTRO, registro("2026-10-07", "I.ARMAS", OCRE, "TIRO")],
    NUS: [
      ["1ª ACTIVIDAD 2026"],
      CABECERA_REGISTRO,
      registro("2026-03-02", "NUS", ROJO, "TIRO"),
      registro("2026-03-03", "NUS", ROJO, "PATIO"),
      registro("2026-03-02", "NUS", AZUL, "TIRO"),
      [],
      ["2ª ACTIVIDAD 2026"],
      CABECERA_REGISTRO,
      registro("2026-10-05", "NUS", ROJO, "TIRO"),
      registro("2026-10-06", "NUS", ROJO, "PATIO"),
      registro("2026-10-09", "NUS", ROJO, "EXTENSIBLE"),
      registro("2026-10-05", "NUS", VERDE, "TIRO"),
      registro("2026-10-05", "NUS", AZUL, "TIRO"),
      registro("2026-10-06", "NUS", AZUL, "PATIO"),
      registro("2026-10-06", "NUS", GRIS, "TIRO"),
    ],
    CINOLOGICO: [
      CABECERA_REGISTRO,
      registro("2026-10-05", "CINO", MALVA, "TIRO"),
      registro("2026-10-06", "CINO", MALVA, "PATIO"),
    ],
    EXTENSIBLE: [
      ["JORNADAS ACTUALIZACION DEFENSA EXTENSIBLE"],
      ["ENERO 2027 (2ª ACTIVIDAD 2026)"],
      CABECERA_ANEXO,
      [1, null, null, "NUS", "GC", ROJO.apellidos, "ANA", ROJO.tip], // del mes, sin día
      [2, "15 ENERO", null, "NUS", "GC", VERDE.apellidos, "ANA", VERDE.tip],
      [3, null, null, null, null, null, null, null],
      [4, serie("2027-01-22"), null, "CINO", "GC", MALVA.apellidos, "ANA", MALVA.tip],
    ],
  });
}

interface SesionDeFicha {
  id: number;
  fecha: string;
  practica: string;
  origen: string;
  unidad: { codigo: string };
}

describe("Exportar el Excel completo", () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.convocatoria.deleteMany();
    await prisma.sesion.deleteMany();
    await prisma.sesionEliminada.deleteMany();
    await prisma.baja.deleteMany();
    await prisma.agenteBorrado.deleteMany();
    await prisma.agente.deleteMany();
    await prisma.equivalenciaTip.deleteMany();
    await prisma.tipDudosoRevisado.deleteMany();
    await prisma.importacion.deleteMany();
    await prisma.unidad.updateMany({
      data: {
        codigoCuadrante: null,
        catalogo: null,
        presentes: null,
        catalogoCorregido: null,
        presentesCorregido: null,
      },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const servidor = () => app.getHttpServer();

  async function subir(libro: Buffer) {
    const subida = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro, "jornadas.xlsx")
      .expect(201);
    return subida.body as { id: string; avisos: unknown[]; tipsDudosos: unknown[] };
  }

  async function importar(libro: Buffer) {
    const subida = await subir(libro);
    await request(servidor()).post(`/api/v1/importaciones/${subida.id}/confirmar`).expect(201);
    return subida;
  }

  async function exportar(): Promise<Buffer> {
    const respuesta = await request(servidor())
      .get("/api/v1/excel-completo.xlsx")
      .buffer(true)
      .parse((res, callback) => {
        const trozos: Buffer[] = [];
        res.on("data", (trozo: Buffer) => trozos.push(trozo));
        res.on("end", () => callback(null, Buffer.concat(trozos)));
      })
      .expect(200);
    expect(respuesta.headers["content-type"]).toContain(XLSX_MIME);
    expect(respuesta.headers["content-disposition"]).toMatch(/attachment; filename=".+\.xlsx"/);
    return respuesta.body as Buffer;
  }

  async function sesionesDe(tip: string): Promise<SesionDeFicha[]> {
    const ficha = await request(servidor()).get(`/api/v1/agentes/${tip}`).expect(200);
    return (ficha.body.actividades as { sesiones: SesionDeFicha[] }[]).flatMap((a) => a.sesiones);
  }

  async function sesionDe(tip: string, fecha: string, practica: string): Promise<SesionDeFicha> {
    const sesion = (await sesionesDe(tip)).find(
      (s) => s.fecha === fecha && s.practica === practica,
    );
    if (!sesion) throw new Error(`No hay Sesión ${practica} el ${fecha} de ${tip}`);
    return sesion;
  }

  /** Lo que ve la persona: estado de las Actividades, Convocados, cifras y fichas. */
  async function foto() {
    const get = async (ruta: string) =>
      (await request(servidor()).get(`/api/v1${ruta}`).expect(200)).body;
    const estados = [
      await get("/actividades/2026/1/estado?porPagina=500"),
      await get("/actividades/2026/2/estado?porPagina=500"),
    ];
    const tips = [
      ...new Set(estados.flatMap((e) => (e.agentes as { tip: string }[]).map((a) => a.tip))),
    ].sort();
    const fichas = [];
    for (const tip of tips) {
      const ficha = await get(`/agentes/${tip}`);
      fichas.push({
        ...ficha,
        actividades: (ficha.actividades as { sesiones: SesionDeFicha[] }[]).map((a) => ({
          ...a,
          sesiones: a.sesiones.map(({ id: _id, ...s }) => s),
        })),
        sesionesEliminadas: (ficha.sesionesEliminadas as { id: number }[]).map(
          ({ id: _id, ...s }) => s,
        ),
      });
    }
    const unidades = (await get("/unidades")) as {
      codigo: string;
      catalogo: { vale: number | null };
      presentes: { vale: number | null };
    }[];
    return {
      actividades: await get("/actividades"),
      estados,
      sinSesiones: await get("/actividades/2026/2/sin-sesiones?porPagina=500"),
      fichas,
      cifras: unidades.map((u) => ({
        codigo: u.codigo,
        catalogo: u.catalogo.vale,
        presentes: u.presentes.vale,
      })),
    };
  }

  async function corregir() {
    // Eliminar una Sesión del Excel.
    const tiroAzul = await sesionDe(AZUL.tip, "2026-10-05", "TIRO");
    await request(servidor())
      .delete(`/api/v1/agentes/${AZUL.tip}/sesiones/${tiroAzul.id}`)
      .expect(204);
    // Añadir una Sesión manual.
    await request(servidor())
      .post(`/api/v1/agentes/${VERDE.tip}/sesiones`)
      .send({ practica: "PATIO", fecha: "2026-10-20", unidad: "SSM" })
      .expect(201);
    // Modificar una Sesión del Excel: pasa a ser manual.
    const patioMalva = await sesionDe(MALVA.tip, "2026-10-06", "PATIO");
    await request(servidor())
      .put(`/api/v1/agentes/${MALVA.tip}/sesiones/${patioMalva.id}`)
      .send({ practica: "PATIO", fecha: "2026-10-08", unidad: "CINOLOGICO" })
      .expect(200);
    // Una Baja que afecta a la 2ª Actividad 2026 y no a la 1ª.
    await request(servidor())
      .post(`/api/v1/agentes/${AZUL.tip}/bajas`)
      .send({ desde: "2026-11-01", hasta: null })
      .expect(201);
    // Borrar un Agente.
    await request(servidor()).delete(`/api/v1/agentes/${GRIS.tip}`).expect(204);
    // Corregir el Catálogo.
    await request(servidor()).patch("/api/v1/unidades/NUS").send({ catalogo: 100 }).expect(200);
  }

  it("descarga un .xlsx con las pestañas, cabeceras y filas del Excel mensual", async () => {
    await importar(libroOriginal());
    await corregir();

    const exportado = await exportar();
    const libro = XLSX.read(exportado, { type: "buffer" });

    expect(libro.SheetNames).toEqual([
      CUADRANTE,
      "BUROCRATICO",
      "NUS",
      "SSM",
      "USECIC",
      "CINOLOGICO",
      "SEPRONA",
      "AUTOMOVILISMO",
      "GEDEX",
      "UHEL",
      "EXTENSIBLE",
    ]);

    const filas = (pestana: string) =>
      XLSX.utils.sheet_to_json<(string | number | null)[]>(libro.Sheets[pestana]!, {
        header: 1,
        defval: null,
        blankrows: true,
      });

    // Registro de Unidad: un bloque por Actividad, cada uno con su cabecera y BAJA al final.
    const nus = filas("NUS");
    const cabecera = [...(CABECERA_REGISTRO as string[]), "BAJA"];
    const cabeceras = nus
      .map((f, i) => ({ f, i }))
      .filter(({ f }) => f[0] === "FECHAS")
      .map(({ f, i }) => ({ f: f.slice(0, cabecera.length), i }));
    expect(cabeceras.map(({ f }) => f)).toEqual([cabecera, cabecera]);
    const deDatos = nus.filter((f) => typeof f[0] === "number");
    expect(deDatos[0]).toEqual([
      serie("2026-03-02"),
      "NUS",
      "GC",
      AZUL.apellidos,
      "ANA",
      "R10003C",
      "TIRO",
      null,
    ]);
    // Ordenadas por fecha; el Agente borrado y la Sesión eliminada no salen.
    const fechas = deDatos.map((f) => f[0] as number);
    expect(fechas).toEqual([...fechas].sort((a, b) => a - b));
    expect(deDatos.some((f) => f[5] === "R10004D")).toBe(false);
    expect(
      deDatos.some((f) => f[5] === "R10003C" && f[0] === serie("2026-10-05") && f[6] === "TIRO"),
    ).toBe(false);
    // De baja en la 2ª Actividad: BAJA después de OBSERVACIONES, solo en ese bloque.
    const segundoBloque = nus.slice(cabeceras[1]!.i);
    expect(segundoBloque.find((f) => f[5] === "R10003C")?.[7]).toBe("BAJA");
    expect(deDatos.find((f) => f[5] === "R10003C" && f[0] === serie("2026-03-02"))?.[7]).toBe(null);

    // La Sesión manual sale en la pestaña de su Unidad.
    expect(filas("SSM").filter((f) => typeof f[0] === "number")).toEqual([
      [serie("2026-10-20"), "SSM", "GC", VERDE.apellidos, "ANA", "R10002B", "PATIO", null],
    ]);
    // Burocrático lleva su Unidad en la columna UNIDAD.
    expect(filas("BUROCRATICO").filter((f) => typeof f[0] === "number")).toEqual([
      [serie("2026-10-07"), "I.ARMAS", "GC", OCRE.apellidos, "ANA", "R10005E", "TIRO", null],
    ]);

    // Las fechas son fechas de Excel.
    const conFormatos = XLSX.read(exportado, { type: "buffer", cellNF: true, cellStyles: true });
    const celda = conFormatos.Sheets.NUS![`A${cabeceras[0]!.i + 2}`] as XLSX.CellObject;
    expect(celda.t).toBe("n");
    expect(celda.z).toMatch(/d.*m.*y/i);
    expect(celda.w).toBe("02/03/2026");

    // El Cuadrante, con la tabla de Unidades y el Catálogo que vale.
    const cuadrante = filas(CUADRANTE);
    expect(cuadrante[0]?.[0]).toBe("ANEXO II-ENERO 2027");
    expect(cuadrante).toContainEqual([
      serie("2027-01-12"),
      "NUS",
      "GC",
      AZUL.apellidos,
      "ANA",
      "R10003C",
      "TIRO",
    ]);
    expect(cuadrante).toContainEqual([null, "CODIGO", "CATALOGO", "PRESENTES", null, null, null]);
    expect(cuadrante).toContainEqual(["NUS", 5082, 100, 76, null, null, null]);

    // El Anexo de Extensible.
    const anexo = filas("EXTENSIBLE");
    expect(anexo[0]?.[0]).toBe("JORNADAS ACTUALIZACION DEFENSA EXTENSIBLE");
    expect(anexo).toContainEqual(CABECERA_ANEXO);
    expect(anexo).toContainEqual([1, null, null, "NUS", "GC", ROJO.apellidos, "ANA", "R10001A"]);
    expect(anexo).toContainEqual([
      2,
      serie("2027-01-15"),
      null,
      "NUS",
      "GC",
      VERDE.apellidos,
      "ANA",
      "R10002B",
    ]);

    // Cabeceras en negrita y anchos de columna.
    expect(conFormatos.Sheets.NUS!["!cols"]?.[3]?.wch).toBeGreaterThanOrEqual(
      AZUL.apellidos.length,
    );
    const zip = XLSX.CFB.read(exportado, { type: "buffer" });
    const estilos = XLSX.CFB.find(zip, "/xl/styles.xml");
    const xmlEstilos = estilos?.content.toString() ?? "";
    const xfs = /<cellXfs count="\d+">([\s\S]*?)<\/cellXfs>/.exec(xmlEstilos)?.[1] ?? "";
    const negrita = [...xfs.matchAll(/<xf [^>]*\/>/g)].findIndex(([xf]) =>
      /applyFont="1"/.test(xf),
    );
    expect(xmlEstilos).toContain("<b/>");
    expect(negrita).toBeGreaterThan(0);
    // NUS es la tercera pestaña; su primera cabecera, en negrita.
    const hojaNus = XLSX.CFB.find(zip, "/xl/worksheets/sheet3.xml")?.content.toString() ?? "";
    expect(hojaNus).toContain(`<c r="A${cabeceras[0]!.i + 1}" s="${negrita}"`);
  });

  it("se puede volver a importar y deja el mismo estado, sin avisos", async () => {
    const original = await importar(libroOriginal());
    expect(original.avisos).toEqual([]);
    await corregir();
    const antes = await foto();

    const exportado = await exportar();
    const subida = await subir(exportado);
    expect(subida.avisos).toEqual([]);
    expect(subida.tipsDudosos).toEqual([]);
    await request(servidor()).post(`/api/v1/importaciones/${subida.id}/confirmar`).expect(201);

    expect(await foto()).toEqual(antes);
  });
});
