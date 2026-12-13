import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="mx-auto text-center">
      <h1 className="text-xl font-semibold">Esta página no existe</h1>
      <Link to="/" className="mt-4 inline-block text-sm font-medium">
        Volver al inicio
      </Link>
    </div>
  );
}
