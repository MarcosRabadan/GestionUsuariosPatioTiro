import { AUTH_ATTEMPTS } from "../../../src/throttling/throttle-policies";

// Fija los límites: si este test falla, alguien cambió una política de seguridad.
describe("políticas de límites", () => {
  it("registro e inicio de sesión: 5 intentos cada 15 minutos", () => {
    expect(AUTH_ATTEMPTS).toEqual({ limit: 5, ttl: 15 * 60 * 1000 });
  });
});
