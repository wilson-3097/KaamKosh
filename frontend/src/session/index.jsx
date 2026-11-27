import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, setToken } from "@/api";
import { readStored, writeStored } from "@/lib/storage.js";
import { onSessionLost } from "@/session/queryClient.js";

export { createQueryClient, onSessionLost } from "@/session/queryClient.js";

const KEY = "kk.token";
const SessionContext = createContext(null);

function meOf(response) {
  if (!response) return null;
  const { token: _token, ...me } = response;
  return me;
}

/**
 * Who is signed in. `status` is "loading" until the stored token has been checked,
 * then "in" or "out". Must sit inside a QueryClientProvider.
 */
export function SessionProvider({ children }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState(() => {
    const token = readStored(KEY);
    if (typeof token === "string" && token) {
      setToken(token);
      return { status: "loading", me: null };
    }
    setToken(null);
    return { status: "out", me: null };
  });

  const drop = useCallback(() => {
    setToken(null);
    writeStored(KEY, null);
    // Everything read with the session goes; the public passport page keeps its own query, which
    // would otherwise stay a skeleton for ever if it was still loading.
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "passport" });
    queryClient.getMutationCache().clear();
    setState({ status: "out", me: null });
  }, [queryClient]);

  // On start: a stored token is checked once. A refused token is dropped; a network or server
  // failure also ends at the login page, but the token is kept for the next start.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once, on start
  useEffect(() => {
    if (state.status !== "loading") return;
    let live = true;
    api.me().then(
      (me) => {
        if (live) setState({ status: "in", me: meOf(me) });
      },
      (error) => {
        if (!live) return;
        if (error?.status === 401 || error?.code === "no_session") drop();
        else setState({ status: "out", me: null });
      },
    );
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => onSessionLost(drop), [drop]);

  const adopt = useCallback(
    (response) => {
      const me = meOf(response);
      setToken(response.token);
      writeStored(KEY, response.token);
      queryClient.clear();
      setState({ status: "in", me });
      return me;
    },
    [queryClient],
  );

  const login = useCallback(
    async (mobile, otp) => adopt(await api.login({ mobile, otp })),
    [adopt],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Signed out on this device either way.
    }
    drop();
  }, [drop]);

  const setMode = useCallback((mode) => {
    setState((old) => (old.me ? { ...old, me: { ...old.me, mode } } : old));
  }, []);

  const value = useMemo(
    () => ({ status: state.status, me: state.me, login, adopt, logout, setMode }),
    [state, login, adopt, logout, setMode],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

/** `{ status, me, login(mobile, otp), adopt(loginResponse), logout(), setMode(mode) }`. */
export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession needs a SessionProvider");
  return ctx;
}
