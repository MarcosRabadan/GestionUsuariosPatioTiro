import { cifrasQueValen, valorDeCifra } from "../../../src/unidades/cifras";

describe("cifras de una Unidad", () => {
  it("vale el valor corregido si existe", () => {
    expect(valorDeCifra(94, 90)).toEqual({ excel: 94, corregido: 90, vale: 90, editado: true });
  });

  it("vale el del Excel si no hay corrección", () => {
    expect(valorDeCifra(94, null)).toEqual({
      excel: 94,
      corregido: null,
      vale: 94,
      editado: false,
    });
  });

  it("una corrección a cero también manda", () => {
    expect(valorDeCifra(94, 0)).toMatchObject({ vale: 0, editado: true });
  });

  it("da el Catálogo y los Presentes que valen", () => {
    expect(
      cifrasQueValen({
        catalogo: 10,
        presentes: 8,
        catalogoCorregido: null,
        presentesCorregido: 7,
      }),
    ).toEqual({ catalogo: 10, presentes: 7 });
  });
});
