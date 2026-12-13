import { decideAccess } from "../../../src/auth/access";
import type { SessionUser } from "../../../src/auth/types";

const user: SessionUser = { id: "u1", email: "user@example.com", role: "User" };
const admin: SessionUser = { id: "a1", email: "admin@example.com", role: "Admin" };

describe("decideAccess", () => {
  it("deniega una ruta que no declara acceso, aunque haya sesión de Admin", () => {
    expect(decideAccess(undefined, undefined)).toBe("forbidden");
    expect(decideAccess(undefined, admin)).toBe("forbidden");
  });

  it("deja pasar a cualquiera en una ruta pública", () => {
    expect(decideAccess("public", undefined)).toBe("allow");
    expect(decideAccess("public", user)).toBe("allow");
  });

  it("pide sesión en una ruta autenticada", () => {
    expect(decideAccess("authenticated", undefined)).toBe("unauthenticated");
    expect(decideAccess("authenticated", user)).toBe("allow");
  });

  it("solo deja pasar a Admin en una ruta de Admin", () => {
    expect(decideAccess("admin", undefined)).toBe("unauthenticated");
    expect(decideAccess("admin", user)).toBe("forbidden");
    expect(decideAccess("admin", admin)).toBe("allow");
  });
});
