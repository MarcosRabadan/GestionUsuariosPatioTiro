import { client } from "@patio-tiro/api-types";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, type Mock } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const SSM = { codigo: "SSM", nombre: "SSM", burocratica: false };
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
        { id: 2, fecha: "2026-11-20", practica: "PATIO", unidad: SSM, origen: "MANUAL" },
      ],
    },
  ],
  datosEditados: [],
  sesionesEliminadas: [{ id: 7, fecha: "2026-10-02", practica: "PATIO", unidad: NUS }],
  convocadoAExtensible: [],
};

const cifra = { excel: null, corregido: null, valor: null };
const UNIDADES = [NUS, SSM].map((u) => ({
  ...u,
  codigoCuadrante: null,
  catalogo: cifra,
  presentes: cifra,
}));

function stub(respuestas: Record<string, { status?: number; body: unknown }> = {}) {
  stubApi({ [AGENTE]: { body: FICHA }, "/unidades": { body: UNIDADES }, ...respuestas });
}

/** Peticiones que cambian algo, con su cuerpo: `POST /api/v1/agentes/Z58871S/sesiones`. */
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

async function abrirFicha() {
  renderRoute(AGENTE);
  return screen.findByRole("region", { name: "2ª Actividad 2026" });
}

describe("ficha de Agente: corregir Sesiones", () => {
  it("marca las Sesiones manuales", async () => {
    stub();
    const actividad = await abrirFicha();
    const [excel, manual] = within(actividad).getAllByRole("row").slice(1);
    expect(within(manual!).getByText("manual")).toBeInTheDocument();
    expect(within(excel!).queryByText("manual")).not.toBeInTheDocument();
  });

  it("eliminar pide confirmación antes de llamar a la API", async () => {
    stub({ [`${AGENTE}/sesiones/1`]: { status: 204, body: null } });
    await abrirFicha();

    fireEvent.click(
      screen.getByRole("button", { name: "Eliminar la Sesión de Tiro del 05/10/2026" }),
    );
    let dialogo = screen.getByRole("dialog", { name: "¿Eliminar la Sesión?" });
    expect(dialogo).toHaveTextContent("Tiro del 05/10/2026");
    fireEvent.click(within(dialogo).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await cambios()).toEqual([]);

    fireEvent.click(
      screen.getByRole("button", { name: "Eliminar la Sesión de Tiro del 05/10/2026" }),
    );
    dialogo = screen.getByRole("dialog", { name: "¿Eliminar la Sesión?" });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Eliminar" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await cambios()).toEqual([
      { peticion: "DELETE /api/v1/agentes/Z58871S/sesiones/1", cuerpo: null },
    ]);
  });

  it("enseña las Sesiones eliminadas y permite recuperarlas", async () => {
    stub({ [`${AGENTE}/sesiones-eliminadas/7/recuperar`]: { status: 204, body: null } });
    await abrirFicha();

    const eliminadas = screen.getByRole("region", { name: "Sesiones eliminadas" });
    expect(eliminadas).toHaveTextContent("02/10/2026");
    fireEvent.click(
      within(eliminadas).getByRole("button", {
        name: "Recuperar la Sesión de Patio del 02/10/2026",
      }),
    );

    await waitFor(async () =>
      expect(await cambios()).toEqual([
        { peticion: "POST /api/v1/agentes/Z58871S/sesiones-eliminadas/7/recuperar", cuerpo: null },
      ]),
    );
  });

  it("añade una Sesión manual con Práctica, fecha y Unidad", async () => {
    const creada = { id: 9, fecha: "2026-11-06", practica: "PATIO", unidad: SSM, origen: "MANUAL" };
    stub({ [`${AGENTE}/sesiones`]: { status: 201, body: creada } });
    await abrirFicha();

    fireEvent.click(screen.getByRole("button", { name: "Añadir Sesión" }));
    const dialogo = screen.getByRole("dialog", { name: "Añadir Sesión" });
    fireEvent.change(within(dialogo).getByLabelText("Práctica"), { target: { value: "PATIO" } });
    fireEvent.change(within(dialogo).getByLabelText("Fecha"), { target: { value: "2026-11-06" } });
    const unidad = within(dialogo).getByLabelText("Unidad");
    await within(unidad).findByRole("option", { name: "SSM" });
    fireEvent.change(unidad, { target: { value: "SSM" } });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Añadir" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await cambios()).toEqual([
      {
        peticion: "POST /api/v1/agentes/Z58871S/sesiones",
        cuerpo: { practica: "PATIO", fecha: "2026-11-06", unidad: "SSM" },
      },
    ]);
  });

  it("si la fecha no cae en ninguna Actividad, enseña el mensaje y no cierra", async () => {
    const mensaje =
      "La fecha 10/08/2026 no está en ninguna Actividad: en julio y agosto no hay Actividad";
    stub({ [`${AGENTE}/sesiones`]: { status: 400, body: { message: mensaje } } });
    await abrirFicha();

    fireEvent.click(screen.getByRole("button", { name: "Añadir Sesión" }));
    const dialogo = screen.getByRole("dialog", { name: "Añadir Sesión" });
    fireEvent.change(within(dialogo).getByLabelText("Fecha"), { target: { value: "2026-08-10" } });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Añadir" }));

    expect(await within(dialogo).findByRole("alert")).toHaveTextContent(mensaje);
    expect(screen.getByRole("dialog", { name: "Añadir Sesión" })).toBeInTheDocument();
  });

  it("modificar una Sesión del Excel avisa de que pasa a ser manual", async () => {
    const corregida = {
      id: 10,
      fecha: "2026-10-06",
      practica: "TIRO",
      unidad: NUS,
      origen: "MANUAL",
    };
    stub({ [`${AGENTE}/sesiones/1`]: { body: corregida } });
    await abrirFicha();

    fireEvent.click(
      screen.getByRole("button", { name: "Modificar la Sesión de Tiro del 05/10/2026" }),
    );
    const dialogo = screen.getByRole("dialog", { name: "Modificar la Sesión" });
    expect(dialogo).toHaveTextContent(/se elimina la original.*Sesión manual/);
    const fecha = within(dialogo).getByLabelText("Fecha");
    expect(fecha).toHaveValue("2026-10-05");
    await within(within(dialogo).getByLabelText("Unidad")).findByRole("option", { name: "SSM" });
    fireEvent.change(fecha, { target: { value: "2026-10-06" } });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(await cambios()).toEqual([
      {
        peticion: "PUT /api/v1/agentes/Z58871S/sesiones/1",
        cuerpo: { practica: "TIRO", fecha: "2026-10-06", unidad: "NUS" },
      },
    ]);
  });

  it("modificar una Sesión manual no avisa de nada", async () => {
    stub();
    await abrirFicha();
    fireEvent.click(
      screen.getByRole("button", { name: "Modificar la Sesión de Patio del 20/11/2026" }),
    );
    const dialogo = screen.getByRole("dialog", { name: "Modificar la Sesión" });
    expect(dialogo).not.toHaveTextContent(/se elimina la original/);
    fireEvent.keyDown(dialogo, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
