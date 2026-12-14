import { client } from "@patio-tiro/api-types";
import { fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const IARMAS = { codigo: "I.ARMAS", nombre: "I.ARMAS", burocratica: true };
const OPCIONES = {
  actividades: [{ anio: 2026, numero: 2, nombre: "2ª Actividad 2026", enCurso: true }],
  unidades: [IARMAS, NUS],
};

const FICHA = {
  tip: "Z58871S",
  apellidos: "GARCÍA PEÑA",
  nombre: "ANA",
  empleo: "SARGENTO",
  unidad: NUS,
  actividades: [],
  sesionesEliminadas: [],
  convocadoAExtensible: [],
};

function stub() {
  stubApi({
    "/actividades": { body: [] },
    "/agentes-manuales/opciones": { body: OPCIONES },
    "/agentes-manuales/empleos": { body: ["CABO 1º", "GC"] },
    "/agentes-manuales": { status: 201, body: FICHA },
  });
}

/** Cuerpos de las altas enviadas a la API. */
async function altas(): Promise<unknown[]> {
  const fetch = client.getConfig().fetch as Mock;
  const peticiones = fetch.mock.calls
    .map(([input]) => input as Request)
    .filter((req) => req.method === "POST");
  return Promise.all(peticiones.map(async (req) => JSON.parse(await req.clone().text())));
}

const escribir = (etiqueta: string | RegExp, valor: string) =>
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });

const marcar = (practica: string) =>
  fireEvent.click(screen.getByRole("checkbox", { name: practica }));

const guardar = () => fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

async function abrir() {
  renderRoute("/nuevo-agente");
  await screen.findByRole("heading", { name: "Nuevo Agente" });
  await screen.findByRole("option", { name: "I.ARMAS" });
}

function rellenarDatos(unidad = "NUS") {
  escribir("TIP", "Z58871S");
  escribir("Apellidos", "GARCÍA PEÑA");
  escribir("Nombre", "ANA");
  escribir("Unidad", unidad);
}

/** Valores que sugiere la lista enlazada al campo Empleo. */
function sugerenciasDeEmpleo(): string[] {
  const lista = screen.getByLabelText("Empleo").getAttribute("list");
  const opciones = lista ? document.getElementById(lista)?.querySelectorAll("option") : undefined;
  return [...(opciones ?? [])].map((o) => o.value);
}

describe("Nuevo Agente: ayudas del formulario", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-13T10:00:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("el Empleo sugiere los que ya existen y acepta uno nuevo", async () => {
    stub();
    await abrir();
    await vi.waitFor(() => expect(sugerenciasDeEmpleo()).toEqual(["CABO 1º", "GC"]));

    rellenarDatos();
    escribir("Empleo", "SARGENTO");
    marcar("Tiro");
    escribir("Fecha del Tiro", "2026-10-01");
    guardar();

    await screen.findByRole("status");
    expect(await altas()).toEqual([expect.objectContaining({ empleo: "SARGENTO" })]);
  });

  it("avisa si el Extensible no cae en viernes, pero deja guardar", async () => {
    stub();
    await abrir();
    rellenarDatos();
    marcar("Extensible");

    escribir("Fecha del Extensible", "2026-12-11");
    expect(screen.queryByText(/no es viernes/)).toBeNull();

    escribir("Fecha del Extensible", "2026-12-10");
    expect(screen.getByText("El 10/12/2026 no es viernes")).toBeVisible();

    guardar();
    await screen.findByRole("status");
    expect(await altas()).toEqual([
      expect.objectContaining({ sesiones: [{ practica: "EXTENSIBLE", fecha: "2026-12-10" }] }),
    ]);
  });

  it("con una Unidad Burocrática y Patio marcado, avisa de que solo el tiro es obligatorio", async () => {
    stub();
    await abrir();
    rellenarDatos("NUS");
    marcar("Patio");
    escribir("Fecha del Patio", "2026-10-02");
    expect(screen.queryByText(/solo tiene obligatorio el tiro/)).toBeNull();

    escribir("Unidad", "I.ARMAS");
    expect(screen.getByText("I.ARMAS solo tiene obligatorio el tiro")).toBeVisible();

    guardar();
    await screen.findByRole("status");
    expect(await altas()).toEqual([
      expect.objectContaining({
        unidad: "I.ARMAS",
        sesiones: [{ practica: "PATIO", fecha: "2026-10-02" }],
      }),
    ]);
  });
});
