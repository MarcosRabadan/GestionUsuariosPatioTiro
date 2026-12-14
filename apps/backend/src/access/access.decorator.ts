import { SetMetadata } from "@nestjs/common";

// Toda ruta declara quién puede usarla. Una ruta sin declaración responde 403.
// Sin identificación: la app la usa una sola persona en su equipo, así que solo existe `@Public()`.
export const ACCESS_KEY = "access";

export type Access = "public";

/** Cualquiera que llegue al servidor local. */
export const Public = () => SetMetadata(ACCESS_KEY, "public" satisfies Access);
