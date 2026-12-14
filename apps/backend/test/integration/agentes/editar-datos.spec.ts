import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import type { App } from "supertest/types";
import { CABECERA_REGISTRO, construirLibro, serieExcel, type FilaDeLibro } from "../support/libro";
import { createTestApp } from "../support/test-app";

// Libros inventados: ningún dato es real.
interface Datos {
  apellidos: string;
  nombre: string;
  empleo: string;
}

function libro({ apellidos, nombre, empleo }: Datos) {
  const fila = (fecha: string, practica: string): FilaDeLibro => [
    serieExcel(fecha),
    "NUS",
    empleo,
    apellidos,
    nombre,
    "Z58871S",
    practica,
  ];
  return construirLibro({
    NUS: [CABECERA_REGISTRO, fila("2026-10-05", "TIRO"), fila("2026-10-06", "PATIO")],
  });
}

const DEL_EXCEL: Datos = { apellidos: "GARCIA PENA", nombre: "ANA", empleo: "CABO 1º" };

describe("Editar datos del Agente", () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  const servidor = () => app.getHttpServer();

  async function importar(datos: Datos) {
    const subida = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro(datos), "jornadas.xls")
      .expect(201);
    await request(servidor()).post(`/api/v1/importaciones/${subida.body.id}/confirmar`).expect(201);
  }

  async function ficha() {
    return (await request(servidor()).get("/api/v1/agentes/Z58871S").expect(200)).body;
  }

  async function enLaLista() {
    const estado = await request(servidor()).get("/api/v1/actividades/2026/2/estado").expect(200);
    const { apellidos, nombre, empleo } = estado.body.agentes[0];
    return { apellidos, nombre, empleo };
  }

  beforeEach(async () => {
    await importar(DEL_EXCEL);
    // Deja los tres campos sin corregir antes de cada caso.
    for (const campo of ["apellidos", "nombre", "empleo"]) {
      await request(servidor()).delete(`/api/v1/agentes/Z58871S/correcciones/${campo}`).expect(200);
    }
  });

  it("sin corregir, la ficha no tiene datos editados", async () => {
    const agente = await ficha();
    expect(agente).toMatchObject({ ...DEL_EXCEL, datosEditados: [] });
  });

  it("corrige apellidos, nombre y Empleo: recortados y en mayúsculas, y marcados como editados", async () => {
    const respuesta = await request(servidor())
      .patch("/api/v1/agentes/z-58871-s")
      .send({ apellidos: "  garcía peña ", nombre: " ana maría", empleo: "CABO" })
      .expect(200);

    expect(respuesta.body).toMatchObject({
      tip: "Z58871S",
      apellidos: "GARCÍA PEÑA",
      nombre: "ANA MARÍA",
      empleo: "CABO",
      datosEditados: [
        { campo: "apellidos", excel: "GARCIA PENA" },
        { campo: "nombre", excel: "ANA" },
        { campo: "empleo", excel: "CABO 1º" },
      ],
    });
    expect(await ficha()).toMatchObject({ apellidos: "GARCÍA PEÑA", nombre: "ANA MARÍA" });
    expect(await enLaLista()).toEqual({
      apellidos: "GARCÍA PEÑA",
      nombre: "ANA MARÍA",
      empleo: "CABO",
    });
  });

  it("lo que no se manda no cambia", async () => {
    const respuesta = await request(servidor())
      .patch("/api/v1/agentes/Z58871S")
      .send({ nombre: "ANA MARÍA" })
      .expect(200);

    expect(respuesta.body).toMatchObject({
      ...DEL_EXCEL,
      nombre: "ANA MARÍA",
      datosEditados: [{ campo: "nombre", excel: "ANA" }],
    });
  });

  it("guardar el mismo valor del Excel no marca nada como editado", async () => {
    const respuesta = await request(servidor())
      .patch("/api/v1/agentes/Z58871S")
      .send({ ...DEL_EXCEL })
      .expect(200);
    expect(respuesta.body.datosEditados).toEqual([]);
  });

  it("una importación posterior no cambia los campos corregidos y sí los demás", async () => {
    await request(servidor())
      .patch("/api/v1/agentes/Z58871S")
      .send({ apellidos: "GARCÍA PEÑA" })
      .expect(200);

    await importar({ apellidos: "GARCIA PENAS", nombre: "ANA ISABEL", empleo: "GUARDIA" });

    expect(await ficha()).toMatchObject({
      apellidos: "GARCÍA PEÑA",
      nombre: "ANA ISABEL",
      empleo: "GUARDIA",
      datosEditados: [{ campo: "apellidos", excel: "GARCIA PENAS" }],
    });
    expect(await enLaLista()).toEqual({
      apellidos: "GARCÍA PEÑA",
      nombre: "ANA ISABEL",
      empleo: "GUARDIA",
    });
  });

  it("«Volver al valor del Excel» deshace la corrección y desde ahí vuelve a mandar el Excel", async () => {
    await request(servidor())
      .patch("/api/v1/agentes/Z58871S")
      .send({ apellidos: "GARCÍA PEÑA", nombre: "ANA MARÍA" })
      .expect(200);
    await importar({ ...DEL_EXCEL, apellidos: "GARCIA PENAS" });

    const vuelta = await request(servidor())
      .delete("/api/v1/agentes/Z58871S/correcciones/apellidos")
      .expect(200);
    expect(vuelta.body).toMatchObject({
      apellidos: "GARCIA PENAS",
      nombre: "ANA MARÍA",
      datosEditados: [{ campo: "nombre", excel: "ANA" }],
    });

    await importar({ ...DEL_EXCEL, apellidos: "GARCIA PEÑA" });
    expect(await ficha()).toMatchObject({ apellidos: "GARCIA PEÑA", nombre: "ANA MARÍA" });
  });

  it("guardar en mayúsculas lo que el Excel trae en minúsculas no marca nada como editado", async () => {
    await importar({ ...DEL_EXCEL, apellidos: "Garcia Pena" });
    const respuesta = await request(servidor())
      .patch("/api/v1/agentes/Z58871S")
      .send({ apellidos: "GARCIA PENA" })
      .expect(200);
    expect(respuesta.body).toMatchObject({ apellidos: "Garcia Pena", datosEditados: [] });
  });

  it("corregir el nombre no hace preguntar un TIP dudoso en la siguiente importación", async () => {
    await request(servidor())
      .patch("/api/v1/agentes/Z58871S")
      .send({ apellidos: "GARCÍA PEÑA" })
      .expect(200);

    const subida = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", libro(DEL_EXCEL), "jornadas.xls")
      .expect(201);
    expect(subida.body.tipsDudosos).toEqual([]);
    await request(servidor()).post(`/api/v1/importaciones/${subida.body.id}/confirmar`).expect(201);
  });

  it("volver a importar el Excel completo no pierde el valor del Excel de un campo corregido", async () => {
    await request(servidor())
      .patch("/api/v1/agentes/Z58871S")
      .send({ apellidos: "GARCÍA PEÑA" })
      .expect(200);

    const completo = await request(servidor())
      .get("/api/v1/excel-completo.xlsx")
      .buffer(true)
      .parse((res, callback) => {
        const trozos: Buffer[] = [];
        res.on("data", (trozo: Buffer) => trozos.push(trozo));
        res.on("end", () => callback(null, Buffer.concat(trozos)));
      })
      .expect(200);
    const subida = await request(servidor())
      .post("/api/v1/importaciones")
      .attach("fichero", completo.body as Buffer, "completo.xlsx")
      .expect(201);
    await request(servidor()).post(`/api/v1/importaciones/${subida.body.id}/confirmar`).expect(201);

    expect(await ficha()).toMatchObject({
      apellidos: "GARCÍA PEÑA",
      datosEditados: [{ campo: "apellidos", excel: "GARCIA PENA" }],
    });
  });

  it("borrar y recuperar al Agente conserva sus correcciones", async () => {
    await request(servidor())
      .patch("/api/v1/agentes/Z58871S")
      .send({ apellidos: "GARCÍA PEÑA" })
      .expect(200);

    await request(servidor()).delete("/api/v1/agentes/Z58871S").expect(204);
    await request(servidor()).post("/api/v1/agentes-borrados/Z58871S/recuperar").expect(204);

    expect(await ficha()).toMatchObject({
      apellidos: "GARCÍA PEÑA",
      datosEditados: [{ campo: "apellidos", excel: "GARCIA PENA" }],
    });
  });

  it("rechaza apellidos o nombre vacíos", async () => {
    await request(servidor())
      .patch("/api/v1/agentes/Z58871S")
      .send({ apellidos: "   " })
      .expect(400);
    await request(servidor()).patch("/api/v1/agentes/Z58871S").send({ nombre: "" }).expect(400);
    expect(await ficha()).toMatchObject({ ...DEL_EXCEL, datosEditados: [] });
  });

  it("no deja editar el TIP", async () => {
    await request(servidor()).patch("/api/v1/agentes/Z58871S").send({ tip: "Z11111Z" }).expect(200);
    expect((await ficha()).tip).toBe("Z58871S");
  });

  it("responde 404 si el Agente no existe y 400 si el campo no se puede corregir", async () => {
    await request(servidor()).patch("/api/v1/agentes/X00000X").send({ nombre: "ANA" }).expect(404);
    await request(servidor()).delete("/api/v1/agentes/X00000X/correcciones/nombre").expect(404);
    await request(servidor()).delete("/api/v1/agentes/Z58871S/correcciones/tip").expect(400);
  });
});
