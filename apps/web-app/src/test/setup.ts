import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import "../services/api/client";

// jsdom trae su propio AbortSignal y el Request de Node lo rechaza.
// En los tests el Request se crea sin signal: no se cancela nada, y todo lo demás es real.
class TestRequest extends Request {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    const { signal: _signal, ...rest } = init ?? {};
    super(input, rest);
  }
}
globalThis.Request = TestRequest;

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});
