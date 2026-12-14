import { periodoDeActividad } from "../../../src/actividades/calendario";
import { bajaAfectaActividad, deBajaEnActividad } from "../../../src/bajas/baja";

const PRIMERA_2026 = { anio: 2026, numero: 1 } as const;
const SEGUNDA_2026 = { anio: 2026, numero: 2 } as const;

describe("Baja y Actividades", () => {
  it("el periodo de la 2ª Actividad acaba en enero del año siguiente", () => {
    expect(periodoDeActividad(PRIMERA_2026)).toEqual({ desde: "2026-02-01", hasta: "2026-06-30" });
    expect(periodoDeActividad(SEGUNDA_2026)).toEqual({ desde: "2026-09-01", hasta: "2027-01-31" });
  });

  it("una Baja afecta a las Actividades con las que se solapa, y no a las demás", () => {
    const baja = { desde: "2026-10-01", hasta: "2026-11-15" };
    expect(bajaAfectaActividad(baja, SEGUNDA_2026)).toBe(true);
    expect(bajaAfectaActividad(baja, PRIMERA_2026)).toBe(false);
  });

  it("basta con un día de solape, contando los dos extremos", () => {
    expect(bajaAfectaActividad({ desde: "2026-06-30", hasta: "2026-08-31" }, PRIMERA_2026)).toBe(
      true,
    );
    expect(bajaAfectaActividad({ desde: "2025-12-01", hasta: "2026-02-01" }, PRIMERA_2026)).toBe(
      true,
    );
    expect(bajaAfectaActividad({ desde: "2027-01-31", hasta: null }, SEGUNDA_2026)).toBe(true);
    // Julio y agosto no son de ninguna Actividad.
    expect(bajaAfectaActividad({ desde: "2026-07-01", hasta: "2026-08-31" }, PRIMERA_2026)).toBe(
      false,
    );
    expect(bajaAfectaActividad({ desde: "2026-07-01", hasta: "2026-08-31" }, SEGUNDA_2026)).toBe(
      false,
    );
  });

  it("una Baja sin fecha hasta afecta a todas las Actividades desde que empieza", () => {
    const baja = { desde: "2026-05-10", hasta: null };
    expect(bajaAfectaActividad(baja, { anio: 2025, numero: 2 })).toBe(false);
    expect(bajaAfectaActividad(baja, PRIMERA_2026)).toBe(true);
    expect(bajaAfectaActividad(baja, SEGUNDA_2026)).toBe(true);
    expect(bajaAfectaActividad(baja, { anio: 2030, numero: 1 })).toBe(true);
  });

  it("un Agente está de baja en una Actividad si alguna de sus Bajas la afecta", () => {
    const bajas = [
      { desde: "2025-03-01", hasta: "2025-03-31" },
      { desde: "2026-12-01", hasta: null },
    ];
    expect(deBajaEnActividad(bajas, SEGUNDA_2026)).toBe(true);
    expect(deBajaEnActividad(bajas, PRIMERA_2026)).toBe(false);
    expect(deBajaEnActividad([], SEGUNDA_2026)).toBe(false);
  });
});
