import { client } from "@patio-tiro/api-types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { vi } from "vitest";
import { routes } from "../routes/routes";

/** Ruta sin el prefijo /api/v1 y con los parámetros ordenados: `/a?x=1&y=2`. */
function claveDeRuta(path: string, search: URLSearchParams): string {
  const params = new URLSearchParams([...search.entries()].sort(([a], [b]) => a.localeCompare(b)));
  const query = params.toString();
  return path.replace(/^\/api\/v1/, "") + (query ? `?${query}` : "");
}

/**
 * Respuestas falsas del backend, por ruta (sin el prefijo /api/v1). Una clave con parámetros
 * (`/ruta?a=1`) solo responde a esos parámetros; una sin ellos, a cualquiera.
 */
export function stubApi(responses: Record<string, { status?: number; body: unknown }>): void {
  const porClave = new Map(
    Object.entries(responses).map(([clave, respuesta]) => {
      const url = new URL(clave, "http://stub");
      return [claveDeRuta(url.pathname, url.searchParams), respuesta] as const;
    }),
  );
  // El cliente generado guarda su propio fetch: se le inyecta el doble directamente.
  const fakeFetch = vi.fn(async (input: Request | string | URL) => {
    const url = input instanceof Request ? input.url : input.toString();
    const { pathname, searchParams } = new URL(url);
    const response = porClave.get(claveDeRuta(pathname, searchParams)) ??
      porClave.get(claveDeRuta(pathname, new URLSearchParams())) ?? {
        status: 404,
        body: { message: "Not found" },
      };
    const status = response.status ?? 200;
    // Una respuesta 204 no puede llevar cuerpo.
    return new Response(status === 204 ? null : JSON.stringify(response.body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  });
  client.setConfig({ fetch: fakeFetch });
}

/** Pinta la app entera en una ruta, como la vería la persona. */
export function renderRoute(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}
