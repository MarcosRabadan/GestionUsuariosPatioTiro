import {
  aplicarEquivalencias,
  detectarTipsDudosos,
  nombreComparable,
  resolverTip,
  type SesionConAgente,
} from "../../../src/libro/interpretacion/tips-dudosos";

// Datos inventados.
function sesion(tip: string, apellidos: string, nombre: string): SesionConAgente {
  return { tip, apellidos, nombre };
}

describe("nombre comparable", () => {
  it("ignora mayúsculas, tildes, espacios dobles, guiones y Mª", () => {
    expect(nombreComparable("García  Peña", "Mª Eugenia")).toBe("GARCIA PENA MARIA EUGENIA");
    expect(nombreComparable("GARCIA-PENA", "MARIA EUGENIA")).toBe("GARCIA PENA MARIA EUGENIA");
    expect(nombreComparable("RUIZ", "M.ª JOSE")).toBe("RUIZ MARIA JOSE");
  });

  it("une apellidos y nombre, así que da igual cómo estén repartidos", () => {
    expect(nombreComparable("LOPEZ GARCIA", "")).toBe(nombreComparable("LOPEZ", "GARCIA"));
  });
});

describe("Equivalencias de TIP", () => {
  it("resuelve en cadena y no se cuelga con un ciclo", () => {
    const equivalencias = new Map([
      ["A1", "B1"],
      ["B1", "C1"],
      ["X", "Y"],
      ["Y", "X"],
    ]);
    expect(resolverTip("A1", equivalencias)).toBe("C1");
    expect(resolverTip("Z", equivalencias)).toBe("Z");
    expect(["X", "Y"]).toContain(resolverTip("X", equivalencias));
  });

  it("cambia el TIP erróneo de las Sesiones por el correcto", () => {
    const sesiones = [sesion("F88742X", "ROMERO", "LUIS"), sesion("F889742X", "ROMERO", "LUIS")];
    expect(aplicarEquivalencias(sesiones, new Map([["F889742X", "F88742X"]]))).toEqual([
      sesion("F88742X", "ROMERO", "LUIS"),
      sesion("F88742X", "ROMERO", "LUIS"),
    ]);
  });
});

describe("TIP dudosos", () => {
  it("detecta el mismo nombre con TIP distintos dentro del libro", () => {
    const casos = detectarTipsDudosos(
      [
        sesion("F88742X", "ROMERO PAZ", "LUIS"),
        sesion("F88742X", "ROMERO PAZ", "LUIS"),
        sesion("F889742X", "Romero  Paz", "Luis"),
      ],
      [],
      new Set(),
    );
    expect(casos).toEqual([
      {
        clave: "MISMO_NOMBRE:F88742X|F889742X",
        tipo: "MISMO_NOMBRE",
        identidades: [
          { tip: "F88742X", apellidos: "ROMERO PAZ", nombre: "LUIS", sesiones: 2, guardado: false },
          {
            tip: "F889742X",
            apellidos: "Romero  Paz",
            nombre: "Luis",
            sesiones: 1,
            guardado: false,
          },
        ],
      },
    ]);
  });

  it("detecta el mismo TIP con nombres distintos, pero no por tildes ni Mª", () => {
    const casos = detectarTipsDudosos(
      [
        sesion("R12080U", "LOAISA COBOS", "PEDRO"),
        sesion("R12080U", "LOAISA COBAS", "PEDRO"),
        sesion("V53578C", "GARCÍA", "Mª EUGENIA"),
        sesion("V53578C", "GARCIA", "MARIA  EUGENIA"),
      ],
      [],
      new Set(),
    );
    expect(casos).toEqual([
      expect.objectContaining({
        clave: "MISMO_TIP:R12080U|LOAISA COBAS PEDRO|LOAISA COBOS PEDRO",
        tipo: "MISMO_TIP",
        identidades: [
          expect.objectContaining({ tip: "R12080U", apellidos: "LOAISA COBOS" }),
          expect.objectContaining({ tip: "R12080U", apellidos: "LOAISA COBAS" }),
        ],
      }),
    ]);
  });

  it("compara también con los Agentes guardados", () => {
    const casos = detectarTipsDudosos(
      [sesion("Y89906R", "SANZ", "EVA"), sesion("Z72227J", "MORA", "JUAN")],
      [
        { tip: "789906R", apellidos: "SANZ", nombre: "EVA" },
        { tip: "Z72227J", apellidos: "MORA", nombre: "JUAN" },
        { tip: "Q1", apellidos: "SOLO GUARDADO", nombre: "A" },
        { tip: "Q2", apellidos: "SOLO GUARDADO", nombre: "A" },
      ],
      new Set(),
    );
    expect(casos).toEqual([
      {
        clave: "MISMO_NOMBRE:789906R|Y89906R",
        tipo: "MISMO_NOMBRE",
        identidades: [
          { tip: "Y89906R", apellidos: "SANZ", nombre: "EVA", sesiones: 1, guardado: false },
          { tip: "789906R", apellidos: "SANZ", nombre: "EVA", sesiones: 0, guardado: true },
        ],
      },
    ]);
  });

  it("no vuelve a preguntar los casos ya revisados ni los nombres vacíos", () => {
    const casos = detectarTipsDudosos(
      [
        sesion("A1", "PEREZ", "ANA"),
        sesion("A2", "PEREZ", "ANA"),
        sesion("B1", "", ""),
        sesion("B2", "", ""),
      ],
      [],
      new Set(["MISMO_NOMBRE:A1|A2"]),
    );
    expect(casos).toEqual([]);
  });
});
