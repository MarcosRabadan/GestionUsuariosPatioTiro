import { useMutation, useQueryClient, type UseMutationOptions } from "@tanstack/react-query";

/**
 * Mutación de una corrección a mano: al terminar bien, se recargan todas las consultas, porque
 * cambian la ficha, el estado de las Actividades, las cifras y las exportaciones.
 */
export function useCorreccion<TData, TError, TVariables>(
  opciones: UseMutationOptions<TData, TError, TVariables>,
  alTerminar?: () => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    ...opciones,
    onSuccess: () => {
      alTerminar?.();
      return queryClient.invalidateQueries();
    },
  });
}
