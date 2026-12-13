import { validateEnv } from "../../../src/env.validation";

const valid = {
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5435/app",
  JWT_SECRET: "x".repeat(32),
};

describe("validateEnv", () => {
  it("acepta un entorno mínimo y rellena los valores por defecto", () => {
    const env = validateEnv(valid);
    expect(env.PORT).toBe(4000);
    expect(env.JWT_EXPIRES_IN).toBe("8h");
  });

  it("rechaza una clave JWT corta", () => {
    expect(() => validateEnv({ ...valid, JWT_SECRET: "corta" })).toThrow(/JWT_SECRET/);
  });

  it("rechaza un entorno sin DATABASE_URL", () => {
    expect(() => validateEnv({ JWT_SECRET: valid.JWT_SECRET })).toThrow(/DATABASE_URL/);
  });
});
