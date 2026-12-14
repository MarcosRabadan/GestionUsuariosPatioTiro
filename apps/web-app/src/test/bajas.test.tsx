import { client } from "@patio-tiro/api-types";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, type Mock } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const SEGUNDA_2026 = { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" };
const AGENTE = "/agentes/Z58871S";
const BAJAS = `${AGENTE}/bajas`;

const FICHA = {
  tip: "Z58871S",
  apellidos: "GARCÍA PEÑA",
  nombre: "ANA",
  empleo: "GC",
  unidad: NUS,
  actividades: [],
  sesionesEliminadas: [],
  datosEditados: [],
  convocadoAExtensible: [],
};

const TEMPORAL = { id: 3, tip: "Z58871S", desde: "2026-10-01", hasta: "2026-11-30" };
const SIN_FIN = { id: 4, tip: "Z58871S", desde: "2027-02-01", hasta: null };

function stub(
  bajas: unknown[],
  respuestas: Record<string, { status?: number; body: unknown }> = {},
) {
  stubApi({ [AGENTE]: { body: FICHA }, [BAJAS]: { body: bajas }, ...respuestas });
}

/** Peticiones que cambian algo, con su cuerpo. */
async function cambios(): Promise<{ peticion: string; cuerpo: unknown }[]> {
  const fetch = client.getConfig().fetch as Mock;
  const peticiones = fetch.mock.calls
    .map(([input]) => input as Request)
    .filter((req) => req.method !== "GET");
  return Promise.all(
    peticiones.map(async (req) => {
      const texto = await req.clone().text();
      return {
        peticion: `${req.method} ${new URL(req.url).pathname}`,
        cuerpo: texto ? JSON.parse(texto) : null,
      };
    }),
  );
}

const seccionBajas = () => screen.findByRole("region", { name: "Bajas" });

describe("ficha de Agente: Bajas", () => {
  it("lista sus Bajas, con y sin fecha hasta", async () => {
    stub([SIN_FIN, TEMPORAL]);
    renderRoute(AGENTE);

    const bajas = await seccionBajas();
    expect(
      await within(bajas).findByText("De baja desde el 01/02/2027, sin fecha de fin"),
    ).toBeInTheDocument();
    expect(within(bajas).getByText("De baja del 01/10/2026 al 30/11/2026")).toBeInTheDocument();
  });

  it("avisa si no tiene ninguna", async () => {
    stub([]);
    renderRoute(AGENTE);
    expect(await within(await seccionBajas()).findByText("No tiene Bajas.")).toBeInTheDocument();
  });

  it("añade una Baja sin fecha hasta", async () => {
    stub([]);
    renderRoute(AGENTE);
    fireEvent.click(within(await seccionBajas()).getByRole("button", { name: "Añadir Baja" }));

    const dialogo = screen.getByRole("dialog", { name: "Añadir Baja" });
    const anadir = within(dialogo).getByRole("button", { name: "Añadir" });
    expect(anadir).toBeDisabled();
    fireEvent.change(within(dialogo).getByLabelText("Desde"), {
      target: { value: "2027-02-01" },
    });

    stub([SIN_FIN], { [BAJAS]: { status: 201, body: SIN_FIN } });
    fireEvent.click(anadir);

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await cambios()).toEqual([
      {
        peticion: "POST /api/v1/agentes/Z58871S/bajas",
        cuerpo: { desde: "2027-02-01", hasta: null },
      },
    ]);
  });

  it("modifica una Baja: le pone fecha hasta", async () => {
    stub([SIN_FIN], { "/bajas/4": { body: { ...SIN_FIN, hasta: "2027-03-31" } } });
    renderRoute(AGENTE);
    fireEvent.click(
      await within(await seccionBajas()).findByRole("button", {
        name: "Modificar la Baja desde el 01/02/2027, sin fecha de fin",
      }),
    );

    const dialogo = screen.getByRole("dialog", { name: "Modificar la Baja" });
    expect(within(dialogo).getByLabelText("Desde")).toHaveValue("2027-02-01");
    fireEvent.change(within(dialogo).getByLabelText("Hasta (opcional)"), {
      target: { value: "2027-03-31" },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await cambios()).toEqual([
      { peticion: "PUT /api/v1/bajas/4", cuerpo: { desde: "2027-02-01", hasta: "2027-03-31" } },
    ]);
  });

  it("enseña el error del backend al guardar", async () => {
    stub([], {
      [BAJAS]: {
        status: 400,
        body: { message: "La fecha hasta no puede ser anterior a la fecha desde" },
      },
    });
    renderRoute(AGENTE);
    fireEvent.click(within(await seccionBajas()).getByRole("button", { name: "Añadir Baja" }));
    const dialogo = screen.getByRole("dialog", { name: "Añadir Baja" });
    fireEvent.change(within(dialogo).getByLabelText("Desde"), {
      target: { value: "2027-02-01" },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Añadir" }));

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent(
      "La fecha hasta no puede ser anterior a la fecha desde",
    );
  });

  it("quitar pide confirmación antes de llamar a la API", async () => {
    stub([TEMPORAL], { "/bajas/3": { status: 204, body: null } });
    renderRoute(AGENTE);
    const quitar = await within(await seccionBajas()).findByRole("button", {
      name: "Quitar la Baja del 01/10/2026 al 30/11/2026",
    });

    fireEvent.click(quitar);
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Quitar la Baja" })).getByRole("button", {
        name: "Cancelar",
      }),
    );
    expect(await cambios()).toEqual([]);

    fireEvent.click(quitar);
    stub([], { "/bajas/3": { status: 204, body: null } });
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Quitar la Baja" })).getByRole("button", {
        name: "Quitar",
      }),
    );

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await cambios()).toEqual([{ peticion: "DELETE /api/v1/bajas/3", cuerpo: null }]);
    expect(await within(await seccionBajas()).findByText("No tiene Bajas.")).toBeInTheDocument();
  });
});

describe("lista de la Actividad: De baja", () => {
  it("quien está de baja lleva la etiqueta gris «De baja» y no la marca de Pendiente", async () => {
    stubApi({
      "/actividades": { body: [SEGUNDA_2026] },
      "/actividades/2026/2/estado": {
        body: {
          actividad: SEGUNDA_2026,
          unidades: [NUS],
          totales: [],
          total: 1,
          pagina: 1,
          porPagina: 50,
          agentes: [
            {
              tip: "Z58871S",
              apellidos: "GARCÍA PEÑA",
              nombre: "ANA",
              empleo: "GC",
              unidad: NUS,
              tiro: "2026-10-01",
              patio: null,
              extensible: null,
              faltan: ["PATIO"],
              cumple: false,
              deBaja: true,
              convocadoAExtensible: [],
              convocatorias: [],
            },
          ],
        },
      },
    });
    renderRoute("/");

    const fila = await screen.findByRole("listitem", { name: /GARCÍA PEÑA/ });
    expect(within(fila).getByText("De baja")).toHaveClass("bg-muted");
    expect(within(fila).queryByText(/Falta/)).toBeNull();
    expect(fila).not.toHaveClass("border-l-danger");
  });
});
