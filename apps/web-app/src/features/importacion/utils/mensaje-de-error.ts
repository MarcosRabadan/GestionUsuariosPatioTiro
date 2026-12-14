/** Mensaje para la persona a partir del error que devuelve la API (`{ message }` de Nest). */
export function mensajeDeError(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const { message } = error as { message: unknown };
    if (typeof message === "string" && message) return message;
  }
  return "No se ha podido completar la importación.";
}
