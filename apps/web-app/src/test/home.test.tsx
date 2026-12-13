import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute, stubApi } from "./render-route";

describe("inicio", () => {
  it("dice que todo funciona cuando el backend llega a la base de datos", async () => {
    stubApi({ "/health": { body: { status: "ok", database: "up" } } });
    renderRoute("/");
    expect(await screen.findByText("Backend y base de datos funcionando")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Entrar" })).toBeInTheDocument();
  });

  it("avisa cuando no puede conectar con el backend", async () => {
    stubApi({ "/health": { status: 500, body: { message: "error" } } });
    renderRoute("/");
    expect(await screen.findByText("No se puede conectar con el backend")).toBeInTheDocument();
  });
});
