import { client } from "@patio-tiro/api-types";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, type Mock } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const importacionPendiente = {
  id: "abc",
  nombreFichero: "jornadas.xls",
  sesiones: 6,
  agentes: 3,
  porPractica: { tiro: 3, patio: 2, extensible: 1 },
  registrosDeUnidad: ["NUS"],
  avisos: [],
  cuadrante: null,
  mesCuadrante: null,
  ignoradas: { agentesBorrados: 0, sesionesEliminadas: 0 },
  cambios: { anadidas: 6, desaparecen: 0, seMantienen: 0, sesionesQueDesaparecen: [] },
  convocatorias: 0,
  plazasLibres: 0,
  tipsDudosos: [
    {
      id: "MISMO_NOMBRE:F88742X|F889742X",
      tipo: "MISMO_NOMBRE",
      identidades: [
        { tip: "F88742X", apellidos: "ROMERO PAZ", nombre: "LUIS", sesiones: 2, guardado: true },
        { tip: "F889742X", apellidos: "ROMERO PAZ", nombre: "LUIS", sesiones: 1, guardado: false },
      ],
    },
    {
      id: "MISMO_TIP:R12080U|LOAISA COBAS PEDRO|LOAISA COBOS PEDRO",
      tipo: "MISMO_TIP",
      identidades: [
        { tip: "R12080U", apellidos: "LOAISA COBOS", nombre: "PEDRO", sesiones: 1, guardado: true },
        {
          tip: "R12080U",
          apellidos: "LOAISA COBAS",
          nombre: "PEDRO",
          sesiones: 1,
          guardado: false,
        },
      ],
    },
  ],
};

/**
 * Peticiones que ha recibido el backend falso: método, ruta y cuerpo. El cuerpo de la subida del
 * Excel no se lee: en Node 22 leer un multipart con un `File` de jsdom no termina nunca.
 */
async function peticiones(): Promise<{ method: string; path: string; body: string }[]> {
  const fetch = client.getConfig().fetch as unknown as Mock<(input: Request) => Promise<Response>>;
  return Promise.all(
    fetch.mock.calls.map(async ([request]) => ({
      method: request.method,
      path: new URL(request.url).pathname.replace(/^\/api\/v1/, ""),
      body: request.headers.get("content-type")?.startsWith("multipart/form-data")
        ? ""
        : await request.clone().text(),
    })),
  );
}

async function subirExcel() {
  const fichero = new File(["contenido"], "jornadas.xls", { type: "application/vnd.ms-excel" });
  fireEvent.change(await screen.findByLabelText("Excel del mes"), {
    target: { files: [fichero] },
  });
}

