import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute, stubApi } from "./render-route";

describe("Exportar Excel completo", () => {
  it("descarga desde el inicio el Excel con el estado actual", async () => {
    stubApi({ "/health": { body: { status: "ok", database: "up" } } });
    renderRoute("/");

    const enlace = await screen.findByRole("link", { name: "Exportar Excel completo" });
    expect(enlace).toHaveAttribute("download");
    expect(new URL(enlace.getAttribute("href") ?? "", "http://x").pathname).toBe(
      "/api/v1/excel-completo.xlsx",
    );
  });
});
