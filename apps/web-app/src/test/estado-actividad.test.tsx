import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const SEGUNDA_2026 = { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" };
const PRIMERA_2026 = { anio: 2026, numero: 1, nombre: "1ª Actividad 2026" };

function agente(tip: string, apellidos: string, tiro: string | null, patio: string | null) {
  const faltan = [...(tiro ? [] : ["TIRO"]), ...(patio ? [] : ["PATIO"])];
  return {
    tip,
    apellidos,
    nombre: "ANA",
    empleo: "GC",
    unidad: NUS,
    tiro,
    patio,
    faltan,
    cumple: faltan.length === 0,
    extensible: null,
    convocatorias: [],
    convocadoAExtensible: [],
  };
}

describe("estado de la Actividad", () => {
  it("muestra por defecto la Actividad más reciente, con la fecha de tiro y de patio", async () => {
    stubApi({
      "/actividades": { body: [SEGUNDA_2026, PRIMERA_2026] },
      "/actividades/2026/2/estado": {
        body: {
          actividad: SEGUNDA_2026,
          unidades: [NUS],
          total: 2,
          pagina: 1,
          porPagina: 50,
          totales: [],
          agentes: [
            agente("Z58871S", "GARCÍA PEÑA", "2026-11-30", "2026-12-02"),
            agente("D88090A", "LÓPEZ RUIZ", "2026-10-05", null),
          ],
        },
      },
    });
    renderRoute("/");

    const selector = await screen.findByRole("combobox", { name: "Actividad" });
    expect(selector).toHaveValue("2026-2");

    const garcia = await screen.findByRole("listitem", { name: /GARCÍA PEÑA/ });
    expect(within(garcia).getByText("Z58871S", { exact: false })).toBeInTheDocument();
    expect(within(garcia).getByLabelText("Tiro hecho el 30/11/2026")).toBeInTheDocument();
    expect(within(garcia).getByLabelText("Patio hecho el 02/12/2026")).toBeInTheDocument();

    const lopez = screen.getByRole("listitem", { name: /LÓPEZ RUIZ/ });
    expect(within(lopez).getByLabelText("Tiro hecho el 05/10/2026")).toBeInTheDocument();
    expect(within(lopez).getByLabelText("Patio sin hacer")).toBeInTheDocument();
  });

  it("cambia de Actividad con el selector", async () => {
    stubApi({
      "/actividades": { body: [SEGUNDA_2026, PRIMERA_2026] },
      "/actividades/2026/2/estado": {
        body: {
          actividad: SEGUNDA_2026,
          unidades: [NUS],
          total: 1,
          pagina: 1,
          porPagina: 50,
          totales: [],
          agentes: [agente("T2", "SEGUNDA", "2026-11-30", null)],
        },
      },
      "/actividades/2026/1/estado": {
        body: {
          actividad: PRIMERA_2026,
          unidades: [NUS],
          total: 1,
          pagina: 1,
          porPagina: 50,
          totales: [],
          agentes: [agente("T1", "PRIMERA", "2026-03-10", null)],
        },
      },
    });
    renderRoute("/");

    expect(await screen.findByRole("listitem", { name: /SEGUNDA/ })).toBeInTheDocument();
    fireEvent.change(screen.getByRole("combobox", { name: "Actividad" }), {
      target: { value: "2026-1" },
    });
    expect(await screen.findByRole("listitem", { name: /PRIMERA/ })).toBeInTheDocument();
    expect(screen.queryByRole("listitem", { name: /SEGUNDA/ })).toBeNull();
  });

  it("sin datos, invita a importar el Excel", async () => {
    stubApi({ "/actividades": { body: [] } });
    renderRoute("/");
    expect(await screen.findByText(/Todavía no hay Sesiones/)).toBeInTheDocument();
  });
});

describe("importación", () => {
  it("sube el Excel, enseña lo que ha leído y lo confirma", async () => {
    stubApi({
      "/actividades": { body: [] },
      "/importaciones": {
        status: 201,
        body: {
          id: "abc",
          nombreFichero: "jornadas.xls",
          sesiones: 12,
          agentes: 7,
          porPractica: { tiro: 6, patio: 5, extensible: 1 },
          registrosDeUnidad: ["NUS", "SSM"],
          avisos: [],
          tipsDudosos: [],
          ignoradas: { agentesBorrados: 0, sesionesEliminadas: 0 },
          cambios: { anadidas: 0, desaparecen: 0, seMantienen: 0, sesionesQueDesaparecen: [] },
        },
      },
      "/importaciones/abc/confirmar": {
        status: 201,
        body: {
          id: 1,
          fecha: "2026-12-13T10:00:00.000Z",
          nombreFichero: "jornadas.xls",
          sesiones: 12,
        },
      },
    });
    renderRoute("/");

    const fichero = new File(["contenido"], "jornadas.xls", { type: "application/vnd.ms-excel" });
    fireEvent.change(await screen.findByLabelText("Excel del mes"), {
      target: { files: [fichero] },
    });

    expect(await screen.findByText(/12 Sesiones de 7 Agentes/)).toBeInTheDocument();
    expect(screen.getByText(/6 de tiro, 5 de patio y 1 de Extensible/)).toBeInTheDocument();
    expect(screen.getByText(/Todas las filas se han entendido/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar importación" }));
    expect(await screen.findByText(/Importación guardada/)).toBeInTheDocument();
  });
});
