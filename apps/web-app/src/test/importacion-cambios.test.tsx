import { client } from "@patio-tiro/api-types";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, type Mock } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const importacionPendiente = {
  id: "abc",
  nombreFichero: "enero.xls",
  sesiones: 8,
  agentes: 4,
  porPractica: { tiro: 4, patio: 3, extensible: 1 },
  registrosDeUnidad: ["NUS"],
  avisos: [],
  cuadrante: "ENERO 27  2027",
  mesCuadrante: { mes: 1, anio: 2027 },
  convocatorias: 12,
  plazasLibres: 3,
  tipsDudosos: [],
  ignoradas: { agentesBorrados: 0, sesionesEliminadas: 0 },
  cambios: {
    anadidas: 5,
    desaparecen: 2,
    seMantienen: 3,
    sesionesQueDesaparecen: [
      {
        tip: "N1",
        apellidos: "GARCÍA PEÑA",
        nombre: "ANA",
        fecha: "2026-10-02",
        practica: "PATIO",
      },
      { tip: "N2", apellidos: "LÓPEZ", nombre: "LUIS", fecha: "2026-11-30", practica: "TIRO" },
    ],
  },
};

async function subirExcel() {
  const fichero = new File(["contenido"], "enero.xls", { type: "application/vnd.ms-excel" });
  fireEvent.change(await screen.findByLabelText("Excel del mes"), {
    target: { files: [fichero] },
  });
}

async function peticiones(): Promise<{ method: string; path: string }[]> {
  const fetch = client.getConfig().fetch as unknown as Mock<(input: Request) => Promise<Response>>;
  return fetch.mock.calls.map(([request]) => ({
    method: request.method,
    path: new URL(request.url).pathname.replace(/^\/api\/v1/, ""),
  }));
}

describe("resumen de cambios de la importación", () => {
  it("enseña las Sesiones que se añaden, desaparecen y se mantienen, y el Cuadrante", async () => {
    stubApi({
      "/actividades": { body: [] },
      "/importaciones/ultima": { body: { importacion: null } },
      "/importaciones": { status: 201, body: importacionPendiente },
    });
    renderRoute("/");
    await subirExcel();

    const cambios = await screen.findByRole("region", { name: "Cambios respecto a lo guardado" });
    expect(cambios).toHaveTextContent("5 se añaden");
    expect(cambios).toHaveTextContent("2 desaparecen");
    expect(cambios).toHaveTextContent("3 se mantienen");
    const desaparecen = within(cambios).getAllByRole("listitem");
    expect(desaparecen).toHaveLength(2);
    expect(desaparecen[0]).toHaveTextContent("GARCÍA PEÑA, ANA");
    expect(desaparecen[0]).toHaveTextContent("02/10/2026");
    expect(desaparecen[0]).toHaveTextContent("Patio");

    expect(
      screen.getByText(/Cuadrante de enero de 2027: 12 Agentes convocados y 3 plazas libres/),
    ).toBeInTheDocument();
  });

  it("sin cambios que perder, no enseña la lista de las que desaparecen", async () => {
    stubApi({
      "/actividades": { body: [] },
      "/importaciones/ultima": { body: { importacion: null } },
      "/importaciones": {
        status: 201,
        body: {
          ...importacionPendiente,
          cuadrante: null,
          mesCuadrante: null,
          convocatorias: 0,
          plazasLibres: 0,
          ignoradas: { agentesBorrados: 0, sesionesEliminadas: 0 },
          cambios: { anadidas: 8, desaparecen: 0, seMantienen: 0, sesionesQueDesaparecen: [] },
        },
      },
    });
    renderRoute("/");
    await subirExcel();

    const cambios = await screen.findByRole("region", { name: "Cambios respecto a lo guardado" });
    expect(cambios).toHaveTextContent("8 se añaden");
    expect(within(cambios).queryAllByRole("listitem")).toHaveLength(0);
    expect(screen.getByText(/El Excel no trae Cuadrante/)).toBeInTheDocument();
  });

  it("dice cuántas filas se ignoran por ser Sesiones eliminadas", async () => {
    stubApi({
      "/actividades": { body: [] },
      "/importaciones/ultima": { body: { importacion: null } },
      "/importaciones": {
        status: 201,
        body: { ...importacionPendiente, ignoradas: { agentesBorrados: 0, sesionesEliminadas: 2 } },
      },
    });
    renderRoute("/");
    await subirExcel();

    const cambios = await screen.findByRole("region", { name: "Cambios respecto a lo guardado" });
    expect(cambios).toHaveTextContent("2 filas del Excel se ignoran por ser Sesiones eliminadas");
  });

  it("dice cuántas filas se ignoran por ser de Agentes borrados", async () => {
    stubApi({
      "/actividades": { body: [] },
      "/importaciones/ultima": { body: { importacion: null } },
      "/importaciones": {
        status: 201,
        body: { ...importacionPendiente, ignoradas: { agentesBorrados: 3, sesionesEliminadas: 0 } },
      },
    });
    renderRoute("/");
    await subirExcel();

    const cambios = await screen.findByRole("region", { name: "Cambios respecto a lo guardado" });
    expect(cambios).toHaveTextContent("3 filas del Excel se ignoran por ser de Agentes borrados");
    expect(cambios).not.toHaveTextContent(/Sesiones eliminadas/);
  });

  it("sin filas ignoradas no dice nada de ellas", async () => {
    stubApi({
      "/actividades": { body: [] },
      "/importaciones/ultima": { body: { importacion: null } },
      "/importaciones": { status: 201, body: importacionPendiente },
    });
    renderRoute("/");
    await subirExcel();

    const cambios = await screen.findByRole("region", { name: "Cambios respecto a lo guardado" });
    expect(cambios).not.toHaveTextContent(/se ignoran/);
  });

  it("cancelar descarta la importación pendiente", async () => {
    stubApi({
      "/actividades": { body: [] },
      "/importaciones/ultima": { body: { importacion: null } },
      "/importaciones": { status: 201, body: importacionPendiente },
      "/importaciones/abc": { status: 204, body: null },
    });
    renderRoute("/");
    await subirExcel();

    fireEvent.click(await screen.findByRole("button", { name: "Cancelar" }));

    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Confirmar importación" })).toBeNull(),
    );
    expect(await peticiones()).toContainEqual({ method: "DELETE", path: "/importaciones/abc" });
    expect((await peticiones()).some((p) => p.path.endsWith("/confirmar"))).toBe(false);
  });
});

describe("última importación", () => {
  it("enseña la fecha y el nombre del último fichero importado", async () => {
    stubApi({
      "/actividades": { body: [] },
      "/importaciones/ultima": {
        body: {
          importacion: {
            fecha: "2026-12-13T09:05:00.000Z",
            nombreFichero: "jornadas diciembre.xls",
            sesiones: 40,
          },
        },
      },
    });
    renderRoute("/");

    expect(
      await screen.findByText("Última importación: 13/12/2026 10:05 · jornadas diciembre.xls"),
    ).toBeInTheDocument();
  });

  it("dice que todavía no se ha importado nada", async () => {
    stubApi({
      "/actividades": { body: [] },
      "/importaciones/ultima": { body: { importacion: null } },
    });
    renderRoute("/");

    expect(await screen.findByText("Todavía no se ha importado ningún Excel.")).toBeInTheDocument();
  });
});
