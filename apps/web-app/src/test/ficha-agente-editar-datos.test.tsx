import { client } from "@patio-tiro/api-types";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, type Mock } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const AGENTE = "/agentes/Z58871S";

const FICHA = {
  tip: "Z58871S",
  apellidos: "GARCÍA PEÑA",
  nombre: "ANA",
  empleo: "CABO 1º",
  unidad: NUS,
  actividades: [],
  datosEditados: [] as { campo: string; excel: string }[],
  sesionesEliminadas: [],
  convocadoAExtensible: [],
};

const EDITADA = {
  ...FICHA,
  datosEditados: [{ campo: "apellidos", excel: "GARCIA PENA" }],
};

/** Peticiones que cambian algo, con su cuerpo: `PATCH /api/v1/agentes/Z58871S`. */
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
  await screen.findByRole("heading", { name: /GARCÍA PEÑA, ANA/ });
}

describe("ficha de Agente: Editar datos", () => {
  it("edita apellidos, nombre y Empleo, pero no el TIP, y guarda con Guardar", async () => {
    stubApi({ [AGENTE]: { body: FICHA } });
    await abrirFicha();

    fireEvent.click(screen.getByRole("button", { name: "Editar datos" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar datos" });
    expect(within(dialogo).getByLabelText("Apellidos")).toHaveValue("GARCÍA PEÑA");
    expect(within(dialogo).getByLabelText("Nombre")).toHaveValue("ANA");
    expect(within(dialogo).getByLabelText("Empleo")).toHaveValue("CABO 1º");
    expect(within(dialogo).queryByLabelText("TIP")).not.toBeInTheDocument();

    fireEvent.change(within(dialogo).getByLabelText("Nombre"), {
      target: { value: " ana maría " },
    });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    await waitFor(async () =>
      expect(await cambios()).toEqual([
        {
          peticion: `PATCH /api/v1${AGENTE}`,
          // Solo lo cambiado: lo que no se toca no queda «editado».
          cuerpo: { nombre: "ANA MARÍA" },
        },
      ]),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Editar datos" })).not.toBeInTheDocument(),
    );
  });

  it("Guardar sin cambiar nada no corrige ningún dato", async () => {
    stubApi({ [AGENTE]: { body: { ...FICHA, apellidos: "García Peña" } } });
    renderRoute(AGENTE);
    await screen.findByRole("heading", { name: /García Peña, ANA/ });

    fireEvent.click(screen.getByRole("button", { name: "Editar datos" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar datos" });
    fireEvent.click(within(dialogo).getByRole("button", { name: "Guardar" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Editar datos" })).not.toBeInTheDocument(),
    );
    expect(await cambios()).toEqual([]);
  });

  it("no deja guardar apellidos o nombre vacíos", async () => {
    stubApi({ [AGENTE]: { body: FICHA } });
    await abrirFicha();

    fireEvent.click(screen.getByRole("button", { name: "Editar datos" }));
    const dialogo = await screen.findByRole("dialog", { name: "Editar datos" });
    fireEvent.change(within(dialogo).getByLabelText("Apellidos"), { target: { value: "  " } });

    expect(within(dialogo).getByText("Los apellidos no pueden quedar vacíos.")).toBeInTheDocument();
    expect(within(dialogo).getByRole("button", { name: "Guardar" })).toBeDisabled();
  });

  it("marca el campo corregido como editado, enseña el valor del Excel y deja volver a él", async () => {
    stubApi({
      [AGENTE]: { body: EDITADA },
      [`${AGENTE}/correcciones/apellidos`]: { body: FICHA },
    });
    await abrirFicha();

    const editados = screen.getByRole("region", { name: "Datos corregidos a mano" });
    expect(within(editados).getByText("Apellidos")).toBeInTheDocument();
    expect(within(editados).getByText("editado")).toBeInTheDocument();
    expect(within(editados).getByText("Excel: GARCIA PENA")).toBeInTheDocument();

    fireEvent.click(
      within(editados).getByRole("button", { name: "Volver al valor del Excel en los apellidos" }),
    );
    await waitFor(async () =>
      expect(await cambios()).toEqual([
        { peticion: `DELETE /api/v1${AGENTE}/correcciones/apellidos`, cuerpo: null },
      ]),
    );
  });

  it("sin datos corregidos no enseña ninguno", async () => {
    stubApi({ [AGENTE]: { body: FICHA } });
    await abrirFicha();
    expect(screen.queryByRole("region", { name: "Datos corregidos a mano" })).toBeNull();
    expect(screen.queryByText("editado")).toBeNull();
  });

  it("avisa de que un TIP mal escrito se corrige con una Equivalencia de TIP", async () => {
    stubApi({ [AGENTE]: { body: FICHA } });
    await abrirFicha();

    expect(screen.getByText(/¿El TIP está mal\?/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Crea una Equivalencia de TIP" })).toHaveAttribute(
      "href",
      "/equivalencias",
    );
  });
});
