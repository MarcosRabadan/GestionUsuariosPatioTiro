import { Button, Card, Input, Label } from "@patio-tiro/ui";
import { useState, type FormEvent } from "react";

interface Field {
  name: string;
  label: string;
  type: "text" | "email" | "password";
  autoComplete: string;
}

interface AuthFormProps {
  title: string;
  submitLabel: string;
  fields: Field[];
  error: string | null;
  isPending: boolean;
  onSubmit: (values: Record<string, string>) => void;
  footer?: React.ReactNode;
}

/** Formulario de entrada o registro: campos, error y botón. */
export function AuthForm({
  title,
  submitLabel,
  fields,
  error,
  isPending,
  onSubmit,
  footer,
}: AuthFormProps) {
  const [values, setValues] = useState<Record<string, string>>({});

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit(values);
  }

  return (
    <Card className="mx-auto w-full max-w-sm">
      <h1 className="mb-6 text-xl font-semibold">{title}</h1>
      <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
        {fields.map((field) => (
          <div key={field.name} className="flex flex-col gap-1.5">
            <Label htmlFor={field.name}>{field.label}</Label>
            <Input
              id={field.name}
              type={field.type}
              autoComplete={field.autoComplete}
              required
              value={values[field.name] ?? ""}
              onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
            />
          </div>
        ))}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" disabled={isPending}>
          {isPending ? "Un momento…" : submitLabel}
        </Button>
      </form>
      {footer && <div className="mt-4 text-sm text-muted">{footer}</div>}
    </Card>
  );
}
