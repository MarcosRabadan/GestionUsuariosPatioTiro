import { client } from "@patio-tiro/api-types";
import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const SSM = { codigo: "SSM", nombre: "SSM", burocratica: false };
/** Lo que el backend ofrece al formulario: la tabla de Unidades puede estar vacía. */
const OPCIONES = {
  actividades: [
    { anio: 2026, numero: 2, nombre: "2ª Actividad 2026", enCurso: true },
    { anio: 2026, numero: 1, nombre: "1ª Actividad 2026", enCurso: false },
    { anio: 2025, numero: 2, nombre: "2ª Actividad 2025", enCurso: false },
  ],
  unidades: [NUS, SSM],
};

const FICHA = {
  tip: "Z58871S",
  apellidos: "GARCÍA PEÑA",
  nombre: "ANA",
  empleo: "GC",
  unidad: NUS,
  actividades: [],
  sesionesEliminadas: [],
  convocadoAExtensible: [],
};

function stub(alta?: { status: number; body: unknown }) {
  stubApi({
    // Sin ningún Excel importado: no hay Unidades guardadas ni Actividades.
    "/unidades": { body: [] },
    "/actividades": { body: [] },
    "/agentes-manuales/opciones": { body: OPCIONES },
    ...(alta && { "/agentes-manuales": alta }),
  });
}

/** Peticiones que cambian algo, con su cuerpo. */
async function cambios(): Promise<{ peticion: string; cuerpo: unknown }[]> {
  const fetch = client.getConfig().fetch as Mock;
  const peticiones = fetch.mock.calls
    .map(([input]) => input as Request)
    .filter((req) => req.method !== "GET");
  return Promise.all(
    peticiones.map(async (req) => ({
      peticion: `${req.method} ${new URL(req.url).pathname}`,
      cuerpo: JSON.parse(await req.clone().text()),
    })),
  );
}

const escribir = (etiqueta: string | RegExp, valor: string) =>
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });

async function abrir() {
  renderRoute("/nuevo-agente");
  await screen.findByRole("heading", { name: "Nuevo Agente" });
  await screen.findByRole("option", { name: "SSM" });
}

function rellenar() {
  escribir("TIP", "z-58871-s");
  escribir("Apellidos", "garcía peña");
  escribir("Nombre", "ana");
  escribir("Empleo", "GC");
  escribir("Unidad", "NUS");
  fireEvent.click(screen.getByRole("checkbox", { name: "Tiro" }));
  escribir("Fecha del Tiro", "2026-10-01");
}

const guardar = () => fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

