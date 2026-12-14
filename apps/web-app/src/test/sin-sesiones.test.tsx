import { client } from "@patio-tiro/api-types";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, type Mock } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const SSM = { codigo: "SSM", nombre: "SSM", burocratica: false };
const SEGUNDA_2026 = { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" };
const PRIMERA_2026 = { anio: 2026, numero: 1, nombre: "1ª Actividad 2026" };
const SIN_SESIONES = "/actividades/2026/2/sin-sesiones";

function agente(tip: string, apellidos: string, unidad: typeof NUS, ultimaSesion = "2026-03-12") {
  return {
    tip,
    apellidos,
    nombre: "ANA",
    empleo: "GC",
    unidad,
    ultimaActividad: PRIMERA_2026,
    ultimaSesion,
  };
}

const GARCIA = agente("Z58871S", "GARCÍA PEÑA", NUS);
const LOPEZ = agente("D88090A", "LÓPEZ RUIZ", SSM, "2026-04-01");

type Agente = ReturnType<typeof agente>;

function lista(agentes: Agente[], deBaja: Agente[] = []) {
  return {
    body: {
      actividad: SEGUNDA_2026,
      unidades: [NUS, SSM],
      agentes,
      deBaja,
      total: agentes.length,
      pagina: 1,
      porPagina: 50,
    },
  };
}

function stub(respuestas: Record<string, { status?: number; body: unknown }> = {}) {
  stubApi({
    "/actividades": { body: [SEGUNDA_2026, PRIMERA_2026] },
    [SIN_SESIONES]: lista([GARCIA, LOPEZ]),
    ...respuestas,
  });
}

const fila = (apellidos: RegExp) => screen.findByRole("listitem", { name: apellidos });

/** Peticiones que ha recibido el backend falso: `POST /api/v1/agentes/Z58871S/bajas`. */
function peticiones(): string[] {
  const fetch = client.getConfig().fetch as Mock;
  return fetch.mock.calls.map(([input]) => {
    const req = input as Request;
    return `${req.method} ${new URL(req.url).pathname}`;
  });
}

/** La última petición con ese método y ruta, para ver su cuerpo. */
async function peticionA(metodo: string, ruta: string): Promise<Request> {
  const fetch = client.getConfig().fetch as Mock;
  const req = fetch.mock.calls
    .map(([input]) => input as Request)
    .filter((r) => r.method === metodo && new URL(r.url).pathname === ruta)
    .at(-1);
  if (!req) throw new Error(`No ha llegado ${metodo} ${ruta}`);
  return req.clone();
}

describe("Sin Sesiones", () => {
  it("se llega desde la navegación y lista a los Agentes Sin Sesiones con enlace a su ficha", async () => {
    stub();
    renderRoute("/");

    fireEvent.click(
      within(screen.getByRole("navigation")).getByRole("link", { name: "Sin Sesiones" }),
    );

    const garcia = await fila(/GARCÍA PEÑA/);
    expect(within(garcia).getByRole("link", { name: "GARCÍA PEÑA, ANA" })).toHaveAttribute(
      "href",
      "/agentes/Z58871S",
    );
    expect(within(garcia).getByText(/NUS/)).toBeInTheDocument();
    expect(within(garcia).getByText(/12\/03\/2026/)).toBeInTheDocument();
    expect(within(garcia).getByText(/1ª Actividad 2026/)).toBeInTheDocument();
    expect(await fila(/LÓPEZ RUIZ/)).toBeInTheDocument();
  });

  it("filtra por Unidad", async () => {
    stub({ [`${SIN_SESIONES}?unidad=SSM`]: lista([LOPEZ]) });
    renderRoute("/sin-sesiones");
    await fila(/GARCÍA PEÑA/);

    fireEvent.change(screen.getByRole("combobox", { name: "Unidad" }), {
      target: { value: "SSM" },
    });

    await waitFor(() => expect(screen.queryByRole("listitem", { name: /GARCÍA/ })).toBeNull());
    expect(screen.getByRole("listitem", { name: /LÓPEZ RUIZ/ })).toBeInTheDocument();
  });

  it("dar de baja pide confirmación, crea la Baja desde el inicio de la Actividad y lo pasa a «De baja»", async () => {
    stub();
    renderRoute("/sin-sesiones");
    const garcia = await fila(/GARCÍA PEÑA/);

    fireEvent.click(within(garcia).getByRole("button", { name: "Dar de baja" }));
    const dialogo = await screen.findByRole("dialog", { name: "Dar de baja" });
    expect(dialogo).toHaveTextContent("desde el 01/09/2026");

    // A partir de aquí el backend ya le tiene puesta la Baja.
    stub({
      [SIN_SESIONES]: lista([LOPEZ], [GARCIA]),
      "/agentes/Z58871S/bajas": {
        status: 201,
        body: { id: 1, tip: "Z58871S", desde: "2026-09-01", hasta: null },
      },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Dar de baja" }));

    await waitFor(() => expect(screen.queryByRole("listitem", { name: /GARCÍA/ })).toBeNull());
    expect(screen.queryByRole("dialog")).toBeNull();
    const peticion = await peticionA("POST", "/api/v1/agentes/Z58871S/bajas");
    expect(await peticion.json()).toEqual({ desde: "2026-09-01" });

    fireEvent.click(screen.getByRole("checkbox", { name: /Ver de baja \(1\)/ }));
    const deBaja = await screen.findByRole("region", { name: "De baja" });
    const fichaDeGarcia = within(deBaja).getByRole("listitem", { name: /GARCÍA PEÑA/ });
    expect(within(fichaDeGarcia).getByRole("link")).toHaveAttribute("href", "/agentes/Z58871S");
    expect(within(fichaDeGarcia).queryByRole("button")).toBeNull();
  });

  it("cancelar no da de baja a nadie", async () => {
    stub();
    renderRoute("/sin-sesiones");
    const garcia = await fila(/GARCÍA PEÑA/);

    fireEvent.click(within(garcia).getByRole("button", { name: "Dar de baja" }));
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancelar" }),
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(peticiones().filter((p) => p.startsWith("POST"))).toEqual([]);
  });

  it("avisa cuando nadie está Sin Sesiones", async () => {
    stub({ [SIN_SESIONES]: lista([]) });
    renderRoute("/sin-sesiones");

    expect(
      await screen.findByText("Ningún Agente está Sin Sesiones en esta Actividad."),
    ).toBeInTheDocument();
  });
});
