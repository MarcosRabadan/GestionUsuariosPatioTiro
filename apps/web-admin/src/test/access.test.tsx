import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { tokenStore } from "../features/session";
import { renderRoute, stubApi } from "./render-route";

const admin = { id: "a1", email: "admin@example.com", name: "Admin", role: "Admin", createdAt: "" };
const user = { id: "u1", email: "ana@example.com", name: "Ana", role: "User", createdAt: "" };

describe("acceso al backoffice", () => {
  it("sin sesión, manda al login", async () => {
    tokenStore.set(null);
    stubApi({});
    renderRoute("/");
    expect(await screen.findByRole("heading", { name: "Backoffice" })).toBeInTheDocument();
  });

  it("con sesión de User, no deja pasar", async () => {
    tokenStore.set("token");
    stubApi({ "/me": { body: user } });
    renderRoute("/");
    expect(await screen.findByText("Sin permiso")).toBeInTheDocument();
  });

  it("con sesión de Admin, muestra la lista de usuarios", async () => {
    tokenStore.set("token");
    stubApi({ "/me": { body: admin }, "/users": { body: [admin, user] } });
    renderRoute("/");
    expect(await screen.findByText("ana@example.com")).toBeInTheDocument();
  });
});