describe("TIP dudosos en la importación", () => {
  it("pide decidir cada caso antes de confirmar y envía las decisiones", async () => {
    stubApi({
      "/actividades": { body: [] },
      "/importaciones": { status: 201, body: importacionPendiente },
      "/importaciones/abc/confirmar": {
        status: 201,
        body: {
          id: 1,
          fecha: "2026-12-13T10:00:00.000Z",
          nombreFichero: "jornadas.xls",
          sesiones: 6,
          equivalenciasCreadas: 1,
        },
      },
    });
    renderRoute("/");
    await subirExcel();

    const seccion = await screen.findByRole("region", { name: "2 TIP dudosos" });
    const mismoNombre = within(seccion).getByRole("group", {
      name: /ROMERO PAZ, LUIS: el mismo nombre con los TIP F88742X y F889742X/,
    });
    expect(mismoNombre).toHaveTextContent("2 Sesiones, ya guardado");
    const mismoTip = within(seccion).getByRole("group", { name: "TIP R12080U con dos nombres" });
    expect(mismoTip).toHaveTextContent("LOAISA COBOS");
    expect(mismoTip).toHaveTextContent("LOAISA COBAS");

    const confirmar = screen.getByRole("button", { name: "Confirmar importación" });
    expect(confirmar).toBeDisabled();

    fireEvent.click(
      within(mismoNombre).getByLabelText("Es el mismo Agente; el TIP correcto es F88742X"),
    );
    expect(confirmar).toBeDisabled();
    fireEvent.click(within(mismoTip).getByLabelText(/Es el mismo Agente/));
    expect(confirmar).toBeEnabled();

    fireEvent.click(confirmar);
    expect(await screen.findByText(/1 Equivalencia de TIP nueva/)).toBeInTheDocument();

    const confirmacion = (await peticiones()).find(
      (p) => p.path === "/importaciones/abc/confirmar",
    );
    expect(JSON.parse(confirmacion!.body)).toEqual({
      decisiones: [
        { caso: "MISMO_NOMBRE:F88742X|F889742X", decision: "FUSIONAR", tipCorrecto: "F88742X" },
        {
          caso: "MISMO_TIP:R12080U|LOAISA COBAS PEDRO|LOAISA COBOS PEDRO",
          decision: "MISMO_AGENTE",
        },
      ],
    });
  });

  it("sin TIP dudosos se confirma sin decisiones", async () => {
    stubApi({
      "/actividades": { body: [] },
      "/importaciones": { status: 201, body: { ...importacionPendiente, tipsDudosos: [] } },
    });
    renderRoute("/");
    await subirExcel();

    expect(await screen.findByRole("button", { name: "Confirmar importación" })).toBeEnabled();
    expect(screen.queryByRole("region", { name: /TIP dudoso/ })).toBeNull();
  });
});

describe("pantalla de Equivalencias de TIP", () => {
  it("lista las Equivalencias con el Agente y deja borrarlas", async () => {
    stubApi({
      "/equivalencias": {
        body: [
          {
            tipErroneo: "F889742X",
            tipCorrecto: "F88742X",
            apellidos: "ROMERO PAZ",
            nombre: "LUIS",
            creada: "2026-12-13T10:00:00.000Z",
          },
        ],
      },
      "/equivalencias/revisados": {
        body: [
          {
            id: 7,
            tipo: "MISMO_NOMBRE",
            decision: "DISTINTOS",
            tipA: "D11111D",
            nombreA: "IGUAL NOMBRE ANA",
            tipB: "D22222D",
            nombreB: "IGUAL NOMBRE ANA",
            creado: "2026-12-13T10:00:00.000Z",
          },
        ],
      },
      "/equivalencias/F889742X": { status: 204, body: null },
      "/equivalencias/revisados/7": { status: 204, body: null },
    });
    renderRoute("/equivalencias");

    expect(screen.getByRole("link", { name: "Equivalencias de TIP" })).toHaveAttribute(
      "href",
      "/equivalencias",
    );
    const tabla = await screen.findByRole("table");
    const filas = within(tabla).getAllByRole("row");
    expect(filas[1]).toHaveTextContent("F889742X");
    expect(filas[1]).toHaveTextContent("F88742X");
    expect(filas[1]).toHaveTextContent("ROMERO PAZ, LUIS");

    fireEvent.click(
      screen.getByRole("button", { name: "Borrar la Equivalencia F889742X → F88742X" }),
    );
    await waitFor(async () =>
      expect(await peticiones()).toContainEqual(
        expect.objectContaining({ method: "DELETE", path: "/equivalencias/F889742X" }),
      ),
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Volver a preguntar D11111D / D22222D" }),
    );
    await waitFor(async () =>
      expect(await peticiones()).toContainEqual(
        expect.objectContaining({ method: "DELETE", path: "/equivalencias/revisados/7" }),
      ),
    );
  });

  it("dice cuando no hay ninguna", async () => {
    stubApi({ "/equivalencias": { body: [] }, "/equivalencias/revisados": { body: [] } });
    renderRoute("/equivalencias");
    expect(await screen.findByText("No hay ninguna Equivalencia de TIP.")).toBeInTheDocument();
  });
});
