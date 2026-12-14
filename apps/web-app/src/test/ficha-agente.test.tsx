import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const CINO = { codigo: "CINOLOGICO", nombre: "CINOLÓGICO", burocratica: false };
const SEGUNDA_2026 = { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" };
const PRIMERA_2026 = { anio: 2026, numero: 1, nombre: "1ª Actividad 2026" };

const FICHA = {
  tip: "Z58871S",
  apellidos: "GARCÍA PEÑA",
  nombre: "ANA",
  empleo: "CABO 1º",
  unidad: CINO,
  sesionesEliminadas: [],
  datosEditados: [],
  convocadoAExtensible: [],
  actividades: [
    {
      actividad: SEGUNDA_2026,
      sesiones: [
        { id: 1, fecha: "2026-10-05", practica: "TIRO", unidad: NUS, origen: "EXCEL" },
        { id: 2, fecha: "2026-11-20", practica: "PATIO", unidad: CINO, origen: "EXCEL" },
      ],
    },
    {
      actividad: PRIMERA_2026,
      sesiones: [{ id: 3, fecha: "2026-03-10", practica: "TIRO", unidad: NUS, origen: "EXCEL" }],
    },
  ],
};

describe("ficha de Agente", () => {
  it("muestra sus datos, su Unidad actual y sus Sesiones agrupadas por Actividad", async () => {
    stubApi({ "/agentes/Z58871S": { body: FICHA } });
    renderRoute("/agentes/Z58871S");

    expect(await screen.findByRole("heading", { name: "GARCÍA PEÑA, ANA" })).toBeInTheDocument();
    expect(screen.getByText("Z58871S")).toBeInTheDocument();
    expect(screen.getByText("CABO 1º")).toBeInTheDocument();
    expect(screen.getByText("Unidad actual").nextSibling).toHaveTextContent("CINOLÓGICO");

    const segunda = screen.getByRole("region", { name: "2ª Actividad 2026" });
    const filas = within(segunda).getAllByRole("row").slice(1);
    expect(filas.map((f) => f.textContent)).toEqual([
      "05/10/2026TiroNUSModificarEliminar",
      "20/11/2026PatioCINOLÓGICOModificarEliminar",
    ]);

    const primera = screen.getByRole("region", { name: "1ª Actividad 2026" });
    expect(within(primera).getAllByRole("row").slice(1)[0]).toHaveTextContent("10/03/2026TiroNUS");
  });

  it("avisa si el Agente no existe", async () => {
    stubApi({});
    renderRoute("/agentes/X00000X");
    expect(await screen.findByText(/Agente no encontrado/)).toBeInTheDocument();
  });

  it("se llega desde la lista de la Actividad", async () => {
    stubApi({
      "/actividades": { body: [SEGUNDA_2026] },
      "/actividades/2026/2/estado": {
        body: {
          actividad: SEGUNDA_2026,
          unidades: [CINO],
          total: 1,
          pagina: 1,
          porPagina: 50,
          totales: [],
          agentes: [
            {
              tip: "Z58871S",
              apellidos: "GARCÍA PEÑA",
              nombre: "ANA",
              empleo: "CABO 1º",
              unidad: CINO,
              tiro: "2026-10-05",
              patio: "2026-11-20",
              faltan: [],
              cumple: true,
              extensible: null,
              convocatorias: [],
              convocadoAExtensible: [],
            },
          ],
        },
      },
      "/agentes/Z58871S": { body: FICHA },
    });
    renderRoute("/");

    fireEvent.click(await screen.findByRole("link", { name: "GARCÍA PEÑA, ANA" }));
    expect(await screen.findByRole("heading", { name: "GARCÍA PEÑA, ANA" })).toBeInTheDocument();
  });
});
