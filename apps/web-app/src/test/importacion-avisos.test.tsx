import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
describe("avisos de la importación", () => {
  it("lista los avisos con su pestaña y su fila", async () => {
    stubApi({
      "/actividades": { body: [] },
      "/importaciones": {
        status: 201,
        body: {
          id: "abc",
          nombreFichero: "jornadas.xls",
          sesiones: 3,
          agentes: 2,
          porPractica: { tiro: 2, patio: 1, extensible: 0 },
          registrosDeUnidad: ["NUS", "SSM"],
          tipsDudosos: [],
          ignoradas: { agentesBorrados: 0, sesionesEliminadas: 0 },
          cambios: { anadidas: 0, desaparecen: 0, seMantienen: 0, sesionesQueDesaparecen: [] },
          avisos: [
            { pestana: "SSM", fila: 14, motivo: "tiene TIP pero no tiene fecha" },
            {
              pestana: "NUS",
              fila: 7,
              motivo: "la fecha 04/08/2026 cae en julio o agosto, fuera de una Actividad",
            },
          ],
        },
      },
    });
    renderRoute("/");

    const fichero = new File(["contenido"], "jornadas.xls", { type: "application/vnd.ms-excel" });
    fireEvent.change(await screen.findByLabelText("Excel del mes"), {
      target: { files: [fichero] },
    });

    const avisos = await screen.findByRole("list", { name: /2 avisos/ });
    const filas = within(avisos).getAllByRole("listitem");
    expect(filas).toHaveLength(2);
    expect(filas[0]).toHaveTextContent("SSM, fila 14");
    expect(filas[0]).toHaveTextContent("tiene TIP pero no tiene fecha");
    expect(filas[1]).toHaveTextContent("NUS, fila 7");
    expect(filas[1]).toHaveTextContent(/julio o agosto/);
    expect(screen.getByRole("button", { name: "Confirmar importación" })).toBeInTheDocument();
  });
});
