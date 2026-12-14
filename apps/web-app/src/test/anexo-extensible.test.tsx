import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const SEGUNDA_2026 = { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" };

const base = {
  nombre: "EVA",
  empleo: "GC",
  unidad: NUS,
  extensible: null,
  convocatorias: [],
  convocadoAExtensible: [] as string[],
};

const CUMPLE_CONVOCADO = {
  ...base,
  tip: "E70001A",
  apellidos: "PRADO RÍOS",
  tiro: "2026-10-05",
  patio: "2026-10-06",
  faltan: [],
  cumple: true,
  convocadoAExtensible: ["2027-01", "2027-01-15"],
};

const SIN_CONVOCAR = {
  ...base,
  tip: "E70002B",
  apellidos: "VEGA SOL",
  tiro: "2026-10-05",
  patio: null,
  faltan: ["PATIO"],
  cumple: false,
};

describe("Convocados a Extensible", () => {
  it("la lista marca al Convocado a Extensible aunque cumpla", async () => {
    stubApi({
      "/actividades": { body: [SEGUNDA_2026] },
      "/actividades/2026/2/estado": {
        body: {
          actividad: SEGUNDA_2026,
          unidades: [NUS],
          total: 2,
          pagina: 1,
          porPagina: 50,
          totales: [],
          agentes: [CUMPLE_CONVOCADO, SIN_CONVOCAR],
        },
      },
    });
    renderRoute("/");

    const prado = await screen.findByRole("listitem", { name: /PRADO RÍOS/ });
    expect(within(prado).getByText("Cumple")).toBeInTheDocument();
    // El Anexo «CADA VIERNES DE CADA MES» no dice el día: solo el mes.
    expect(within(prado).getByText("Convocado a Extensible en enero")).toBeInTheDocument();
    expect(within(prado).getByText("Convocado a Extensible el 15/01")).toBeInTheDocument();
    const vega = screen.getByRole("listitem", { name: /VEGA SOL/ });
    expect(within(vega).queryByText(/Convocado a Extensible/)).toBeNull();
  });

  it("la ficha dice cuándo está Convocado a Extensible", async () => {
    stubApi({
      "/agentes/E70001A": {
        body: {
          tip: "E70001A",
          apellidos: "PRADO RÍOS",
          nombre: "EVA",
          empleo: "GC",
          unidad: NUS,
          actividades: [],
          sesionesEliminadas: [],
          datosEditados: [],
          convocadoAExtensible: ["2027-01", "2027-01-15", "2027-01-29"],
        },
      },
    });
    renderRoute("/agentes/E70001A");

    await screen.findByRole("heading", { name: "PRADO RÍOS, EVA" });
    expect(screen.getByText("Convocado a Extensible en enero")).toBeInTheDocument();
    expect(screen.getByText("Convocado a Extensible el 15/01")).toBeInTheDocument();
    expect(screen.getByText("Convocado a Extensible el 29/01")).toBeInTheDocument();
  });

  it("la ficha no dice nada si no está Convocado a Extensible", async () => {
    stubApi({
      "/agentes/E70002B": {
        body: {
          tip: "E70002B",
          apellidos: "VEGA SOL",
          nombre: "EVA",
          empleo: "GC",
          unidad: NUS,
          actividades: [],
          sesionesEliminadas: [],
          datosEditados: [],
          convocadoAExtensible: [],
        },
      },
    });
    renderRoute("/agentes/E70002B");

    await screen.findByRole("heading", { name: "VEGA SOL, EVA" });
    expect(screen.queryByText(/Convocado a Extensible/)).toBeNull();
  });

  it("el resumen de la importación dice cuántos Convocados a Extensible y plazas libres trae", async () => {
    stubApi({
      "/actividades": { body: [] },
      "/importaciones/ultima": { body: { importacion: null } },
      "/importaciones": {
        status: 201,
        body: {
          id: "abc",
          nombreFichero: "enero.xls",
          sesiones: 2,
          agentes: 1,
          porPractica: { tiro: 1, patio: 1, extensible: 0 },
          registrosDeUnidad: ["NUS"],
          avisos: [],
          cuadrante: null,
          mesCuadrante: null,
          convocatorias: 0,
          plazasLibres: 0,
          anexoExtensible: "EXTENSIBLE",
          convocadosExtensible: 7,
          plazasLibresExtensible: 2,
          tipsDudosos: [],
          ignoradas: { sesionesEliminadas: 0 },
          cambios: { anadidas: 0, desaparecen: 0, seMantienen: 2, sesionesQueDesaparecen: [] },
        },
      },
    });
    renderRoute("/");
    const fichero = new File(["contenido"], "enero.xls", { type: "application/vnd.ms-excel" });
    fireEvent.change(await screen.findByLabelText("Excel del mes"), {
      target: { files: [fichero] },
    });

    expect(
      await screen.findByText("Anexo de Extensible: 7 Convocados a Extensible y 2 plazas libres."),
    ).toBeInTheDocument();
  });
});
