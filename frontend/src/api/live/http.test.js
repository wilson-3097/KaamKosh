import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../errors.js";
import { request, requestText } from "./http.js";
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

  it("marks a 5xx with no JSON body unreachable, and one from our own API not", async () => {
    stubFetch(answer(502, "<html>Bad Gateway</html>"), answer(500, { error: "server_error" }));
    expect(await failure(request("GET", "/api/jobs"))).toMatchObject({ unreachable: true });
    expect(await failure(request("GET", "/api/jobs"))).toMatchObject({ unreachable: false });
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

describe("request with DELETE", () => {
  it("sends a DELETE with the Bearer token and no body, and a 204 is null", async () => {
    const fetch = stubFetch(answer(204));
    expect(await request("DELETE", "/api/ask", { token: "tok" })).toBeNull();
    const [path, init] = fetch.mock.calls[0];
    expect([init.method, path]).toEqual(["DELETE", "/api/ask"]);
    expect(init.headers.Authorization).toBe("Bearer tok");
    expect(init.body).toBeUndefined();
  });
});

describe("requestText", () => {
  it("asks for text/csv with the token and returns the text and the file name", async () => {
    const fetch = stubFetch(
      answer(200, "Job,Date\n1,2026-11-26\n", {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="kaamkosh-jobs.csv"',
      }),
    );
    const out = await requestText("GET", "/api/jobs/export.csv", { token: "tok" });
    expect(out).toEqual({ text: "Job,Date\n1,2026-11-26\n", filename: "kaamkosh-jobs.csv" });
    const [path, init] = fetch.mock.calls[0];
    expect([init.method, path]).toEqual(["GET", "/api/jobs/export.csv"]);
    expect(init.headers.Accept).toBe("text/csv");
    expect(init.headers.Authorization).toBe("Bearer tok");
  });

  it("has no file name when the header is missing", async () => {
    stubFetch(answer(200, "a,b\n"));
    expect((await requestText("GET", "/api/jobs/export.csv")).filename).toBeNull();
  });

  it("maps a refusal to the seam's ApiError, as request does", async () => {
    stubFetch(answer(401, { error: "no_session" }));
    const error = await failure(requestText("GET", "/api/jobs/export.csv", { token: "x" }));
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe("no_session");
  });

  it("maps a dropped connection to network", async () => {
    stubFetch(new TypeError("offline"));
    const error = await failure(requestText("GET", "/api/jobs/export.csv"));
    expect([error.status, error.code]).toEqual([0, "network"]);
  });

  it("gives up after the timeout as a network failure", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_path, { signal }) =>
          new Promise((_resolve, reject) => {
            signal.addEventListener("abort", () => reject(new Error("aborted")));
          }),
      ),
    );
    const pending = failure(requestText("GET", "/api/jobs/export.csv", { timeoutMs: 1000 }));
    await vi.advanceTimersByTimeAsync(1000);
    expect((await pending).code).toBe("network");
  });
});
