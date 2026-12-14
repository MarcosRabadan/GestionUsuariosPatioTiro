import { validateEnv } from "../../../src/env.validation";

const valid = { DATABASE_URL: "file:../data/patio-tiro.db" };

describe("validateEnv", () => {
  it("acepta un entorno mínimo y rellena los valores por defecto", () => {
    const env = validateEnv(valid);
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe("development");
  });

  it("rechaza una base de datos que no es un archivo SQLite", () => {
    expect(() => validateEnv({ DATABASE_URL: "postgresql://localhost:5432/app" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("rechaza un entorno sin DATABASE_URL", () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });
});
