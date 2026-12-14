import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const AUTO = { codigo: "AUTOMOVILISMO", nombre: "AUTOMOVILISMO", burocratica: false };
const SEGUNDA_2026 = { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" };

const base = {
  nombre: "ANA",
  empleo: "GC",
  unidad: NUS,
  extensible: null,
  convocatorias: [] as { fecha: string; practica: string }[],
  convocadoAExtensible: [] as string[],
};

const CONVOCADO = {
  ...base,
  tip: "Z11111A",
  apellidos: "GARCÍA",
  tiro: "2026-10-05",
  patio: null,
  extensible: "2026-10-09",
  faltan: ["PATIO"],
  cumple: false,
  convocatorias: [{ fecha: "2027-01-11", practica: "PATIO" }],
};

const SIN_CONVOCAR = {
  ...base,
  tip: "C33333C",
  apellidos: "SANZ",
  tiro: null,
  patio: null,
  faltan: ["TIRO", "PATIO"],
  cumple: false,
};

const CUMPLE = {
  ...base,
  tip: "N2",
  apellidos: "MARTÍN",
  tiro: "2026-10-05",
  patio: "2026-10-06",
  faltan: [],
  cumple: true,
};

function stub() {
  stubApi({
    "/actividades": { body: [SEGUNDA_2026] },
    "/actividades/2026/2/estado": {
      body: {
        actividad: SEGUNDA_2026,
        unidades: [NUS],
        total: 3,
        pagina: 1,
        porPagina: 50,
        totales: [
          { unidad: AUTO, cumplen: 0, presentes: 7, catalogo: 7 },
          { unidad: NUS, cumplen: 1, presentes: 76, catalogo: 94 },
        ],
        agentes: [CONVOCADO, CUMPLE, SIN_CONVOCAR],
      },
    },
  });
}

describe("Cuadrante en la pantalla principal", () => {
  it("marca junto al Pendiente la Convocatoria a la Práctica que le falta", async () => {
    stub();
    renderRoute("/");

    const garcia = await screen.findByRole("listitem", { name: /GARCÍA/ });
    expect(within(garcia).getByText("Falta patio")).toBeInTheDocument();
    expect(within(garcia).getByText("convocado el 11/01 a patio")).toBeInTheDocument();

    const sanz = screen.getByRole("listitem", { name: /SANZ/ });
    expect(within(sanz).queryByText(/convocado/)).toBeNull();
  });

  it("enseña la marca del Extensible cuando lo ha hecho", async () => {
    stub();
    renderRoute("/");

    const garcia = await screen.findByRole("listitem", { name: /GARCÍA/ });
    expect(within(garcia).getByLabelText("Extensible hecho el 09/10/2026")).toBeInTheDocument();
    const martin = screen.getByRole("listitem", { name: /MARTÍN/ });
    expect(within(martin).queryByLabelText(/Extensible/)).toBeNull();
  });

  it("da por Unidad los Agentes que cumplen frente a sus Presentes y su Catálogo", async () => {
    stub();
    renderRoute("/");

    const tabla = await screen.findByRole("table", { name: "Totales por Unidad" });
    const filas = within(tabla)
      .getAllByRole("row")
      .map((fila) => [...fila.querySelectorAll("th, td")].map((c) => c.textContent));
    expect(filas).toEqual([
      ["Unidad", "Cumplen", "Presentes", "Catálogo"],
      ["AUTOMOVILISMO", "0", "7", "7"],
      ["NUS", "1", "76", "94"],
    ]);
  });
});
