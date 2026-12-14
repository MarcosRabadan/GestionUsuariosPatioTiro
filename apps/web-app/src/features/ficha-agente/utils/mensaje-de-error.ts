/**
 * Mensaje para la persona a partir del error que devuelve la API (`{ message }` de Nest, que en
 * los errores de validación es una lista).
 */
export function mensajeDeError(error: unknown, porDefecto: string): string {
  if (error && typeof error === "object" && "message" in error) {
    const { message } = error as { message: unknown };
    if (typeof message === "string" && message) return message;
    if (Array.isArray(message) && message.length) return message.join(". ");
  }
  return porDefecto;
}
