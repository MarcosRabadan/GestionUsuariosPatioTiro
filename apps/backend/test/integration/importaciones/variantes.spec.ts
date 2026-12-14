import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { CABECERA_REGISTRO, construirLibro, serieExcel, type FilaDeLibro } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Libros inventados: ningún dato es real.
const TITULO_2A_2026 = "PERSONAL ASISTENTE JORNADAS PATIO/TIRO  2ª ACTIVIDAD 2026";
const TIP = "Z-11111-A";

/** Fila de Registro de Unidad del Agente de prueba; `extra` va después de OBSERVACIONES. */
function fila(
  fecha: string | number | null,
  observaciones: string,
  ...extra: string[]
): FilaDeLibro {
  return [fecha, "NUS", "GC", "APELLIDO", "NOMBRE", TIP, observaciones, ...extra];
}

const serie = serieExcel;

interface Esperado {
  /** Fechas de las Sesiones de tiro y de patio, en orden. */
  tiro?: string[];
  patio?: string[];
  extensible?: number;
  /** Motivo del aviso de la fila 3 de la pestaña NUS. */
  aviso?: RegExp;
}

interface Caso {
  caso: string;
  fila: FilaDeLibro;
  esperado: Esperado;
  /** Título del Cuadrante; por defecto, el de la 2ª Actividad 2026. */
  titulo?: string | null;
}

