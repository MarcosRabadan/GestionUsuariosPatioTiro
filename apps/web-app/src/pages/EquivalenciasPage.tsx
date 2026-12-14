import { Equivalencias } from "../features/equivalencias";

export function EquivalenciasPage() {
  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <h1 className="text-xl font-semibold">Equivalencias de TIP</h1>
      <Equivalencias />
    </div>
  );
}
