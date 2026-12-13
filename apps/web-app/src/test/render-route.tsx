import { client } from "@patio-tiro/api-types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { vi } from "vitest";
import { routes } from "../routes/routes";

/** Respuestas falsas del backend, por ruta (sin el prefijo /api/v1). */
export function stubApi(responses: Record<string, { status?: number; body: unknown }>): void {
  // El cliente generado guarda su propio fetch: se le inyecta el doble directamente.
  const fakeFetch = vi.fn(async (input: Request | string | URL) => {
    const url = input instanceof Request ? input.url : input.toString();
    const path = new URL(url).pathname.replace(/^\/api\/v1/, "");
    const response = responses[path] ?? { status: 404, body: { message: "Not found" } };
    return new Response(JSON.stringify(response.body), {
      status: response.status ?? 200,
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
