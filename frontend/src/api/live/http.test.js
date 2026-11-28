import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../errors.js";
import { request } from "./http.js";
import { answer, stubFetch } from "./testkit.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const failure = async (promise) => {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected the request to fail");
};

describe("request", () => {
  it("sends a GET with the Bearer token and no body, and returns the JSON", async () => {
    const fetch = stubFetch(answer(200, { jobs: [] }));
    expect(await request("GET", "/api/jobs", { token: "tok" })).toEqual({ jobs: [] });
    const [path, init] = fetch.mock.calls[0];
    expect(path).toBe("/api/jobs");
    expect(init.method).toBe("GET");
    expect(init.headers.Authorization).toBe("Bearer tok");
    expect(init.headers["Content-Type"]).toBeUndefined();
    expect(init.body).toBeUndefined();
  });

  it("sends no Authorization header without a token", async () => {
    const fetch = stubFetch(answer(200, { ok: true }));
    await request("GET", "/api/health");
    expect("Authorization" in fetch.mock.calls[0][1].headers).toBe(false);
  });

  it("sends a JSON body with its content type", async () => {
    const fetch = stubFetch(answer(200, {}));
    await request("POST", "/api/undo", { token: "tok", json: { client_id: "a" } });
    const init = fetch.mock.calls[0][1];
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({ client_id: "a" });
  });

  it("leaves the content type of a form to the browser", async () => {
    const fetch = stubFetch(answer(200, {}));
    const form = new FormData();
    form.append("text", "hello");
    await request("POST", "/api/say", { token: "tok", form });
    const init = fetch.mock.calls[0][1];
    expect(init.body).toBe(form);
    expect(init.headers["Content-Type"]).toBeUndefined();
  });

  it("returns null for a 204, a 304 and an empty success, without reading JSON", async () => {
    stubFetch(answer(204), answer(304), answer(200, null));
    expect(await request("POST", "/api/logout", { token: "tok" })).toBeNull();
    expect(await request("GET", "/api/jobs", { token: "tok" })).toBeNull();
    expect(await request("GET", "/api/jobs", { token: "tok" })).toBeNull();
  });

  it("builds the error from the body's code and the response's status", async () => {
    stubFetch(
      answer(409, { error: "mobile_taken" }),
      answer(409, { error: "in_progress" }),
      answer(404, { error: "bad_team_code" }),
      answer(403, { error: "not_allowed" }),
      answer(401, { error: "no_session" }),
      answer(503, { error: "server_error" }),
    );
    const seen = [];
    for (let i = 0; i < 6; i += 1) {
      const error = await failure(request("GET", "/api/x"));
      expect(error).toBeInstanceOf(ApiError);
      seen.push([error.status, error.code, error.retryAfter]);
    }
    expect(seen).toEqual([
      [409, "mobile_taken", null],
      [409, "in_progress", null],
      [404, "bad_team_code", null],
      [403, "not_allowed", null],
      [401, "no_session", null],
      [503, "server_error", null],
    ]);
  });

  it("reads Retry-After as seconds", async () => {
    stubFetch(answer(429, { error: "slow_down" }, { "Retry-After": "3600" }));
    const error = await failure(request("POST", "/api/login", { json: {} }));
    expect(error).toMatchObject({ status: 429, code: "slow_down", retryAfter: 3600 });
  });

  it("reads a Retry-After that is a date as the seconds until then", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-28T10:00:00Z"));
    stubFetch(
      answer(429, { error: "slow_down" }, { "Retry-After": "Sat, 28 Nov 2026 10:00:30 GMT" }),
    );
    const error = await failure(request("GET", "/api/x"));
    expect(error.retryAfter).toBe(30);
  });

  it("reads a proxy's 502, 503 or 504 page as a server error that can be retried", async () => {
    stubFetch(
      answer(502, "<html><body>502 Bad Gateway</body></html>"),
      answer(503, ""),
      answer(504, "Gateway Timeout", { "Retry-After": "5" }),
    );
    expect(await failure(request("GET", "/api/jobs"))).toMatchObject({
      status: 502,
      code: "server_error",
    });
    expect(await failure(request("GET", "/api/jobs"))).toMatchObject({
      status: 503,
      code: "server_error",
    });
    expect(await failure(request("GET", "/api/jobs"))).toMatchObject({
      status: 504,
      code: "server_error",
      retryAfter: 5,
    });
  });

  it("reads an unknown code, or a body with none, as a server error with the same status", async () => {
    stubFetch(answer(418, { error: "teapot" }), answer(400, { message: "no" }), answer(500, "[]"));
    expect(await failure(request("GET", "/api/x"))).toMatchObject({
      status: 418,
      code: "server_error",
    });
    expect(await failure(request("GET", "/api/x"))).toMatchObject({
      status: 400,
      code: "server_error",
    });
    expect(await failure(request("GET", "/api/x"))).toMatchObject({
      status: 500,
      code: "server_error",
    });
  });

  it("never takes `network` from a body: that code is the app's own", async () => {
    stubFetch(answer(500, { error: "network" }));
    expect(await failure(request("GET", "/api/x"))).toMatchObject({ code: "server_error" });
  });

  it("reads a success that is not JSON as a server error", async () => {
    stubFetch(answer(200, "<!doctype html><title>KaamKosh</title>"));
    expect(await failure(request("GET", "/api/jobs"))).toMatchObject({
      status: 502,
      code: "server_error",
    });
  });

  it("turns a fetch that rejects into the network error", async () => {
    stubFetch(new TypeError("Failed to fetch"));
    const error = await failure(request("GET", "/api/jobs", { token: "tok" }));
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, code: "network", retryAfter: null });
  });

  it("gives up after 60 seconds, not before, as a network error", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_path, init) =>
          new Promise((_resolve, reject) => {
            init.signal.addEventListener("abort", () =>
              reject(new DOMException("aborted", "AbortError")),
            );
          }),
      ),
    );
    let error = null;
    request("POST", "/api/say", { token: "tok", form: new FormData() }).catch((thrown) => {
      error = thrown;
    });
    await vi.advanceTimersByTimeAsync(59 * 1000);
    expect(error).toBeNull();
    await vi.advanceTimersByTimeAsync(2 * 1000);
    expect(error).toMatchObject({ status: 0, code: "network" });
  });
});
