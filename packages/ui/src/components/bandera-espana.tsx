import { cn } from "../lib/cn";

export interface BanderaEspanaProps {
  className?: string;
}

/** Bandera de España sin escudo: franjas roja, amarilla y roja en proporción 1-2-1. */
export function BanderaEspana({ className }: BanderaEspanaProps) {
  return (
    <svg
      viewBox="0 0 3 2"
      role="img"
      aria-label="Bandera de España"
      className={cn("h-4 w-6 shrink-0 rounded-[2px] shadow-sm", className)}
    >
      <rect width="3" height="2" fill="#c60b1e" />
      <rect y="0.5" width="3" height="1" fill="#ffc400" />
    </svg>
  );
}
