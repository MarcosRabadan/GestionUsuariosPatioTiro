import { client } from "@patio-tiro/api-types";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, type Mock } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const SEGUNDA_2026 = { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" };
const ESTADO = {
  actividad: SEGUNDA_2026,
  unidades: [],
  totales: [],
  agentes: [],
  total: 0,
  pagina: 1,
  porPagina: 20,
};

function cambios(): string[] {
  const fetch = client.getConfig().fetch as Mock;
  return fetch.mock.calls
    .map(([input]) => input as Request)
    .filter((req) => req.method !== "GET")
    .map((req) => `${req.method} ${new URL(req.url).pathname}`);
}

describe("Eliminar la Actividad", () => {
  it("pide confirmación, la elimina y dice qué se ha borrado", async () => {
    stubApi({
      "/actividades": { body: [SEGUNDA_2026] },
      "/actividades/2026/2/estado": { body: ESTADO },
      "/actividades/2026/2": { body: { sesiones: 12, convocatorias: 3, agentes: 2 } },
    });
    renderRoute("/");

    fireEvent.click(await screen.findByRole("button", { name: "Eliminar Actividad" }));
    const dialogo = screen.getByRole("dialog", { name: "¿Eliminar la 2ª Actividad 2026?" });
    expect(
      within(dialogo).getByText(/también los Agentes manuales que solo estaban en ella/),
    ).toBeInTheDocument();
    expect(cambios()).toEqual([]);
    fireEvent.click(within(dialogo).getByRole("button", { name: "Eliminar" }));

    await waitFor(() => expect(cambios()).toEqual(["DELETE /api/v1/actividades/2026/2"]));
    expect(
      await screen.findByText(
        "2ª Actividad 2026 eliminada: 12 Sesiones, 3 Convocatorias y 2 Agentes sin Sesiones.",
      ),
    ).toBeInTheDocument();
  });

  it("cancelar no borra nada", async () => {
    stubApi({
      "/actividades": { body: [SEGUNDA_2026] },
      "/actividades/2026/2/estado": { body: ESTADO },
    });
    renderRoute("/");

    fireEvent.click(await screen.findByRole("button", { name: "Eliminar Actividad" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(cambios()).toEqual([]);
  });
});