describe("Nuevo Agente", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-13T10:00:00"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("está en el menú entre Unidades y Equivalencias de TIP", async () => {
    stub();
    await abrir();
    const menu = within(screen.getByRole("navigation"))
      .getAllByRole("link")
      .map((l) => l.textContent);
    expect(menu.slice(menu.indexOf("Unidades"), menu.indexOf("Unidades") + 3)).toEqual([
      "Unidades",
      "Nuevo Agente",
      "Equivalencias de TIP",
    ]);
  });

  it("ofrece las Actividades y Unidades del backend aunque no se haya importado nada", async () => {
    stub();
    await abrir();
    const opciones = within(screen.getByLabelText("Actividad"))
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(opciones[0]).toBe("2ª Actividad 2026 (en curso)");
    expect(opciones[1]).toBe("1ª Actividad 2026");
    expect(opciones[2]).toBe("2ª Actividad 2025");
    const unidades = within(screen.getByLabelText("Unidad"))
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(unidades).toEqual(["Elige la Unidad…", "NUS", "SSM"]);
  });

  it("valida junto a cada campo antes de llamar a la API", async () => {
    stub();
    await abrir();

    escribir("TIP", "Z5887S");
    guardar();

    expect(await screen.findByText(/El TIP tiene que ser una letra, 5 dígitos/)).toBeVisible();
    expect(screen.getByText("Los apellidos son obligatorios")).toBeVisible();
    expect(screen.getByText("El nombre es obligatorio")).toBeVisible();
    expect(screen.getByText("Elige la Unidad")).toBeVisible();
    expect(screen.getByText("Marca al menos una Práctica")).toBeVisible();

    fireEvent.click(screen.getByRole("checkbox", { name: "Patio" }));
    guardar();
    expect(await screen.findByText("Pon la fecha del Patio")).toBeVisible();
    expect(await cambios()).toEqual([]);
  });

  it("guarda el Agente con sus Prácticas, enseña «Agente creado» y vacía el formulario", async () => {
    stub({ status: 201, body: FICHA });
    await abrir();
    rellenar();
    guardar();

    const creado = await screen.findByRole("status");
    expect(creado).toHaveTextContent("Agente creado");
    expect(within(creado).getByRole("link")).toHaveAttribute("href", "/agentes/Z58871S");
    expect(await cambios()).toEqual([
      {
        peticion: "POST /api/v1/agentes-manuales",
        cuerpo: {
          actividad: { anio: 2026, numero: 2 },
          tip: "z-58871-s",
          apellidos: "garcía peña",
          nombre: "ana",
          empleo: "GC",
          unidad: "NUS",
          sesiones: [{ practica: "TIRO", fecha: "2026-10-01" }],
        },
      },
    ]);
    expect(screen.getByLabelText("TIP")).toHaveValue("");
    expect(screen.getByLabelText("Apellidos")).toHaveValue("");
    expect(screen.getByRole("checkbox", { name: "Tiro" })).not.toBeChecked();
  });

  it("si el TIP ya es de un Agente, lo dice con un enlace a su ficha", async () => {
    stub({
      status: 409,
      body: {
        statusCode: 409,
        motivo: "AGENTE_EXISTE",
        message: "Ya existe: GARCÍA PEÑA, ANA",
        agente: { tip: "Z58871S", apellidos: "GARCÍA PEÑA", nombre: "ANA" },
      },
    });
    await abrir();
    rellenar();
    guardar();

    expect(await screen.findByText("Ya existe: GARCÍA PEÑA, ANA")).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver su ficha" })).toHaveAttribute(
      "href",
      "/agentes/Z58871S",
    );
  });

  it("si el TIP es de un Agente borrado, lo explica y ofrece recuperarlo", async () => {
    stub({
      status: 409,
      body: {
        statusCode: 409,
        motivo: "AGENTE_BORRADO",
        message: "Ese TIP es de un Agente borrado: RUIZ MORA, EVA",
        agente: { tip: "Z58871S", apellidos: "RUIZ MORA", nombre: "EVA" },
      },
    });
    await abrir();
    rellenar();
    guardar();

    expect(
      await screen.findByText(/Ese TIP es de un Agente borrado: RUIZ MORA, EVA/),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Recuperarlo en Agentes borrados" })).toHaveAttribute(
      "href",
      "/unidades",
    );
    expect(screen.queryByRole("link", { name: "Ver su ficha" })).toBeNull();
  });

  it("si el TIP es el erróneo de una Equivalencia de TIP, enlaza a la ficha del correcto", async () => {
    stub({
      status: 409,
      body: {
        statusCode: 409,
        motivo: "TIP_ERRONEO",
        message: "Ese TIP es el erróneo de E70003C",
        agente: { tip: "E70003C", apellidos: "GARCÍA PEÑA", nombre: "ANA" },
        tipCorrecto: "E70003C",
      },
    });
    await abrir();
    rellenar();
    guardar();

    expect(await screen.findByText(/Ese TIP es el erróneo de E70003C/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver su ficha" })).toHaveAttribute(
      "href",
      "/agentes/E70003C",
    );
  });

  it("si otro Agente se llama igual, pregunta «¿Es otra persona?» y al confirmar lo crea", async () => {
    stub({
      status: 409,
      body: {
        statusCode: 409,
        motivo: "MISMO_NOMBRE",
        message: "Ya hay un Agente llamado GARCÍA PEÑA, ANA con el TIP X12345Y. ¿Es otra persona?",
        agente: { tip: "X12345Y", apellidos: "GARCÍA PEÑA", nombre: "ANA" },
      },
    });
    await abrir();
    rellenar();
    guardar();

    const aviso = await screen.findByRole("alert");
    expect(aviso).toHaveTextContent(
      "Ya hay un Agente llamado GARCÍA PEÑA, ANA con el TIP X12345Y. ¿Es otra persona?",
    );
    expect(within(aviso).getByRole("link", { name: "Ver su ficha" })).toHaveAttribute(
      "href",
      "/agentes/X12345Y",
    );
    const primera = await cambios();
    expect(primera).toHaveLength(1);
    expect(primera[0]!.cuerpo).not.toHaveProperty("esOtraPersona");

    stub({ status: 201, body: FICHA });
    fireEvent.click(within(aviso).getByRole("button", { name: "Es otra persona" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Agente creado");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(await cambios()).toEqual([
      {
        peticion: "POST /api/v1/agentes-manuales",
        cuerpo: expect.objectContaining({ tip: "z-58871-s", esOtraPersona: true }),
      },
    ]);
  });

  it("enseña el error de una fecha junto a su Práctica", async () => {
    stub({
      status: 400,
      body: {
        statusCode: 400,
        campo: "TIRO",
        message:
          "La fecha 05/06/2026 no está en la 2ª Actividad 2026 (del 01/09/2026 al 31/01/2027)",
      },
    });
    await abrir();
    rellenar();
    guardar();

    const error = await screen.findByText(/no está en la 2ª Actividad 2026/);
    expect(screen.getByLabelText("Fecha del Tiro")).toHaveAccessibleDescription(
      error.textContent ?? "",
    );
  });
});
