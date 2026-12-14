import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const SEGUNDA_2026 = { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" };
const PRIMERA_2026 = { anio: 2026, numero: 1, nombre: "1ª Actividad 2026" };
const SEGUNDA_2025 = { anio: 2025, numero: 2, nombre: "2ª Actividad 2025" };

const ESTADO_VACIO = {
  actividad: SEGUNDA_2026,
  unidades: [],
  total: 0,
  pagina: 1,
  porPagina: 50,
  totales: [],
  agentes: [],
};

type Situacion = "CUMPLE" | "PENDIENTE" | "SIN_SESIONES" | "DE_BAJA";

function agente(
  tip: string,
  apellidos: string,
  primera: [Situacion, string[]?],
  segunda: [Situacion, string[]?],
) {
  return {
    tip,
    apellidos,
    nombre: "ANA",
    empleo: "GC",
    unidad: NUS,
    primera: { situacion: primera[0], faltan: primera[1] ?? [] },
    segunda: { situacion: segunda[0], faltan: segunda[1] ?? [] },
  };
}

const TOTAL_2026 = {
  anio: 2026,
  nombre: "Total 2026",
  primera: PRIMERA_2026,
  segunda: SEGUNDA_2026,
  unidades: [NUS],
  total: 3,
  pagina: 1,
  porPagina: 50,
  totales: [
    {
      unidad: NUS,
      cumplenPrimera: 3,
      cumplenSegunda: 1,
      cumplenAmbas: 1,
      presentes: 8,
      catalogo: 12,
    },
  ],
  agentes: [
    agente("P1", "PENDIENTE SEGUNDA", ["CUMPLE"], ["PENDIENTE", ["PATIO"]]),
    agente("S1", "SIN SEGUNDA", ["CUMPLE"], ["SIN_SESIONES"]),
    agente("B1", "BAJA SEGUNDA", ["CUMPLE"], ["DE_BAJA"]),
  ],
};

function stubConTotal(extra: Record<string, { body: unknown }> = {}) {
  stubApi({
    "/actividades": { body: [SEGUNDA_2026, PRIMERA_2026, SEGUNDA_2025] },
    "/actividades/2026/2/estado": { body: ESTADO_VACIO },
    "/actividades/2026/total": { body: TOTAL_2026 },
    ...extra,
  });
}

async function elegirTotal2026() {
  const selector = await screen.findByRole("combobox", { name: "Actividad" });
  fireEvent.change(selector, { target: { value: "total-2026" } });
}

describe("Año de Actividades: «Total AAAA»", () => {
  it("el selector ofrece un «Total AAAA» por cada año con datos, tras sus Actividades", async () => {
    stubConTotal();
    renderRoute("/");
    const selector = await screen.findByRole("combobox", { name: "Actividad" });
    const opciones = within(selector)
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(opciones).toEqual([
      "2ª Actividad 2026",
      "1ª Actividad 2026",
      "Total 2026",
      "2ª Actividad 2025",
      "Total 2025",
    ]);
    // Por defecto sigue la Actividad más reciente.
    expect(selector).toHaveValue("2026-2");
  });

  it("arriba, por Unidad, los que cumplen la 1ª, la 2ª y las dos frente a Presentes", async () => {
    stubConTotal();
    renderRoute("/");
    await elegirTotal2026();

    const tabla = await screen.findByRole("table", { name: "Total 2026 por Unidad" });
    const fila = within(tabla).getByRole("row", { name: /NUS/ });
    expect(
      within(fila)
        .getAllByRole("cell")
        .map((c) => c.textContent),
    ).toEqual(["3", "1", "1", "8", "12"]);
    expect(within(tabla).getByRole("columnheader", { name: "Las dos" })).toBeInTheDocument();
  });

  it("debajo, cada Agente con una columna por Actividad y su color", async () => {
    stubConTotal();
    renderRoute("/");
    await elegirTotal2026();

    const pendiente = await screen.findByRole("row", { name: /PENDIENTE SEGUNDA/ });
    const [, primera, segunda] = within(pendiente).getAllByRole("cell");
    expect(primera).toHaveTextContent("Cumple");
    expect(within(primera).getByText("Cumple")).toHaveClass("bg-success");
    expect(segunda).toHaveTextContent("Pendiente: falta patio");
    expect(within(segunda).getByText("Pendiente: falta patio")).toHaveClass("bg-danger");

    const sinSegunda = screen.getByRole("row", { name: /SIN SEGUNDA/ });
    expect(within(sinSegunda).getByText("sin Sesiones")).toHaveClass("text-muted");

    const baja = screen.getByRole("row", { name: /BAJA SEGUNDA/ });
    expect(within(baja).getByText("De baja")).toHaveClass("bg-muted");

    const lista = screen.getByRole("table", { name: "Agentes" });
    expect(within(lista).getByRole("columnheader", { name: "1ª Actividad" })).toBeInTheDocument();
    expect(within(lista).getByRole("columnheader", { name: "2ª Actividad" })).toBeInTheDocument();
    expect(screen.getByText("1–3 de 3")).toBeInTheDocument();
  });

  it("«Solo Pendientes» y el buscador se aplican al Total", async () => {
    stubConTotal({
      "/actividades/2026/total?soloPendientes=true": {
        body: { ...TOTAL_2026, total: 1, agentes: [TOTAL_2026.agentes[0]] },
      },
    });
    renderRoute("/");
    await elegirTotal2026();
    expect(await screen.findByRole("row", { name: /SIN SEGUNDA/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: "Solo Pendientes" }));
    await waitFor(() => expect(screen.queryByRole("row", { name: /SIN SEGUNDA/ })).toBeNull());
    expect(screen.getByRole("row", { name: /PENDIENTE SEGUNDA/ })).toBeInTheDocument();
  });

  it("al volver a una Actividad, enseña su lista", async () => {
    stubConTotal();
    renderRoute("/");
    await elegirTotal2026();
    await screen.findByRole("table", { name: "Total 2026 por Unidad" });

    fireEvent.change(screen.getByRole("combobox", { name: "Actividad" }), {
      target: { value: "2026-2" },
    });
    await waitFor(() =>
      expect(screen.queryByRole("table", { name: "Total 2026 por Unidad" })).toBeNull(),
    );
    expect(screen.getByRole("combobox", { name: "Actividad" })).toHaveValue("2026-2");
  });
});
