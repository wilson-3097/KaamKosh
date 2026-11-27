// @vitest-environment jsdom
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/api";
import { createQueryClient, SessionProvider, useSession } from "@/session/index.jsx";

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
