import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { api, setToken } from "@/api";
import { readStored, writeStored } from "@/lib/storage.js";
import { onSessionLost } from "@/session/queryClient.js";

export { createQueryClient, onSessionLost, reportIfSessionLost } from "@/session/queryClient.js";

const KEY = "kk.token";
// The check of a kept token on start waits less than an ordinary call: the person is looking at
// an empty screen. When the server cannot be reached it is asked again by itself, a little later
// each time, and at once when the device is back on line, the tab is looked at, or Retry is tapped.
const START_TIMEOUT_MS = 10 * 1000;
const RETRY_FIRST_MS = 2 * 1000;
const RETRY_MAX_MS = 10 * 1000;

/** How long to wait before the `tries`-th try in a row (1 is the first): 2 s, 4 s, 8 s, then 10 s. */
export function retryDelay(tries) {
  return Math.min(RETRY_MAX_MS, RETRY_FIRST_MS * 2 ** Math.max(0, tries - 1));
}
const SessionContext = createContext(null);

function meOf(response) {
  if (!response) return null;
  const { token: _token, ...me } = response;
  return me;
}

/**
 * Who is signed in. `status` is "loading" until the stored token has been checked, then "in" or
 * "out"; or "unreachable" while the check cannot get an answer (no network, the server is
 * restarting): the token is kept and the check goes on. Must sit inside a QueryClientProvider.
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
    writeStored("kk.handsFree", null); // hands-free starts off for whoever signs in next on this device
    // Everything read with the session goes; the public passport page keeps its own query, which
    // would otherwise stay a skeleton for ever if it was still loading.
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "passport" });
    queryClient.getMutationCache().clear();
    setState({ status: "out", me: null });
  }, [queryClient]);

  // The newest status, for a check whose answer comes after something else settled the session.
  const status = useRef(state.status);
  status.current = state.status;
  const [checking, setChecking] = useState(false);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  const tries = useRef(0);
  const timer = useRef(null);

  // The stored token is checked with the server. Only a refusal (401, no_session) signs out and
  // forgets the token. Any other failure says nothing about the token: it is kept, the screen
  // says the server cannot be reached, and the check is made again.
  const check = useCallback(() => {
    if (inFlight.current) return;
    inFlight.current = true;
    clearTimeout(timer.current);
    setChecking(true);
    const waiting = () =>
      mounted.current && (status.current === "loading" || status.current === "unreachable");
    api.me({ timeoutMs: START_TIMEOUT_MS }).then(
      (me) => {
        inFlight.current = false;
        if (!mounted.current) return;
        setChecking(false);
        if (!waiting()) return;
        tries.current = 0;
        setState({ status: "in", me: meOf(me) });
      },
      (error) => {
        inFlight.current = false;
        if (!mounted.current) return;
        setChecking(false);
        if (!waiting()) return;
        if (error?.status === 401 || error?.code === "no_session") {
          drop();
          return;
        }
        tries.current += 1;
        setState((old) =>
          old.status === "unreachable" ? old : { status: "unreachable", me: null },
        );
        timer.current = setTimeout(() => {
          // A hidden tab waits: the check is made when it is looked at again.
          if (document.visibilityState !== "hidden") check();
        }, retryDelay(tries.current));
      },
    );
  }, [drop]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once, on start
  useEffect(() => {
    mounted.current = true;
    if (status.current === "loading") check();
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  const unreachable = state.status === "unreachable";
  useEffect(() => {
    if (!unreachable) return;
    const seen = () => {
      if (document.visibilityState !== "hidden") check();
    };
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", seen);
    return () => {
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", seen);
    };
  }, [unreachable, check]);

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

  // The profile page saved a new name or photo: the header and the menus show it at once.
  const setProfile = useCallback(({ name, photo }) => {
    setState((old) =>
      old.me ? { ...old, me: { ...old.me, user: { ...old.me.user, name, photo } } } : old,
    );
  }, []);

  const value = useMemo(
    () => ({
      status: state.status,
      me: state.me,
      checking,
      retry: check,
      login,
      adopt,
      logout,
      setMode,
      setProfile,
    }),
    [state, checking, check, login, adopt, logout, setMode, setProfile],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

/**
 * `{ status, me, login(mobile, otp), adopt(loginResponse), logout(), setMode(mode) }`, and for
 * the "unreachable" status `retry()` (check the kept token now) and `checking` (a check is out).
 */
export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession needs a SessionProvider");
  return ctx;
}
