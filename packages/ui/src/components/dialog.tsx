import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../lib/cn";
import { Button } from "./button";

export interface DialogProps {
  /** Título del diálogo: también es su nombre accesible. */
  title: string;
  /** Se llama al pulsar Escape o al hacer clic fuera. */
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Diálogo modal accesible: `role="dialog"`, `aria-modal`, nombrado por su título. Al abrirse
 * lleva el foco a su primer control, lo mantiene dentro con Tab, se cierra con Escape y, al
 * cerrarse, devuelve el foco a donde estaba. Se pinta solo cuando está abierto.
 */
export function Dialog({ title, onClose, children, className }: DialogProps) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    const primero = ref.current?.querySelector<HTMLElement>(FOCUSABLE);
    (primero ?? ref.current)?.focus();
    return () => anterior?.focus();
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab" || !ref.current) return;
    const controles = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const primero = controles[0];
    const ultimo = controles.at(-1);
    if (!primero || !ultimo) return;
    if (event.shiftKey && document.activeElement === primero) {
      event.preventDefault();
      ultimo.focus();
    } else if (!event.shiftKey && document.activeElement === ultimo) {
      event.preventDefault();
      primero.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={cn(
          "flex w-full max-w-md flex-col gap-4 rounded-card border border-border bg-background p-5 shadow-lg",
          className,
        )}
      >
        <p id={titleId} className="text-lg font-semibold text-primary">
          {title}
        </p>
        {children}
      </div>
    </div>
  );
}

export interface ConfirmDialogProps {
  title: string;
  /** Qué va a pasar si se confirma. */
  children: ReactNode;
  /** Texto del botón que confirma («Eliminar», «Borrar»…). */
  confirmLabel: string;
  cancelLabel?: string;
  /** `danger` para acciones que quitan algo. */
  variant?: "primary" | "danger";
  /** Mientras se hace la acción: los botones se desactivan. */
  pending?: boolean;
  /** Mensaje de error de la acción, si ha fallado. */
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Diálogo que pide confirmación antes de una acción. El foco empieza en «Cancelar». */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = "Cancelar",
  variant = "danger",
  pending = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Dialog title={title} onClose={onCancel}>
      <div className="text-sm">{children}</div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={pending}>
          {cancelLabel}
        </Button>
        <Button variant={variant} onClick={onConfirm} disabled={pending}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