const CASOS: Caso[] = [
  // OBSERVACIONES
  { caso: "TIRO", fila: fila(serie("2026-10-05"), "TIRO"), esperado: { tiro: ["2026-10-05"] } },
  {
    caso: "PATIO con espacio al final",
    fila: fila(serie("2026-10-05"), "PATIO "),
    esperado: { patio: ["2026-10-05"] },
  },
  {
    caso: "tiro en minúsculas y con espacios",
    fila: fila(serie("2026-10-05"), "  tiro "),
    esperado: { tiro: ["2026-10-05"] },
  },
  {
    caso: "EXTENSIBLE: se lee, pero no es tiro ni patio",
    fila: fila(serie("2026-10-09"), "EXTENSIBLE"),
    esperado: { extensible: 1 },
  },
  {
    caso: "PATIO -TIRO con «13-14 ABRIL»",
    fila: fila("13-14 ABRIL", "PATIO -TIRO"),
    esperado: { patio: ["2026-04-13"], tiro: ["2026-04-14"] },
  },
  {
    caso: "TIRO-PATIO con «23 Y 24 FEBRERO»",
    fila: fila("23 Y 24 FEBRERO", "TIRO-PATIO"),
    esperado: { tiro: ["2026-02-23"], patio: ["2026-02-24"] },
  },
  {
    caso: "PATIO-TIRO con «9 Y 10 MARZO»",
    fila: fila("9 Y 10 MARZO", "PATIO-TIRO"),
    esperado: { patio: ["2026-03-09"], tiro: ["2026-03-10"] },
  },
  {
    caso: "vacía con fecha de dos días: patio el primero y tiro el segundo",
    fila: fila("13-14 ABRIL", ""),
    esperado: { patio: ["2026-04-13"], tiro: ["2026-04-14"] },
  },
  {
    caso: "SOLO TIRO DIA dd/mm/aaaa",
    fila: fila(serie("2026-05-11"), "SOLO TIRO DIA 14/05/2026"),
    esperado: { tiro: ["2026-05-14"] },
  },
  {
    caso: "SOLO PATIO DIA con solo el día: mes y año de la fecha de la fila",
    fila: fila("3-4 MAYO", "SOLO PATIO DIA 4"),
    esperado: { patio: ["2026-05-04"] },
  },
  {
    caso: "SOLO TIRO sin DIA",
    fila: fila(serie("2026-05-11"), "SOLO TIRO 18/05/2026"),
    esperado: { tiro: ["2026-05-18"] },
  },
  {
    caso: "ANULADO en OBSERVACIONES",
    fila: fila(serie("2026-10-05"), "ANULADO"),
    esperado: {},
  },
  {
    caso: "ANULADO en una columna aparte",
    fila: fila(serie("2026-10-05"), "TIRO", "ANULADO"),
    esperado: {},
  },
  {
    caso: "una nota se ignora: la fila se lee como si OBSERVACIONES estuviera vacía",
    fila: fila(serie("2026-10-05"), "LE FALTA PATIO"),
    esperado: { aviso: /no dice qué Práctica/ },
  },
  {
    caso: "LE FALTA PATIO con fecha de dos días: solo cuenta el tiro",
    fila: fila("13-14 ABRIL", "LE FALTA PATIO"),
    esperado: { tiro: ["2026-04-14"] },
  },
  {
    caso: "FALTA TIRO con fecha de dos días: solo cuenta el patio",
    fila: fila("13-14 ABRIL", "FALTA TIRO"),
    esperado: { patio: ["2026-04-13"] },
  },
  // Fechas
  {
    caso: "«18  DE MARZO», con doble espacio",
    fila: fila("18  DE MARZO", "TIRO"),
    esperado: { tiro: ["2026-03-18"] },
  },
  {
    caso: "«4 DE MAYO»",
    fila: fila("4 DE MAYO", "PATIO"),
    esperado: { patio: ["2026-05-04"] },
  },
  {
    caso: "enero es de la 2ª Actividad: año siguiente al del título",
    fila: fila("15 ENERO", "TIRO"),
    esperado: { tiro: ["2027-01-15"] },
  },
  {
    caso: "con la 1ª Actividad en el título, octubre es del año anterior",
    titulo: "PERSONAL ASISTENTE JORNADAS PATIO/TIRO 1ª ACTIVIDAD 2027",
    fila: fila("20 OCTUBRE", "PATIO"),
    esperado: { patio: ["2026-10-20"] },
  },
  {
    caso: "fecha de texto con año",
    fila: fila("18 DE MARZO DE 2025", "TIRO"),
    esperado: { tiro: ["2025-03-18"] },
  },
  {
    caso: "fecha dd/mm/aaaa escrita como texto",
    fila: fila("05/10/2026", "TIRO"),
    esperado: { tiro: ["2026-10-05"] },
  },
  // Avisos
  {
    caso: "TIP sin fecha",
    fila: fila(null, "TIRO"),
    esperado: { aviso: /no tiene fecha/ },
  },
  {
    caso: "fecha en agosto",
    fila: fila(serie("2026-08-04"), "TIRO"),
    esperado: { aviso: /04\/08\/2026.*julio o agosto/ },
  },
  {
    caso: "fecha en julio, en texto",
    fila: fila("7 DE JULIO", "PATIO"),
    esperado: { aviso: /julio o agosto/ },
  },
  {
    caso: "vacía con fecha de un solo día",
    fila: fila("18 DE MARZO", ""),
    esperado: { aviso: /no dice qué Práctica/ },
  },
  {
    caso: "dos Prácticas con fecha de un solo día",
    fila: fila(serie("2026-10-05"), "PATIO-TIRO"),
    esperado: { aviso: /dos días/ },
  },
  {
    caso: "OBSERVACIONES que no se entiende",
    fila: fila(serie("2026-10-05"), "VER CUADRANTE"),
    esperado: { aviso: /«VER CUADRANTE» no se entiende/ },
  },
  {
    caso: "fecha que no se entiende",
    fila: fila("PRÓXIMAMENTE", "TIRO"),
    esperado: { aviso: /«PRÓXIMAMENTE» no se entiende/ },
  },
  {
    caso: "fecha sin año y libro sin Actividad",
    titulo: null,
    fila: fila("18 DE MARZO", "TIRO"),
    esperado: { aviso: /no trae año/ },
  },
];

