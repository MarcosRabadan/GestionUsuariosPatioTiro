import { usersMeOptions } from "@patio-tiro/api-types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { tokenStore } from "../utils/token-store";

/** La sesión actual: el token y, si lo hay, el usuario que devuelve /me. */
export function useSession() {
  const token = useSyncExternalStore(tokenStore.subscribe, tokenStore.get);
  const queryClient = useQueryClient();
  const me = useQuery({ ...usersMeOptions(), enabled: token !== null, retry: false });

  return {
    token,
    user: token ? me.data : undefined,
    isLoading: token !== null && me.isLoading,
    signIn(accessToken: string) {
      tokenStore.set(accessToken);
    },
    signOut() {
      tokenStore.set(null);
      queryClient.clear();
    },
  };
}
