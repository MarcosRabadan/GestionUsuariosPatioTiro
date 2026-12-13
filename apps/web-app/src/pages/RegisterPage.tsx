import { authRegisterMutation } from "@patio-tiro/api-types";
import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { AuthForm, errorMessage, useSession } from "../features/session";

export function RegisterPage() {
  const session = useSession();
  const navigate = useNavigate();
  const register = useMutation({
    ...authRegisterMutation(),
    onSuccess: (data) => {
      session.signIn(data.accessToken);
      navigate("/");
    },
  });

  return (
    <AuthForm
      title="Crear cuenta"
      submitLabel="Crear cuenta"
      fields={[
        { name: "name", label: "Nombre", type: "text", autoComplete: "name" },
        { name: "email", label: "Email", type: "email", autoComplete: "email" },
        {
          name: "password",
          label: "Contraseña (mínimo 8)",
          type: "password",
          autoComplete: "new-password",
        },
      ]}
      isPending={register.isPending}
      error={
        register.error ? errorMessage(register.error, "No se ha podido crear la cuenta") : null
      }
      onSubmit={(v) =>
        register.mutate({
          body: { name: v.name ?? "", email: v.email ?? "", password: v.password ?? "" },
        })
      }
      footer={
        <>
          ¿Ya tienes cuenta?{" "}
          <Link to="/entrar" className="font-medium text-foreground">
            Entra
          </Link>
        </>
      }
    />
  );
}
