import { client } from "@patio-tiro/api-types";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, type Mock } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
function cifra(excel: number | null, corregido: number | null = null) {
  return { excel, corregido, vale: corregido ?? excel, editado: corregido !== null };
}

const NUS = {
  codigo: "NUS",
  nombre: "NUS",
  burocratica: false,
  codigoCuadrante: "5082",
  catalogo: cifra(94),
  presentes: cifra(76, 70),
};

const CINOLOGICO = {
  codigo: "CINOLOGICO",
  nombre: "Cinológico",
  burocratica: false,
  codigoCuadrante: null,
  catalogo: cifra(null),
  presentes: cifra(null),
};

/** Peticiones que ha recibido el backend falso: método, ruta y cuerpo. */
async function peticiones(): Promise<{ method: string; path: string; body: string }[]> {
  const fetch = client.getConfig().fetch as unknown as Mock<(input: Request) => Promise<Response>>;
  return Promise.all(
    fetch.mock.calls.map(async ([request]) => ({
      method: request.method,
      path: new URL(request.url).pathname.replace(/^\/api\/v1/, ""),
      body: await request.clone().text(),
    })),
  );
}

async function filaDe(nombre: string) {
  const celda = await screen.findByRole("rowheader", { name: nombre });
  return celda.closest("tr") as HTMLElement;
}

describe("página Unidades", () => {
  it("está en la barra de navegación", async () => {
    stubApi({ "/actividades": { body: [] } });
    renderRoute("/");
    expect(await screen.findByRole("link", { name: "Unidades" })).toHaveAttribute(
      "href",
      "/unidades",
    );
  });

  it("enseña Unidad, código, Catálogo y Presentes, con la marca «editado»", async () => {
    stubApi({ "/unidades": { body: [CINOLOGICO, NUS] } });
    renderRoute("/unidades");

    const nus = await filaDe("NUS");
    expect(within(nus).getByRole("cell", { name: "5082" })).toBeInTheDocument();
    expect(within(nus).getByLabelText("Catálogo de NUS")).toHaveValue(94);
    expect(within(nus).getByLabelText("Presentes de NUS")).toHaveValue(70);
    expect(within(nus).getAllByText("editado")).toHaveLength(1);
    expect(within(nus).getByText(/Excel: 76/)).toBeInTheDocument();

    const cino = await filaDe("Cinológico");
    expect(within(cino).getByLabelText("Catálogo de Cinológico")).toHaveValue(null);
    expect(within(cino).queryByText("editado")).not.toBeInTheDocument();
  });

  it("corrige una cifra en línea", async () => {
    stubApi({
      "/unidades": { body: [NUS] },
      "/unidades/NUS": { body: { ...NUS, catalogo: cifra(94, 90) } },
    });
    renderRoute("/unidades");

    const nus = await filaDe("NUS");
    fireEvent.change(within(nus).getByLabelText("Catálogo de NUS"), { target: { value: "90" } });
    fireEvent.click(within(nus).getByRole("button", { name: "Guardar el Catálogo de NUS" }));

    await waitFor(async () =>
      expect(await peticiones()).toContainEqual({
        method: "PATCH",
        path: "/unidades/NUS",
        body: JSON.stringify({ catalogo: 90 }),
      }),
    );
  });

  it("no deja guardar una cifra vacía", async () => {
    stubApi({ "/unidades": { body: [NUS] } });
    renderRoute("/unidades");

    const nus = await filaDe("NUS");
    fireEvent.change(within(nus).getByLabelText("Catálogo de NUS"), { target: { value: "" } });
    expect(
      within(nus).queryByRole("button", { name: "Guardar el Catálogo de NUS" }),
    ).not.toBeInTheDocument();
  });

  it("vuelve al valor del Excel", async () => {
    stubApi({
      "/unidades": { body: [NUS] },
      "/unidades/NUS/correcciones/presentes": { body: { ...NUS, presentes: cifra(76) } },
    });
    renderRoute("/unidades");

    const nus = await filaDe("NUS");
    fireEvent.click(
      within(nus).getByRole("button", {
        name: "Volver al valor del Excel en los Presentes de NUS",
      }),
    );

    await waitFor(async () =>
      expect(await peticiones()).toContainEqual(
        expect.objectContaining({ method: "DELETE", path: "/unidades/NUS/correcciones/presentes" }),
      ),
    );
  });

  it("avisa si no hay Unidades", async () => {
    stubApi({ "/unidades": { body: [] } });
    renderRoute("/unidades");
    expect(await screen.findByText(/Todavía no hay Unidades/)).toBeInTheDocument();
  });
});
