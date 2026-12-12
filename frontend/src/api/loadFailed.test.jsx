// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { apiError, loadFailedKey } from "@/api/errors.js";
import { LoadFailed } from "@/features/home/web/homeParts.jsx";
import { FailedLine } from "@/features/job/web/jobParts.jsx";
import { LanguageProvider } from "@/i18n/index.jsx";

afterEach(cleanup);

describe("the could-not-load line", () => {
  it("tells no network, a server fault, a missing page and anything else apart", () => {
    expect(loadFailedKey(apiError("network"))).toBe("err.cantReach");
    expect(loadFailedKey(apiError("server_error"))).toBe("err.serverSide");
    expect(loadFailedKey(apiError("not_found"))).toBe("err.notFound");
    expect(loadFailedKey(apiError("server_error", { unreachable: true }))).toBe("err.cantReach");
    expect(loadFailedKey(apiError("not_allowed"))).toBe("err.notLoaded");
    expect(loadFailedKey(undefined)).toBe("err.notLoaded");
  });

  it.each([
    ["network", "Can't reach the server. Check your connection."],
    ["server_error", "Something went wrong on our side."],
    ["not_found", "Not found"],
  ])("FailedLine and LoadFailed say the right words for %s, with Retry", (code, words) => {
    for (const Line of [FailedLine, LoadFailed]) {
      const { container, getByText } = render(
        <LanguageProvider>
          <Line error={apiError(code)} onRetry={() => {}} />
        </LanguageProvider>,
      );
      expect(container.textContent).toContain(words);
      expect(getByText("Retry")).toBeTruthy();
      cleanup();
    }
  });

  it("speaks Tamil", () => {
    const { container } = render(
      <LanguageProvider initial="ta">
        <FailedLine error={apiError("network")} onRetry={() => {}} />
      </LanguageProvider>,
    );
    expect(container.textContent).toContain("சர்வரை அடைய");
  });
});
