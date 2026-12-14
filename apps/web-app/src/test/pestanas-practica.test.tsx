import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute, stubApi } from "./render-route";

// Datos inventados.
const NUS = { codigo: "NUS", nombre: "NUS", burocratica: false };
const SEGUNDA_2026 = { anio: 2026, numero: 2, nombre: "2ª Actividad 2026" };
const ESTADO = "/actividades/2026/2/estado";

function agente(
  tip: string,
  apellidos: string,
  hechas: { tiro?: string; patio?: string; extensible?: string },
) {
  const tiro = hechas.tiro ?? null;
  const patio = hechas.patio ?? null;
  const faltan = [!tiro && "TIRO", !patio && "PATIO"].filter(Boolean);
  return {
    tip,
    apellidos,
    nombre: "ANA",
    empleo: "GC",
    unidad: NUS,
    tiro,
    patio,
    extensible: hechas.extensible ?? null,
    faltan,
    cumple: faltan.length === 0,
    deBaja: false,
    convocatorias: [],
    convocadoAExtensible: [],
  };
}

const SOLO_TIRO = agente("Z58871S", "SOLA TIRO", { tiro: "2026-10-01" });
const SOLO_PATIO = agente("C22222C", "SOLA PATIO", { patio: "2026-10-02" });
const LAS_TRES = agente("D88090A", "TODAS TRES", {
  tiro: "2026-10-01",
  patio: "2026-10-02",
  extensible: "2026-10-09",
});

function estado(...agentes: ReturnType<typeof agente>[]) {
  return {
    body: {
      actividad: SEGUNDA_2026,
      unidades: [NUS],
      totales: [],
      agentes,
      total: agentes.length,
      pagina: 1,
      porPagina: 50,
    },
  };
}

const nombres = () => screen.queryAllByRole("link", { name: /, ANA$/ }).map((a) => a.textContent);

describe("Pestañas Tiro, Patio y Extensible", () => {
  it("cada pestaña enseña solo a quien ha hecho esa Práctica", async () => {
    stubApi({
      "/actividades": { body: [SEGUNDA_2026] },
      [ESTADO]: estado(SOLO_TIRO, SOLO_PATIO, LAS_TRES),
      [`${ESTADO}?hecha=TIRO`]: estado(SOLO_TIRO, LAS_TRES),
      [`${ESTADO}?hecha=PATIO`]: estado(SOLO_PATIO, LAS_TRES),
      [`${ESTADO}?hecha=EXTENSIBLE`]: estado(LAS_TRES),
    });
    renderRoute("/");
    await screen.findByRole("link", { name: "SOLA TIRO, ANA" });
    expect(screen.getByRole("tab", { name: "Todos" })).toHaveAttribute("aria-selected", "true");

    fireEvent.click(screen.getByRole("tab", { name: "Tiro" }));
    await waitFor(() => expect(nombres()).toEqual(["SOLA TIRO, ANA", "TODAS TRES, ANA"]));
    expect(screen.getByRole("tab", { name: "Tiro" })).toHaveAttribute("aria-selected", "true");

    fireEvent.click(screen.getByRole("tab", { name: "Patio" }));
    await waitFor(() => expect(nombres()).toEqual(["SOLA PATIO, ANA", "TODAS TRES, ANA"]));

    fireEvent.click(screen.getByRole("tab", { name: "Extensible" }));
    await waitFor(() => expect(nombres()).toEqual(["TODAS TRES, ANA"]));
    expect(screen.getByRole("img", { name: "Extensible hecho el 09/10/2026" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Todos" }));
    await waitFor(() => expect(nombres()).toHaveLength(3));
  });

  it("el Extensible del Anexo, sin día, se ve con el mes", async () => {
    const DEL_ANEXO = agente("L11111L", "DEL ANEXO", { extensible: "2026-12" });
    stubApi({
      "/actividades": { body: [SEGUNDA_2026] },
      [ESTADO]: estado(DEL_ANEXO),
      [`${ESTADO}?hecha=EXTENSIBLE`]: estado(DEL_ANEXO),
    });
    renderRoute("/");
    await screen.findByRole("link", { name: "DEL ANEXO, ANA" });

    fireEvent.click(screen.getByRole("tab", { name: "Extensible" }));
    expect(
      await screen.findByRole("img", { name: "Extensible hecho en diciembre 2026" }),
    ).toBeInTheDocument();
  });

  it("avisa si nadie ha hecho la Práctica", async () => {
    stubApi({
      "/actividades": { body: [SEGUNDA_2026] },
      [ESTADO]: estado(SOLO_TIRO),
      [`${ESTADO}?hecha=EXTENSIBLE`]: estado(),
    });
    renderRoute("/");
    await screen.findByRole("link", { name: "SOLA TIRO, ANA" });

    fireEvent.click(screen.getByRole("tab", { name: "Extensible" }));
    expect(
      await screen.findByText("Nadie ha hecho Extensible en esta Actividad."),
    ).toBeInTheDocument();
  });
});