describe("importación: variantes de OBSERVACIONES y de fechas", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const servidor = () => app.getHttpServer();

  /** Sube y confirma; devuelve la respuesta de la subida y las fechas de tiro y patio. */
  async function importar(libro: Buffer) {
    const subida = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro, "jornadas.xls")
      .expect(201);
    await request(servidor()).post(`/api/v1/importaciones/${subida.body.id}/confirmar`).expect(201);

    const tiro: string[] = [];
    const patio: string[] = [];
    const actividades = await request(servidor()).get("/api/v1/actividades").expect(200);
    for (const { anio, numero } of actividades.body as { anio: number; numero: number }[]) {
      const estado = await request(servidor())
        .get(`/api/v1/actividades/${anio}/${numero}/estado`)
        .expect(200);
      for (const agente of estado.body.agentes as { tiro: string | null; patio: string | null }[]) {
        if (agente.tiro) tiro.push(agente.tiro);
        if (agente.patio) patio.push(agente.patio);
      }
    }
    return { subida: subida.body, tiro: tiro.sort(), patio: patio.sort() };
  }

  it.each(CASOS)("$caso", async ({ fila: filaDeCaso, esperado, titulo = TITULO_2A_2026 }) => {
    const libro = construirLibro({
      "OCTUBRE 26  2026": titulo === null ? [["CUADRANTE"]] : [[titulo]],
      NUS: [["NUCLEO DE SERVICIOS"], CABECERA_REGISTRO, filaDeCaso],
    });

    const { subida, tiro, patio } = await importar(libro);

    expect({ tiro, patio }).toEqual({ tiro: esperado.tiro ?? [], patio: esperado.patio ?? [] });
    expect(subida.porPractica).toEqual({
      tiro: esperado.tiro?.length ?? 0,
      patio: esperado.patio?.length ?? 0,
      extensible: esperado.extensible ?? 0,
    });
    expect(subida.avisos).toEqual(
      esperado.aviso
        ? [{ pestana: "NUS", fila: 3, motivo: expect.stringMatching(esperado.aviso) }]
        : [],
    );
  });

  it("sin título del Cuadrante, el año sale de la fecha en número de serie más reciente", async () => {
    const libro = construirLibro({
      NUS: [
        CABECERA_REGISTRO,
        fila(serie("2026-03-02"), "TIRO"),
        fila(serie("2026-10-01"), "PATIO"),
        fila("15 ENERO", "TIRO"), // 2ª Actividad 2026 ⇒ enero de 2027
      ],
    });
    const { subida, tiro } = await importar(libro);
    expect(subida.avisos).toEqual([]);
    expect(tiro).toEqual(["2026-03-02", "2027-01-15"]);
  });

  it("cada aviso dice su pestaña y su fila; las filas sin TIP se ignoran sin aviso", async () => {
    const libro = construirLibro({
      "OCTUBRE 26  2026": [[TITULO_2A_2026]],
      NUS: [
        ["NUCLEO DE SERVICIOS"],
        CABECERA_REGISTRO,
        fila(serie("2026-10-05"), "TIRO"),
        [],
        ["TOTAL", null, null, null, null, null, "12"],
      ],
      SSM: [
        [null, "MARIVENT"],
        [null, ...CABECERA_REGISTRO],
        [null, serie("2026-10-06"), "SSM", "GC", "OTRO", "AGENTE", "S1", "PATIO"],
        [null, null, "SSM", "GC", "OTRO", "AGENTE", "S1", ""], // nombre repetido sin fecha
        [null, serie("2026-08-10"), "SSM", "GC", "OTRO", "AGENTE", "S1", "TIRO"],
      ],
    });
    const { subida } = await importar(libro);
    expect(subida.sesiones).toBe(2);
    expect(subida.avisos).toEqual([
      { pestana: "SSM", fila: 4, motivo: expect.stringMatching(/no tiene fecha/) },
      { pestana: "SSM", fila: 5, motivo: expect.stringMatching(/julio o agosto/) },
    ]);
  });
});
