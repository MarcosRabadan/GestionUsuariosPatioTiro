import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const ARMAS = { codigo: "I.ARMAS", nombre: "I.ARMAS", burocratica: true };
const SEGUNDA_2026 = { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" };
const PRIMERA_2026 = { anio: 2026, numero: 1, nombre: "1ª Actividad 2026" };

function estado(actividad: typeof SEGUNDA_2026) {
  return {
    body: {
      actividad,
      unidades: [ARMAS, NUS],
      totales: [],
      agentes: [],
      total: 0,
      pagina: 1,
      porPagina: 50,
    },
  };
}

function stub() {
  stubApi({
    "/actividades": { body: [SEGUNDA_2026, PRIMERA_2026] },
    "/actividades/2026/2/estado": estado(SEGUNDA_2026),
    "/actividades/2026/1/estado": estado(PRIMERA_2026),
  });
}

const boton = () => screen.findByRole("link", { name: "Exportar Pendientes a Excel" });

describe("Exportar Pendientes a Excel", () => {
  it("descarga el Excel de la Actividad que se está consultando", async () => {
    stub();
    renderRoute("/");

    const enlace = await boton();
    expect(enlace).toHaveAttribute("download");
    expect(new URL(enlace.getAttribute("href") ?? "", "http://x").pathname).toBe(
      "/api/v1/actividades/2026/2/pendientes.xlsx",
    );

    fireEvent.change(screen.getByLabelText("Actividad"), { target: { value: "2026-1" } });
    expect(new URL((await boton()).getAttribute("href") ?? "", "http://x").pathname).toBe(
      "/api/v1/actividades/2026/1/pendientes.xlsx",
    );
  });

  it("respeta el filtro de Unidad", async () => {
    stub();
    renderRoute("/");

    await screen.findByRole("option", { name: "I.ARMAS" });
    fireEvent.change(screen.getByLabelText("Unidad"), { target: { value: "I.ARMAS" } });

    const url = new URL((await boton()).getAttribute("href") ?? "", "http://x");
    expect(url.pathname).toBe("/api/v1/actividades/2026/2/pendientes.xlsx");
    expect(url.searchParams.get("unidad")).toBe("I.ARMAS");
  });
});
