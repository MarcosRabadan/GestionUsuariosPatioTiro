import {
  usersFindAllOptions,
  usersFindAllQueryKey,
  usersRemoveMutation,
  usersUpdateMutation,
  type Role,
} from "@patio-tiro/api-types";
import { Button, Card } from "@patio-tiro/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "../features/session";

const ROLES: Role[] = ["User", "Admin"];

export function UsersPage() {
  const session = useSession();
  const queryClient = useQueryClient();
  const users = useQuery(usersFindAllOptions());
  const refresh = () => queryClient.invalidateQueries({ queryKey: usersFindAllQueryKey() });
  const update = useMutation({ ...usersUpdateMutation(), onSuccess: refresh });
  const remove = useMutation({ ...usersRemoveMutation(), onSuccess: refresh });

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Usuarios</h1>
      <Card className="overflow-x-auto p-0">
        {users.isLoading ? (
          <p className="p-6 text-sm text-muted">Cargando…</p>
        ) : users.isError ? (
          <p className="p-6 text-sm text-danger">No se han podido cargar los usuarios.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-muted">
              <tr>
                <th className="px-6 py-3 font-medium">Nombre</th>
                <th className="px-6 py-3 font-medium">Email</th>
                <th className="px-6 py-3 font-medium">Rol</th>
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody>
              {users.data?.map((user) => {
                const isMe = user.id === session.user?.id;
                return (
                  <tr key={user.id} className="border-b border-border last:border-0">
                    <td className="px-6 py-3">{user.name}</td>
                    <td className="px-6 py-3 text-muted">{user.email}</td>
                    <td className="px-6 py-3">
                      <select
                        aria-label={`Rol de ${user.name}`}
                        className="rounded-control border border-border bg-background px-2 py-1"
                        value={user.role}
                        disabled={isMe}
                        onChange={(e) =>
                          update.mutate({
                            path: { id: user.id },
                            body: { role: e.target.value as Role },
                          })
                        }
                      >
                        {ROLES.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-6 py-3 text-right">
                      {!isMe && (
                        <Button
                          variant="ghost"
                          className="text-danger"
                          onClick={() => remove.mutate({ path: { id: user.id } })}
                        >
                          Borrar
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
