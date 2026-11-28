// @vitest-environment jsdom
import { QueryClientProvider, useMutation, useQuery } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, setToken } from "@/api";
import {
  createQueryClient,
  reportIfSessionLost,
  retryDelay,
  SessionProvider,
  useSession,
} from "@/session/index.jsx";

vi.mock("@/api", () => ({
  setToken: vi.fn(),
  api: { me: vi.fn(), login: vi.fn(), logout: vi.fn() },
}));

function Status() {
  return <output data-testid="status">{useSession().status}</output>;
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("a refused stored token", () => {
  it("drops the signed-in data but leaves the public passport page's query alone", async () => {
    localStorage.setItem("kk.token", JSON.stringify("old"));
    api.me.mockRejectedValue(Object.assign(new Error("no"), { status: 401, code: "no_session" }));
    const client = createQueryClient();
    client.setQueryData(["jobs"], { jobs: [] });
    client.setQueryData(["passport", "abc"], { name: "Raju" });
    render(
      <QueryClientProvider client={client}>
        <SessionProvider>
          <Status />
        </SessionProvider>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(screen.getByTestId("status").textContent).toBe("out"));
    expect(localStorage.getItem("kk.token")).toBeNull();
    expect(client.getQueryData(["jobs"])).toBeUndefined();
    expect(client.getQueryData(["passport", "abc"])).toEqual({ name: "Raju" });
  });
});

const refused = () => Object.assign(new Error("no"), { status: 401, code: "no_session" });
const read = vi.fn();

/** The Retry button of the unreachable screen, bare. */
function RetryButton() {
  const { retry, checking } = useSession();
  return (
    <button type="button" onClick={retry} data-checking={checking}>
      retry
    </button>
  );
}

describe("a stored token that cannot be checked", () => {
  const status = () => screen.getByTestId("status").textContent;
  const noNetwork = () => Object.assign(new Error("network"), { status: 0, code: "network" });
  const ME = { user: { id: 1, role: "solo" }, shop: {}, mode: {}, features: [] };

  function start() {
    localStorage.setItem("kk.token", JSON.stringify("tok"));
    const client = createQueryClient();
    client.setQueryData(["jobs"], { jobs: [] });
    render(
      <QueryClientProvider client={client}>
        <SessionProvider>
          <Status />
          <RetryButton />
        </SessionProvider>
      </QueryClientProvider>,
    );
    return client;
  }

  afterEach(() => vi.useRealTimers());

  it.each([
    ["there is no network", noNetwork()],
    ["the server fails", Object.assign(new Error("x"), { status: 500, code: "server_error" })],
    [
      "a proxy answers while the API restarts",
      Object.assign(new Error("x"), { status: 502, code: "server_error" }),
    ],
    ["the server says wait", Object.assign(new Error("x"), { status: 429, code: "slow_down" })],
  ])("keeps the token and does not sign out when %s", async (_why, failure) => {
    api.me.mockRejectedValue(failure);
    start();
    await waitFor(() => expect(status()).toBe("unreachable"));
    expect(localStorage.getItem("kk.token")).toBe(JSON.stringify("tok"));
    expect(setToken).not.toHaveBeenCalledWith(null);
  });

  it("asks with a short wait, and signs in when Retry gets an answer", async () => {
    api.me.mockRejectedValueOnce(noNetwork()).mockResolvedValue(ME);
    start();
    await waitFor(() => expect(status()).toBe("unreachable"));
    expect(api.me).toHaveBeenLastCalledWith({ timeoutMs: 10000 });
    fireEvent.click(screen.getByText("retry"));
    await waitFor(() => expect(status()).toBe("in"));
    expect(api.me).toHaveBeenCalledTimes(2);
  });

  it("checks again when the device is back on line", async () => {
    api.me.mockRejectedValueOnce(noNetwork()).mockResolvedValue(ME);
    start();
    await waitFor(() => expect(status()).toBe("unreachable"));
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(status()).toBe("in"));
  });

  it("checks again when the tab is looked at", async () => {
    api.me.mockRejectedValueOnce(noNetwork()).mockResolvedValue(ME);
    start();
    await waitFor(() => expect(status()).toBe("unreachable"));
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitFor(() => expect(status()).toBe("in"));
  });

  it("checks again by itself, a little later each time, never more than 10 s apart", async () => {
    expect([1, 2, 3, 4, 5, 9].map(retryDelay)).toEqual([2000, 4000, 8000, 10000, 10000, 10000]);
    vi.useFakeTimers();
    api.me.mockRejectedValue(noNetwork());
    start();
    const callsAfter = async (ms) => {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
      });
      return api.me.mock.calls.length;
    };
    expect(await callsAfter(0)).toBe(1);
    expect(status()).toBe("unreachable");
    expect(await callsAfter(1999)).toBe(1);
    expect(await callsAfter(1)).toBe(2);
    expect(await callsAfter(4000)).toBe(3);
    expect(await callsAfter(8000)).toBe(4);
    expect(await callsAfter(10000)).toBe(5);
    api.me.mockResolvedValue(ME);
    expect(await callsAfter(10000)).toBe(6);
    expect(status()).toBe("in");
    // Signed in: nothing more is asked.
    expect(await callsAfter(60000)).toBe(6);
  });

  it("makes one check at a time", async () => {
    let answer;
    api.me.mockRejectedValueOnce(noNetwork()).mockImplementation(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    start();
    await waitFor(() => expect(status()).toBe("unreachable"));
    fireEvent.click(screen.getByText("retry"));
    expect(screen.getByText("retry").dataset.checking).toBe("true");
    fireEvent.click(screen.getByText("retry"));
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(api.me).toHaveBeenCalledTimes(2);
    await act(async () => answer(ME));
    expect(status()).toBe("in");
  });

  it("signs out and forgets the token once the server refuses it", async () => {
    api.me.mockRejectedValueOnce(noNetwork()).mockRejectedValue(refused());
    const client = start();
    await waitFor(() => expect(status()).toBe("unreachable"));
    expect(client.getQueryData(["jobs"])).toEqual({ jobs: [] });
    fireEvent.click(screen.getByText("retry"));
    await waitFor(() => expect(status()).toBe("out"));
    expect(localStorage.getItem("kk.token")).toBeNull();
    expect(setToken).toHaveBeenLastCalledWith(null);
  });
});

