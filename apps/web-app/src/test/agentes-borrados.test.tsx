import { client } from "@patio-tiro/api-types";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, type Mock } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const SEGUNDA_2026 = { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" };
const AGENTE = "/agentes/Z58871S";

const FICHA = {
  tip: "Z58871S",
  apellidos: "GARCÍA PEÑA",
  nombre: "ANA",
  empleo: "CABO 1º",
  unidad: NUS,
  actividades: [
    {
      actividad: SEGUNDA_2026,
      sesiones: [
        { id: 1, fecha: "2026-10-05", practica: "TIRO", unidad: NUS, origen: "EXCEL" },
        { id: 2, fecha: "2026-11-20", practica: "PATIO", unidad: NUS, origen: "MANUAL" },
      ],
    },
  ],
  sesionesEliminadas: [],
  datosEditados: [],
  convocadoAExtensible: [],
};

const BORRADO = {
  tip: "X99999X",
  apellidos: "LÓPEZ",
  nombre: "LUIS",
  empleo: "GC",
  sesiones: 3,
  borrado: "2026-12-01T10:00:00.000Z",
};

/** Peticiones que cambian algo: `DELETE /api/v1/agentes/Z58871S`. */
function cambios(): string[] {
  const fetch = client.getConfig().fetch as Mock;
  return fetch.mock.calls
    .map(([input]) => input as Request)
    .filter((req) => req.method !== "GET")
    .map((req) => `${req.method} ${new URL(req.url).pathname}`);
}

describe("borrar un Agente desde su ficha", () => {
  it("pide confirmación diciendo cuántas Sesiones tiene, y al confirmar lo borra", async () => {
    stubApi({ [AGENTE]: { body: FICHA }, "/actividades": { body: [] } });
    renderRoute(AGENTE);

    fireEvent.click(await screen.findByRole("button", { name: "Borrar Agente" }));
    let dialogo = screen.getByRole("dialog", { name: "¿Borrar al Agente?" });
    expect(dialogo).toHaveTextContent("GARCÍA PEÑA, ANA");
    expect(dialogo).toHaveTextContent("Tiene 2 Sesiones");
    fireEvent.click(within(dialogo).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(cambios()).toEqual([]);

    fireEvent.click(screen.getByRole("button", { name: "Borrar Agente" }));
    dialogo = screen.getByRole("dialog", { name: "¿Borrar al Agente?" });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Borrar" }));

    await waitFor(() => expect(cambios()).toEqual(["DELETE /api/v1/agentes/Z58871S"]));
    // Ya no existe: vuelve a la lista.
    await waitFor(() =>
      expect(screen.queryByRole("heading", { name: "GARCÍA PEÑA, ANA" })).not.toBeInTheDocument(),
    );
  });

  it("si no se puede borrar, lo dice en el diálogo", async () => {
    stubApi({ [AGENTE]: { body: FICHA } });
    const fetch = client.getConfig().fetch as Mock;
    const respuestaNormal = fetch.getMockImplementation()!;
    fetch.mockImplementation(async (input: Request) =>
      input.method === "DELETE"
        ? new Response(JSON.stringify({ message: "Agente no encontrado" }), {
            status: 404,
            headers: { "Content-Type": "application/json" },
          })
        : respuestaNormal(input),
    );
    renderRoute(AGENTE);

    fireEvent.click(await screen.findByRole("button", { name: "Borrar Agente" }));
    const dialogo = screen.getByRole("dialog", { name: "¿Borrar al Agente?" });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Borrar" }));
    expect(await within(dialogo).findByText("Agente no encontrado")).toBeInTheDocument();
  });
});

describe("Agentes borrados en la página Unidades", () => {
  it("lista los Agentes borrados y permite recuperarlos", async () => {
    stubApi({
      "/unidades": { body: [] },
      "/agentes-borrados": { body: [BORRADO] },
      "/agentes-borrados/X99999X/recuperar": { status: 204, body: null },
    });
    renderRoute("/unidades");

    const seccion = await screen.findByRole("region", { name: "Agentes borrados" });
    const fila = (await within(seccion).findByRole("rowheader", { name: "LÓPEZ, LUIS" })).closest(
      "tr",
    ) as HTMLElement;
    expect(fila).toHaveTextContent("X99999X");
    expect(fila).toHaveTextContent("3");
    expect(fila).toHaveTextContent("01/12/2026");

    fireEvent.click(within(fila).getByRole("button", { name: "Recuperar a LÓPEZ, LUIS" }));
    await waitFor(() =>
      expect(cambios()).toEqual(["POST /api/v1/agentes-borrados/X99999X/recuperar"]),
    );
  });

  it("sin Agentes borrados lo dice", async () => {
    stubApi({ "/unidades": { body: [] }, "/agentes-borrados": { body: [] } });
    renderRoute("/unidades");

    const seccion = await screen.findByRole("region", { name: "Agentes borrados" });
    expect(await within(seccion).findByText("No hay ningún Agente borrado.")).toBeInTheDocument();
  });
});
