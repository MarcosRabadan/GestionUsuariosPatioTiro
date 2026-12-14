import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const ARMAS = { codigo: "I.ARMAS", nombre: "I.ARMAS", burocratica: true };
const SEGUNDA_2026 = { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" };
const ESTADO = "/actividades/2026/2/estado";

type Unidad = typeof NUS;

function agente(
  tip: string,
  apellidos: string,
  unidad: Unidad,
  { tiro = null, patio = null }: { tiro?: string | null; patio?: string | null } = {},
) {
  const obligatorias = unidad.burocratica ? ["TIRO"] : ["TIRO", "PATIO"];
  const hechas: Record<string, string | null> = { TIRO: tiro, PATIO: patio };
  const faltan = obligatorias.filter((p) => !hechas[p]);
  return {
    tip,
    apellidos,
    nombre: "ANA",
    empleo: "GC",
    unidad,
    tiro,
    patio,
    faltan,
    cumple: faltan.length === 0,
    extensible: null,
    convocatorias: [],
    convocadoAExtensible: [],
  };
}

const GARCIA = agente("Z58871S", "GARCÍA PEÑA", NUS, { tiro: "2026-10-01" });
const LOPEZ = agente("D88090A", "LÓPEZ RUIZ", NUS, { tiro: "2026-10-01", patio: "2026-10-02" });
const MARTIN = agente("B11111B", "MARTÍN", ARMAS, { tiro: "2026-10-05" });
const SANZ = agente("C33333C", "SANZ", NUS);

function estado(...agentes: ReturnType<typeof agente>[]) {
  return {
    body: {
      actividad: SEGUNDA_2026,
      unidades: [ARMAS, NUS],
      totales: [],
      agentes,
      total: agentes.length,
      pagina: 1,
      porPagina: 50,
    },
  };
}

function stubConFiltros(respuestas: Record<string, ReturnType<typeof estado>> = {}) {
  stubApi({
    "/actividades": { body: [SEGUNDA_2026] },
    [ESTADO]: estado(GARCIA, LOPEZ, MARTIN, SANZ),
    ...respuestas,
  });
}

const fila = (apellidos: RegExp) => screen.findByRole("listitem", { name: apellidos });
const filas = () =>
  within(screen.getByRole("main"))
    .queryAllByRole("listitem")
    .map((li) => li.textContent);

describe("Pendientes de la Actividad", () => {
  it("marca si cada Agente cumple o qué Prácticas obligatorias le faltan", async () => {
    stubConFiltros();
    renderRoute("/");

    expect(within(await fila(/GARCÍA PEÑA/)).getByText("Falta patio")).toBeInTheDocument();
    expect(within(await fila(/LÓPEZ RUIZ/)).getByText("Cumple")).toBeInTheDocument();
    expect(within(await fila(/SANZ/)).getByText("Falta tiro y patio")).toBeInTheDocument();
  });

  it("un Burocrático con solo tiro cumple y no se le pide patio", async () => {
    stubConFiltros();
    renderRoute("/");

    const martin = await fila(/MARTÍN/);
    expect(within(martin).getByText("Cumple")).toBeInTheDocument();
    expect(within(martin).getByText("Burocrático")).toBeInTheDocument();
    expect(within(martin).queryByLabelText("Patio sin hacer")).toBeNull();
  });
});

describe("filtros de la lista", () => {
  it("filtra por Unidad", async () => {
    stubConFiltros({ [`${ESTADO}?unidad=I.ARMAS`]: estado(MARTIN) });
    renderRoute("/");
    await fila(/GARCÍA PEÑA/);

    const unidad = screen.getByRole("combobox", { name: "Unidad" });
    expect(
      within(unidad)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Todas", "I.ARMAS", "NUS"]);
    fireEvent.change(unidad, { target: { value: "I.ARMAS" } });

    await waitForGone(/GARCÍA PEÑA/);
    expect(filas()).toHaveLength(1);
    expect(screen.getByRole("listitem", { name: /MARTÍN/ })).toBeInTheDocument();
  });

  it("muestra solo los Pendientes", async () => {
    stubConFiltros({ [`${ESTADO}?soloPendientes=true`]: estado(GARCIA, SANZ) });
    renderRoute("/");
    await fila(/LÓPEZ RUIZ/);

    fireEvent.click(screen.getByRole("checkbox", { name: "Solo Pendientes" }));

    await waitForGone(/LÓPEZ RUIZ/);
    expect(filas()).toHaveLength(2);
    expect(screen.getByRole("listitem", { name: /SANZ/ })).toBeInTheDocument();
  });

  it("busca por apellidos, nombre o TIP", async () => {
    stubConFiltros({ [`${ESTADO}?buscar=d88090`]: estado(LOPEZ) });
    renderRoute("/");
    await fila(/GARCÍA PEÑA/);

    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar" }), {
      target: { value: "d88090" },
    });

    await waitForGone(/GARCÍA PEÑA/);
    expect(filas()).toHaveLength(1);
    expect(screen.getByRole("listitem", { name: /LÓPEZ RUIZ/ })).toBeInTheDocument();
  });

  it("combina los filtros y avisa si nadie los cumple", async () => {
    stubConFiltros({
      [`${ESTADO}?unidad=NUS`]: estado(GARCIA, LOPEZ, SANZ),
      [`${ESTADO}?soloPendientes=true&unidad=NUS`]: estado(GARCIA, SANZ),
      [`${ESTADO}?buscar=sanz&soloPendientes=true&unidad=NUS`]: estado(SANZ),
      [`${ESTADO}?buscar=nadie&soloPendientes=true&unidad=NUS`]: estado(),
    });
    renderRoute("/");
    await fila(/MARTÍN/);

    fireEvent.change(screen.getByRole("combobox", { name: "Unidad" }), {
      target: { value: "NUS" },
    });
    await waitForGone(/MARTÍN/);
    fireEvent.click(screen.getByRole("checkbox", { name: "Solo Pendientes" }));
    await waitForGone(/LÓPEZ RUIZ/);
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar" }), {
      target: { value: "sanz" },
    });
    await waitForGone(/GARCÍA PEÑA/);
    expect(filas()).toHaveLength(1);
    expect(screen.getByRole("listitem", { name: /SANZ/ })).toBeInTheDocument();

    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar" }), {
      target: { value: "nadie" },
    });
    expect(await screen.findByText("Ningún Agente cumple los filtros.")).toBeInTheDocument();
  });
});

async function waitForGone(apellidos: RegExp) {
  await waitFor(() => expect(screen.queryByRole("listitem", { name: apellidos })).toBeNull());
}
