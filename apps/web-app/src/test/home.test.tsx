import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute, stubApi } from "./render-route";

describe("inicio", () => {
  it("ofrece importar el Excel con un botón y no avisa de nada si el backend responde", async () => {
    stubApi({ "/health": { body: { status: "ok", database: "up" } } });
    renderRoute("/");
    expect(
      await screen.findByRole("button", { name: "Importar Excel del mes" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(screen.queryByRole("link", { name: /entrar|registro|crear cuenta/i })).toBeNull();
  });

  it("avisa cuando no puede conectar con el backend", async () => {
    stubApi({ "/health": { status: 500, body: { message: "error" } } });
    renderRoute("/");
    expect(await screen.findByText(/No se puede conectar con el backend/)).toBeInTheDocument();
  });
});
