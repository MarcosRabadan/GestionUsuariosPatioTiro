import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { CABECERA_REGISTRO, construirLibro, serieExcel, type FilaDeLibro } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Libros inventados: ningún dato es real.
function libro({ catalogoNus, presentesNus }: { catalogoNus: number; presentesNus: number }) {
  return construirLibro({
    "ENERO 27  2027": [
      ["ANEXO II-ENERO 2027"],
      ["PERSONAL ASISTENTE JORNADAS PATIO/TIRO  2ª ACTIVIDAD 2026"],
      CABECERA_REGISTRO,
      [],
      [null, "CODIGO", "CATALOGO", "PRESENTES"],
      ["NUS", 5082, catalogoNus, presentesNus],
      ["AUTOMOVILISO", 100315, 7, 7],
    ],
    NUS: [
      CABECERA_REGISTRO,
      registro("2026-10-05", "A11111A", "TIRO"),
      registro("2026-10-06", "A11111A", "PATIO"),
    ],
  });
}

function registro(fecha: string, tip: string, practica: string): FilaDeLibro {
  return [serieExcel(fecha), "NUS", "GC", "APELLIDO", "NOMBRE", tip, practica];
}

interface CifraRespuesta {
  excel: number | null;
  corregido: number | null;
  vale: number | null;
  editado: boolean;
}

interface UnidadRespuesta {
  codigo: string;
  nombre: string;
  codigoCuadrante: string | null;
  catalogo: CifraRespuesta;
  presentes: CifraRespuesta;
}

describe("Unidades: Catálogo y Presentes", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const servidor = () => app.getHttpServer();

  async function importar(cifras: { catalogoNus: number; presentesNus: number }) {
    const subida = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro(cifras), "jornadas.xls")
      .expect(201);
    await request(servidor()).post(`/api/v1/importaciones/${subida.body.id}/confirmar`).expect(201);
  }

  async function nus(): Promise<UnidadRespuesta> {
    const respuesta = await request(servidor()).get("/api/v1/unidades").expect(200);
    const unidad = (respuesta.body as UnidadRespuesta[]).find((u) => u.codigo === "NUS");
    if (!unidad) throw new Error("No sale NUS");
    return unidad;
  }

  async function totalNus() {
    const respuesta = await request(servidor())
      .get("/api/v1/actividades/2026/2/estado")
      .expect(200);
    return (
      respuesta.body.totales as {
        unidad: { codigo: string };
        catalogo: number;
        presentes: number;
      }[]
    ).find((t) => t.unidad.codigo === "NUS");
  }

  it("lista las Unidades con el código y las cifras del Excel", async () => {
    await importar({ catalogoNus: 94, presentesNus: 76 });
    const respuesta = await request(servidor()).get("/api/v1/unidades").expect(200);
    const codigos = (respuesta.body as UnidadRespuesta[]).map((u) => u.codigo);
    expect(codigos).toEqual([...codigos].sort());
    expect(await nus()).toMatchObject({
      codigoCuadrante: "5082",
      catalogo: { excel: 94, corregido: null, vale: 94, editado: false },
      presentes: { excel: 76, corregido: null, vale: 76, editado: false },
    });
  });

  it("un valor corregido manda sobre el Excel y sobrevive a una importación", async () => {
    const corregida = await request(servidor())
      .patch("/api/v1/unidades/NUS")
      .send({ presentes: 70 })
      .expect(200);
    expect(corregida.body).toMatchObject({
      catalogo: { excel: 94, vale: 94, editado: false },
      presentes: { excel: 76, corregido: 70, vale: 70, editado: true },
    });

    await importar({ catalogoNus: 100, presentesNus: 80 });

    expect(await nus()).toMatchObject({
      catalogo: { excel: 100, corregido: null, vale: 100, editado: false },
      presentes: { excel: 80, corregido: 70, vale: 70, editado: true },
    });
    expect(await totalNus()).toMatchObject({ catalogo: 100, presentes: 70 });
  });

  it("volver al valor del Excel deshace la corrección y desde ahí manda el Excel", async () => {
    const vuelta = await request(servidor())
      .delete("/api/v1/unidades/NUS/correcciones/presentes")
      .expect(200);
    expect(vuelta.body).toMatchObject({
      presentes: { excel: 80, corregido: null, vale: 80, editado: false },
    });
    expect(await totalNus()).toMatchObject({ presentes: 80 });

    await importar({ catalogoNus: 100, presentesNus: 82 });
    expect((await nus()).presentes).toMatchObject({ vale: 82, editado: false });
  });

  it("rechaza una cifra negativa o que no es un número entero", async () => {
    await request(servidor()).patch("/api/v1/unidades/NUS").send({ catalogo: -1 }).expect(400);
    await request(servidor()).patch("/api/v1/unidades/NUS").send({ catalogo: 2.5 }).expect(400);
  });

  it("responde 404 con una Unidad que no existe", async () => {
    await request(servidor()).patch("/api/v1/unidades/NOEXISTE").send({ catalogo: 1 }).expect(404);
    await request(servidor()).delete("/api/v1/unidades/NOEXISTE/correcciones/catalogo").expect(404);
  });

  it("responde 400 si la cifra a devolver al Excel no es Catálogo ni Presentes", async () => {
    await request(servidor()).delete("/api/v1/unidades/NUS/correcciones/otra").expect(400);
  });
});
