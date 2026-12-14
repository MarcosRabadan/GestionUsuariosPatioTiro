import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const SEGUNDA_2026 = { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" };
const PRIMERA_2026 = { anio: 2026, numero: 1, nombre: "1ª Actividad 2026" };
const ESTADO = "/actividades/2026/2/estado";
const SIN_SESIONES = "/actividades/2026/2/sin-sesiones";

function agente(i: number, { tiro = "2026-10-01", patio = null as string | null } = {}) {
  const faltan = [...(tiro ? [] : ["TIRO"]), ...(patio ? [] : ["PATIO"])];
  return {
    tip: `T${i}`,
    apellidos: `APELLIDO ${i}`,
    nombre: "ANA",
    empleo: "GC",
    unidad: NUS,
    tiro,
    patio,
    extensible: null,
    faltan,
    cumple: faltan.length === 0,
    convocatorias: [],
    convocadoAExtensible: [],
  };
}

type Agente = ReturnType<typeof agente>;

function estado(agentes: Agente[], { total = 120, pagina = 1 } = {}) {
  return {
    body: {
      actividad: SEGUNDA_2026,
      unidades: [NUS],
      totales: [],
      agentes,
      total,
      pagina,
      porPagina: 50,
    },
  };
}

const fila = (apellidos: RegExp) => screen.findByRole("listitem", { name: apellidos });
const paginacion = () => screen.getByRole("navigation", { name: "Paginación" });

describe("paginación de la Actividad", () => {
  it("enseña «1–50 de N» y pasa a la página siguiente y a la anterior", async () => {
    stubApi({
      "/actividades": { body: [SEGUNDA_2026] },
      [ESTADO]: estado([agente(1)]),
      [`${ESTADO}?pagina=2`]: estado([agente(51)], { pagina: 2 }),
    });
    renderRoute("/");
    await fila(/APELLIDO 1,/);

    expect(within(paginacion()).getByText("1–50 de 120")).toBeInTheDocument();
    expect(within(paginacion()).getByRole("button", { name: "Anterior" })).toBeDisabled();

    fireEvent.click(within(paginacion()).getByRole("button", { name: "Siguiente" }));

    expect(await fila(/APELLIDO 51,/)).toBeInTheDocument();
    await waitFor(() =>
      expect(within(paginacion()).getByText("51–100 de 120")).toBeInTheDocument(),
    );

    fireEvent.click(within(paginacion()).getByRole("button", { name: "Anterior" }));
    expect(await fila(/APELLIDO 1,/)).toBeInTheDocument();
  });

  it("en la última página no deja pasar a la siguiente", async () => {
    stubApi({
      "/actividades": { body: [SEGUNDA_2026] },
      [ESTADO]: estado([agente(1)]),
      [`${ESTADO}?pagina=2`]: estado([agente(51)], { pagina: 2 }),
      [`${ESTADO}?pagina=3`]: estado([agente(101)], { pagina: 3 }),
    });
    renderRoute("/");
    await fila(/APELLIDO 1,/);

    fireEvent.click(within(paginacion()).getByRole("button", { name: "Siguiente" }));
    await fila(/APELLIDO 51,/);
    fireEvent.click(within(paginacion()).getByRole("button", { name: "Siguiente" }));
    await fila(/APELLIDO 101,/);

    await waitFor(() =>
      expect(within(paginacion()).getByText("101–120 de 120")).toBeInTheDocument(),
    );
    expect(within(paginacion()).getByRole("button", { name: "Siguiente" })).toBeDisabled();
  });

  it("al cambiar un filtro vuelve a la primera página, con el total filtrado", async () => {
    stubApi({
      "/actividades": { body: [SEGUNDA_2026] },
      [ESTADO]: estado([agente(1)]),
      [`${ESTADO}?pagina=2`]: estado([agente(51)], { pagina: 2 }),
      [`${ESTADO}?soloPendientes=true`]: estado([agente(3)], { total: 60 }),
    });
    renderRoute("/");
    await fila(/APELLIDO 1,/);
    fireEvent.click(within(paginacion()).getByRole("button", { name: "Siguiente" }));
    await fila(/APELLIDO 51,/);

    fireEvent.click(screen.getByRole("checkbox", { name: "Solo Pendientes" }));

    expect(await fila(/APELLIDO 3,/)).toBeInTheDocument();
    await waitFor(() => expect(within(paginacion()).getByText("1–50 de 60")).toBeInTheDocument());
  });
});

describe("marca de los Pendientes", () => {
  it("el Pendiente lleva en rojo lo que le falta y una franja; quien cumple sigue en verde", async () => {
    stubApi({
      "/actividades": { body: [SEGUNDA_2026] },
      [ESTADO]: estado([agente(1), agente(2, { patio: "2026-10-02" })], { total: 2 }),
    });
    renderRoute("/");

    const pendiente = await fila(/APELLIDO 1,/);
    const etiqueta = within(pendiente).getByText("Falta patio");
    expect(etiqueta).toHaveClass("bg-danger");
    expect(pendiente).toHaveClass("border-l-4", "border-l-danger");

    const cumple = await fila(/APELLIDO 2,/);
    expect(within(cumple).getByText("Cumple")).toHaveClass("bg-success");
    expect(cumple).not.toHaveClass("border-l-danger");
  });
});

describe("paginación de Sin Sesiones", () => {
  function sinSesiones(i: number, { total = 70, pagina = 1 } = {}) {
    return {
      body: {
        actividad: SEGUNDA_2026,
        unidades: [NUS],
        agentes: [
          {
            tip: `T${i}`,
            apellidos: `APELLIDO ${i}`,
            nombre: "ANA",
            empleo: "GC",
            unidad: NUS,
            ultimaActividad: PRIMERA_2026,
            ultimaSesion: "2026-03-12",
          },
        ],
        deBaja: [],
        total,
        pagina,
        porPagina: 50,
      },
    };
  }

  it("pasa de página y vuelve a la primera al cambiar de Unidad", async () => {
    stubApi({
      "/actividades": { body: [SEGUNDA_2026, PRIMERA_2026] },
      [SIN_SESIONES]: sinSesiones(1),
      [`${SIN_SESIONES}?pagina=2`]: sinSesiones(51, { pagina: 2 }),
      [`${SIN_SESIONES}?unidad=NUS`]: sinSesiones(7, { total: 7 }),
    });
    renderRoute("/sin-sesiones");
    await fila(/APELLIDO 1,/);
    expect(within(paginacion()).getByText("1–50 de 70")).toBeInTheDocument();

    fireEvent.click(within(paginacion()).getByRole("button", { name: "Siguiente" }));
    await fila(/APELLIDO 51,/);
    await waitFor(() => expect(within(paginacion()).getByText("51–70 de 70")).toBeInTheDocument());

    fireEvent.change(screen.getByRole("combobox", { name: "Unidad" }), {
      target: { value: "NUS" },
    });
    expect(await fila(/APELLIDO 7,/)).toBeInTheDocument();
    await waitFor(() => expect(within(paginacion()).getByText("1–7 de 7")).toBeInTheDocument());
  });
});
