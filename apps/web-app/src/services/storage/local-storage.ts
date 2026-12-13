// localStorage puede no existir o lanzar (modo privado, cookies bloqueadas): nunca rompe la app.

export function readItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeItem(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Sin almacenamiento la sesión dura lo que la pestaña.
  }
}
