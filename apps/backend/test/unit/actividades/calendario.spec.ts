import {
  actividadDeFecha,
  actividadesElegibles,
  compararActividades,
  nombreDeActividad,
} from "../../../src/actividades/calendario";

describe("calendario de Actividades", () => {
  it("de febrero a junio es la 1ª Actividad del año", () => {
    expect(actividadDeFecha("2026-02-01")).toEqual({ anio: 2026, numero: 1 });
    expect(actividadDeFecha("2026-06-30")).toEqual({ anio: 2026, numero: 1 });
  });

  it("de septiembre a diciembre es la 2ª Actividad del año", () => {
    expect(actividadDeFecha("2026-09-01")).toEqual({ anio: 2026, numero: 2 });
    expect(actividadDeFecha("2026-12-31")).toEqual({ anio: 2026, numero: 2 });
  });

  it("enero pertenece a la 2ª Actividad del año anterior", () => {
    expect(actividadDeFecha("2027-01-15")).toEqual({ anio: 2026, numero: 2 });
  });

  it("julio y agosto no tienen Actividad", () => {
    expect(actividadDeFecha("2026-07-10")).toBeNull();
    expect(actividadDeFecha("2026-08-31")).toBeNull();
  });

  it("nombra la Actividad como la persona la conoce", () => {
    expect(nombreDeActividad({ anio: 2026, numero: 2 })).toBe("2ª Actividad 2026");
    expect(nombreDeActividad({ anio: 2026, numero: 1 })).toBe("1ª Actividad 2026");
  });

  it("ordena de la más reciente a la más antigua", () => {
    const actividades = [
      { anio: 2025, numero: 2 as const },
      { anio: 2026, numero: 1 as const },
      { anio: 2026, numero: 2 as const },
    ];
    expect([...actividades].sort(compararActividades)).toEqual([
      { anio: 2026, numero: 2 },
      { anio: 2026, numero: 1 },
      { anio: 2025, numero: 2 },
    ]);
  });

  describe("Actividades elegibles para el alta de un Agente manual", () => {
    const nombres = (hoy: string, masAntigua: { anio: number; numero: 1 | 2 } | null = null) =>
      actividadesElegibles(hoy, masAntigua).map(nombreDeActividad);

    it("la en curso y las cinco anteriores, nunca una futura", () => {
      expect(nombres("2026-12-13")).toEqual([
        "2ª Actividad 2026",
        "1ª Actividad 2026",
        "2ª Actividad 2025",
        "1ª Actividad 2025",
        "2ª Actividad 2024",
        "1ª Actividad 2024",
      ]);
    });

    it("en enero, la en curso es la 2ª del año anterior", () => {
      expect(nombres("2027-01-20")[0]).toBe("2ª Actividad 2026");
    });

    it("en julio y agosto, la última que ha empezado", () => {
      expect(nombres("2026-08-10")[0]).toBe("1ª Actividad 2026");
    });

    it("llega hasta la Actividad más antigua con Sesiones", () => {
      const lista = nombres("2026-12-13", { anio: 2022, numero: 1 });
      expect(lista.at(-1)).toBe("1ª Actividad 2022");
      expect(lista).toHaveLength(10);
    });
  });
});
