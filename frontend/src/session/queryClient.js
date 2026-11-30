import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

const listeners = new Set();

/** Call `fn` whenever any request says the session is gone. Returns the unsubscribe function. */
export function onSessionLost(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Every query and every useMutation of the app's client passes its failure here. A call made
 * outside react-query passes its own, so a refused token signs out the same way from anywhere.
 * Returns true when the failure was a lost session. A refusal marked `stale` (sent with a token that
 * is no longer the current one) is not: a late answer to an old call must not end a new sign-in.
 */
export function reportIfSessionLost(error) {
  if (error?.code !== "no_session" || error.stale) return false;
  for (const fn of [...listeners]) fn();
  return true;
}
const watch = (error) => {
  reportIfSessionLost(error);
};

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