/** A page that reads a list once signed in. */
function Jobs() {
  const { status } = useSession();
  useQuery({ queryKey: ["jobs"], queryFn: read, enabled: status === "in" });
  return null;
}

/** A button whose tap the server refuses. */
function Paid() {
  const paid = useMutation({ mutationFn: () => Promise.reject(refused()) });
  return (
    <button type="button" onClick={() => paid.mutate()}>
      paid
    </button>
  );
}

describe("a token refused while the app is open", () => {
  const status = () => screen.getByTestId("status").textContent;

  function signedIn(children) {
    localStorage.setItem("kk.token", JSON.stringify("tok"));
    api.me.mockResolvedValue({ user: { id: 1, role: "solo" }, shop: {}, mode: {}, features: [] });
    const client = createQueryClient();
    render(
      <QueryClientProvider client={client}>
        <SessionProvider>
          <Status />
          {children}
        </SessionProvider>
      </QueryClientProvider>,
    );
    return client;
  }

  it("signs out when a query is refused", async () => {
    read.mockResolvedValueOnce({ jobs: [] }).mockRejectedValue(refused());
    const client = signedIn(<Jobs />);
    await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    expect(status()).toBe("in");
    await act(() => client.refetchQueries({ queryKey: ["jobs"] }));
    await waitFor(() => expect(status()).toBe("out"));
    // A 401 is not tried again.
    expect(read).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem("kk.token")).toBeNull();
  });

  it("signs out when a tap (a mutation) is refused", async () => {
    signedIn(<Paid />);
    await waitFor(() => expect(status()).toBe("in"));
    screen.getByText("paid").click();
    await waitFor(() => expect(status()).toBe("out"));
  });

  it("signs out when a call made outside react-query reports its refusal", async () => {
    signedIn(null);
    await waitFor(() => expect(status()).toBe("in"));
    expect(reportIfSessionLost({ code: "network", status: 0 })).toBe(false);
    expect(status()).toBe("in");
    let lost;
    act(() => {
      lost = reportIfSessionLost(refused());
    });
    expect(lost).toBe(true);
    expect(status()).toBe("out");
  });
});
