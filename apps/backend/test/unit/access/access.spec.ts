import { decideAccess } from "../../../src/access/access";

describe("decideAccess", () => {
  it("deniega una ruta que no declara acceso", () => {
    expect(decideAccess(undefined)).toBe("forbidden");
  });

  it("deja pasar en una ruta pública", () => {
    expect(decideAccess("public")).toBe("allow");
  });
});
