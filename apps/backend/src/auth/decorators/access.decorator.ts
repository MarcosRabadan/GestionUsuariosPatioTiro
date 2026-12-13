import { SetMetadata } from "@nestjs/common";

// Toda ruta declara quién puede usarla. Una ruta sin declaración responde 403.
export const ACCESS_KEY = "access";

export type Access = "public" | "authenticated" | "admin";

/** Cualquiera, con o sin sesión. */
export const Public = () => SetMetadata(ACCESS_KEY, "public" satisfies Access);

/** Cualquier usuario con sesión iniciada. */
export const Authenticated = () => SetMetadata(ACCESS_KEY, "authenticated" satisfies Access);

/** Solo usuarios con rol Admin. */
export const Admin = () => SetMetadata(ACCESS_KEY, "admin" satisfies Access);
