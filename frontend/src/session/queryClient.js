import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

const listeners = new Set();

/** Call `fn` whenever any request says the session is gone. Returns the unsubscribe function. */
export function onSessionLost(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function watch(error) {
  if (error?.code !== "no_session") return;
  for (const fn of listeners) fn();
}

/** A 4xx answer will not change on a second try; a network or server failure gets one more. */
function retry(failureCount, error) {
  const status = error?.status;
  if (typeof status === "number" && status >= 400 && status < 500) return false;
  return failureCount < 1;
}

/** The app's QueryClient: 2 s fresh, no retry for 4xx, and a lost session reported from anywhere. */
export function createQueryClient() {
  return new QueryClient({
    queryCache: new QueryCache({ onError: watch }),
    mutationCache: new MutationCache({ onError: watch }),
    defaultOptions: {
      queries: { staleTime: 2000, retry, refetchOnWindowFocus: true },
      mutations: { retry: false },
    },
  });
}
