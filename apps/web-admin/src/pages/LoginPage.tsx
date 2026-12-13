import { authLoginMutation } from "@patio-tiro/api-types";
import { useMutation } from "@tanstack/react-query";
import { Navigate, useNavigate } from "react-router-dom";
import { AuthForm, errorMessage, useSession } from "../features/session";

export function LoginPage() {
  const session = useSession();
  const navigate = useNavigate();
  const login = useMutation({
    ...authLoginMutation(),
    onSuccess: (data) => {
      session.signIn(data.accessToken);
      navigate("/");
    },
  });

  if (session.user?.role === "Admin") return <Navigate to="/" replace />;

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4">
      <AuthForm
        title="Backoffice"
        submitLabel="Entrar"
        fields={[
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          {
            name: "password",
            label: "Contraseña",
            type: "password",
            autoComplete: "current-password",
          },
        ]}
        isPending={login.isPending}
        error={login.error ? errorMessage(login.error, "No se ha podido entrar") : null}
        onSubmit={(v) =>
          login.mutate({ body: { email: v.email ?? "", password: v.password ?? "" } })
        }
      />
    </div>
  );
}
