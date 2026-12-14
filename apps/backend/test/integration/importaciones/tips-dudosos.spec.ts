import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { CABECERA_REGISTRO, construirLibro, serieExcel, type FilaDeLibro } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Libros inventados: ningún dato es real. Los TIP y nombres son propios de este fichero, porque
// la base de datos de los tests se comparte entre ficheros.
function fila(
  fecha: string,
  tip: string,
  apellidos: string,
  nombre: string,
  observaciones = "TIRO",
): FilaDeLibro {
  return [serieExcel(fecha), "NUS", "GC", apellidos, nombre, tip, observaciones];
}

interface Identidad {
  tip: string;
  apellidos: string;
  nombre: string;
  sesiones: number;
  guardado: boolean;
}
interface Caso {
  id: string;
  tipo: string;
  identidades: Identidad[];
}
interface Decision {
  caso: string;
  decision: "FUSIONAR" | "DISTINTOS" | "MISMO_AGENTE";
  tipCorrecto?: string;
}

describe("TIP dudosos y Equivalencias de TIP", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const servidor = () => app.getHttpServer();

  async function subir(libro: Buffer) {
    const res = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro, "jornadas.xls")
      .expect(201);
    return res.body as { id: string; tipsDudosos: Caso[] };
  }

  async function confirmar(id: string, decisiones?: Decision[], estado = 201) {
    const res = await request(servidor())
      .post(`/api/v1/importaciones/${id}/confirmar`)
      .send(decisiones ? { decisiones } : {})
      .expect(estado);
    return res.body;
  }

  /** Solo los casos en los que entra alguno de estos TIP. */
  function casosDe(casos: Caso[], ...tips: string[]): Caso[] {
    return casos.filter((c) => c.identidades.some((i) => tips.includes(i.tip)));
  }

  async function sesionesDe(tip: string): Promise<number | null> {
    const res = await request(servidor()).get(`/api/v1/agentes/${tip}`);
    if (res.status === 404) return null;
    return (res.body.actividades as { sesiones: unknown[] }[]).reduce(
      (total, a) => total + a.sesiones.length,
      0,
    );
  }

  // Mismo nombre con un dígito de más en el TIP; mismo TIP con una errata en el apellido; y un
  // nombre que solo cambia en tildes, Mª y espacios, que no es dudoso.
  const libroConErratas = () =>
    construirLibro({
      NUS: [
        CABECERA_REGISTRO,
        fila("2026-10-01", "F-88742-X", "ROMERO PAZ", "LUIS"),
        fila("2026-10-08", "F88742X", "ROMERO PAZ", "LUIS", "PATIO"),
        fila("2026-09-22", "F889742X", "Romero  Paz", "Luis", "EXTENSIBLE"),
        fila("2026-10-02", "R12080U", "LOAISA COBOS", "PEDRO"),
        fila("2026-10-09", "R12080U", "LOAISA COBAS", "PEDRO", "PATIO"),
        fila("2026-10-03", "V53578C", "GARCÍA ORTIZ", "Mª EUGENIA"),
        fila("2026-10-10", "V53578C", "GARCIA  ORTIZ", "MARIA EUGENIA", "PATIO"),
      ],
    });

  it("detecta, confirma, aplica en la siguiente importación y borra", async () => {
    // 1. Detectar.
    const primera = await subir(libroConErratas());
    const casos = casosDe(primera.tipsDudosos, "F88742X", "R12080U", "V53578C");
    expect(casos).toEqual([
      {
        id: "MISMO_NOMBRE:F88742X|F889742X",
        tipo: "MISMO_NOMBRE",
        identidades: [
          { tip: "F88742X", apellidos: "ROMERO PAZ", nombre: "LUIS", sesiones: 2, guardado: false },
          {
            tip: "F889742X",
            apellidos: "Romero  Paz",
            nombre: "Luis",
            sesiones: 1,
            guardado: false,
          },
        ],
      },
      {
        id: "MISMO_TIP:R12080U|LOAISA COBAS PEDRO|LOAISA COBOS PEDRO",
        tipo: "MISMO_TIP",
        identidades: [
          expect.objectContaining({ tip: "R12080U", apellidos: "LOAISA COBOS" }),
          expect.objectContaining({ tip: "R12080U", apellidos: "LOAISA COBAS" }),
        ],
      },
    ]);

    // 2. Confirmar: la fusión crea una Equivalencia y las Sesiones van al Agente correcto.
    const confirmada = await confirmar(primera.id, [
      { caso: casos[0]!.id, decision: "FUSIONAR", tipCorrecto: "F88742X" },
      { caso: casos[1]!.id, decision: "MISMO_AGENTE" },
    ]);
    expect(confirmada).toMatchObject({ equivalenciasCreadas: 1 });
    const equivalencias = await request(servidor()).get("/api/v1/equivalencias").expect(200);
    expect(equivalencias.body).toEqual([
      expect.objectContaining({
        tipErroneo: "F889742X",
        tipCorrecto: "F88742X",
        apellidos: "ROMERO PAZ",
        nombre: "LUIS",
      }),
    ]);
    expect(await sesionesDe("F88742X")).toBe(3);
    expect(await sesionesDe("F889742X")).toBeNull();

    // 3. Segunda importación con la misma errata: no se pregunta y se aplica sola.
    const segunda = await subir(libroConErratas());
    expect(casosDe(segunda.tipsDudosos, "F88742X", "F889742X", "R12080U")).toEqual([]);
    await confirmar(segunda.id);
    expect(await sesionesDe("F88742X")).toBe(3);
    expect(await sesionesDe("F889742X")).toBeNull();

    // 4. Borrar la Equivalencia: se vuelve a preguntar y, sin decisión, no se fusiona.
    await request(servidor()).delete("/api/v1/equivalencias/F889742X").expect(204);
    await request(servidor()).delete("/api/v1/equivalencias/F889742X").expect(404);
    const tercera = await subir(libroConErratas());
    expect(casosDe(tercera.tipsDudosos, "F889742X").map((c) => c.id)).toEqual([
      "MISMO_NOMBRE:F88742X|F889742X",
    ]);
    await confirmar(tercera.id);
    expect(await sesionesDe("F88742X")).toBe(2);
    expect(await sesionesDe("F889742X")).toBe(1);
  });

  it("recuerda «son distintos» y deja olvidarlo", async () => {
    const libro = () =>
      construirLibro({
        NUS: [
          CABECERA_REGISTRO,
          fila("2026-10-01", "D11111D", "IGUAL NOMBRE", "ANA"),
          fila("2026-10-02", "D22222D", "IGUAL NOMBRE", "ANA"),
        ],
      });
    const primera = await subir(libro());
    const [caso] = casosDe(primera.tipsDudosos, "D11111D");
    expect(caso?.id).toBe("MISMO_NOMBRE:D11111D|D22222D");
    await confirmar(primera.id, [{ caso: caso!.id, decision: "DISTINTOS" }]);
    expect(await sesionesDe("D11111D")).toBe(1);
    expect(await sesionesDe("D22222D")).toBe(1);

    const segunda = await subir(libro());
    expect(casosDe(segunda.tipsDudosos, "D11111D")).toEqual([]);

    const revisados = await request(servidor()).get("/api/v1/equivalencias/revisados").expect(200);
    const revisado = (revisados.body as { id: number; tipA: string }[]).find(
      (r) => r.tipA === "D11111D",
    );
    expect(revisado).toMatchObject({
      tipo: "MISMO_NOMBRE",
      decision: "DISTINTOS",
      tipB: "D22222D",
      nombreA: "IGUAL NOMBRE ANA",
    });
    await request(servidor()).delete(`/api/v1/equivalencias/revisados/${revisado!.id}`).expect(204);

    const tercera = await subir(libro());
    expect(casosDe(tercera.tipsDudosos, "D11111D")).toHaveLength(1);
  });

  it("detecta un TIP nuevo con el nombre de un Agente guardado", async () => {
    const primera = await subir(
      construirLibro({
        NUS: [CABECERA_REGISTRO, fila("2026-10-01", "789906R", "SANZ MOLINA", "EVA")],
      }),
    );
    await confirmar(primera.id);

    const segunda = await subir(
      construirLibro({
        NUS: [
          CABECERA_REGISTRO,
          fila("2026-10-01", "789906R", "SANZ MOLINA", "EVA"),
          fila("2026-10-15", "Y89906R", "SANZ MOLINA", "EVA", "PATIO"),
        ],
      }),
    );
    const casos = casosDe(segunda.tipsDudosos, "Y89906R");
    expect(casos).toEqual([
      expect.objectContaining({
        id: "MISMO_NOMBRE:789906R|Y89906R",
        identidades: [
          expect.objectContaining({ tip: "789906R", guardado: true }),
          expect.objectContaining({ tip: "Y89906R", guardado: false }),
        ],
      }),
    ]);

    // Una decisión que no encaja no guarda nada.
    await confirmar(segunda.id, [{ caso: "no-existe", decision: "DISTINTOS" }], 400);
    await confirmar(
      segunda.id,
      [{ caso: casos[0]!.id, decision: "FUSIONAR", tipCorrecto: "OTRO" }],
      400,
    );
    await confirmar(segunda.id, [{ caso: casos[0]!.id, decision: "MISMO_AGENTE" }], 400);

    await confirmar(segunda.id, [
      { caso: casos[0]!.id, decision: "FUSIONAR", tipCorrecto: "789906R" },
    ]);
    expect(await sesionesDe("789906R")).toBe(2);
    expect(await sesionesDe("Y89906R")).toBeNull();

    // Limpieza: esta Equivalencia no debe afectar a otros tests.
    await request(servidor()).delete("/api/v1/equivalencias/Y89906R").expect(204);
  });

  it("las Convocatorias del Cuadrante con el TIP erróneo van al Agente correcto", async () => {
    const primera = await subir(
      construirLibro({
        NUS: [
          CABECERA_REGISTRO,
          fila("2026-10-05", "K55501K", "TORRES VIDAL", "MARTA"),
          fila("2026-10-02", "K555011K", "TORRES VIDAL", "MARTA"),
        ],
      }),
    );
    const [caso] = casosDe(primera.tipsDudosos, "K55501K");
    await confirmar(primera.id, [{ caso: caso!.id, decision: "FUSIONAR", tipCorrecto: "K55501K" }]);

    const segunda = await subir(
      construirLibro({
        "ENERO 27  2027": [
          ["ANEXO II-ENERO 2027"],
          ["PERSONAL ASISTENTE JORNADAS PATIO/TIRO  2ª ACTIVIDAD 2026"],
          CABECERA_REGISTRO,
          [serieExcel("2027-01-11"), "NUS", "GC", "TORRES VIDAL", "MARTA", "K555011K", "PATIO"],
        ],
        NUS: [CABECERA_REGISTRO, fila("2026-10-05", "K55501K", "TORRES VIDAL", "MARTA")],
      }),
    );
    expect(casosDe(segunda.tipsDudosos, "K55501K", "K555011K")).toEqual([]);
    await confirmar(segunda.id);

    const estado = await request(servidor()).get("/api/v1/actividades/2026/2/estado").expect(200);
    const agentes = estado.body.agentes as {
      tip: string;
      convocatorias: { fecha: string; practica: string }[];
    }[];
    expect(agentes.find((a) => a.tip === "K555011K")).toBeUndefined();
    expect(agentes.find((a) => a.tip === "K55501K")?.convocatorias).toEqual([
      expect.objectContaining({ fecha: "2027-01-11", practica: "PATIO" }),
    ]);

    await request(servidor()).delete("/api/v1/equivalencias/K555011K").expect(204);
  });
});
