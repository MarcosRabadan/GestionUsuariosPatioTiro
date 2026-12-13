import { readItem, writeItem } from "../../../services/storage/local-storage";

const KEY = "admin.token";

type Listener = () => void;
const listeners = new Set<Listener>();
let current: string | null = readItem(KEY);

/** El token de la sesión, guardado en localStorage y observable desde React. */
export const tokenStore = {
  get: (): string | null => current,
  set(token: string | null): void {
    current = token;
    writeItem(KEY, token);
    listeners.forEach((l) => l());
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
