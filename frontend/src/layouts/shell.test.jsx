// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import PhoneShell from "./PhoneShell.jsx";
import WebShell from "./WebShell.jsx";

const session = vi.hoisted(() => ({ me: null }));
vi.mock("@/session/index.jsx", () => ({ useSession: () => ({ status: "in", me: session.me }) }));
// The account sheet and menu are not the shell's: nothing is drawn for them.
vi.mock("@/features/account/AccountSheet.jsx", () => ({ default: () => null }));
vi.mock("@/features/account/AccountMenu.jsx", () => ({ default: () => null }));

const FEATURES = ["money", "manager", "my_work"];
const person = (role, features = FEATURES) => ({
  user: { id: 1, name: "Meena", name_hi: "मीना", role },
  shop: { id: 1, name: "Shop", kind: role === "solo" ? "solo" : "team" },
  features,
});

function show(Shell, me, { lang = "hi", section = "jobs" } = {}) {
  session.me = me;
  render(
    <LanguageProvider initial={lang}>
      <MemoryRouter>
        <Shell section={section}>body</Shell>
      </MemoryRouter>
    </LanguageProvider>,
  );
  const nav = screen.getByRole("navigation");
  return { nav, tabs: within(nav).getAllByRole("link") };
}

afterEach(cleanup);

describe.each([
  ["PhoneShell", PhoneShell],
  ["WebShell", WebShell],
])("%s", (_name, Shell) => {
  it.each(["solo", "manager"])("gives a %s three sections: Jobs, Summary, My work", (role) => {
    const { tabs } = show(Shell, person(role), { lang: "en", section: "mywork" });
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Jobs", "Summary", "My work"]);
    expect(tabs.map((tab) => tab.getAttribute("href"))).toEqual(["/jobs", "/summary", "/my-work"]);
    expect(tabs.map((tab) => tab.getAttribute("aria-current"))).toEqual([null, null, "page"]);
  });

  it("names them in Hindi", () => {
    const { tabs } = show(Shell, person("solo"));
    expect(tabs.map((tab) => tab.textContent)).toEqual(["काम", "हिसाब", "मेरा काम"]);
  });

  it("gives a technician Jobs and My work", () => {
    const { tabs } = show(Shell, person("technician"), { lang: "en" });
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Jobs", "My work"]);
  });
});

describe("the phone header with three sections", () => {
  // Measured in a browser at 360 px: "Jobs", "Summary", "My work" at 22 px need 252 px with
  // 16 px between them, and the row is 260 px wide. With 20 px they ran 2 px over.
  it("sets them 16 px apart, keeps each one whole, and scrolls rather than overlap", () => {
    const { nav, tabs } = show(PhoneShell, person("solo"), { lang: "en" });
    expect(nav.className).toContain("gap-[16px]");
    expect(nav.className).toContain("overflow-x-auto");
    for (const tab of tabs) {
      expect(tab.className).toContain("flex-none");
      expect(tab.className).toContain("whitespace-nowrap");
    }
  });

  it("keeps the drawn 20 px between two sections", () => {
    const { nav } = show(PhoneShell, person("technician"), { lang: "en" });
    expect(nav.className).toContain("gap-[20px]");
  });

  it("is a plain heading, not tabs, when Jobs is the only section", () => {
    session.me = person("solo", []);
    render(
      <LanguageProvider initial="en">
        <MemoryRouter>
          <PhoneShell section="jobs">body</PhoneShell>
        </MemoryRouter>
      </LanguageProvider>,
    );
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.getByRole("heading", { name: "Jobs" })).toBeTruthy();
  });
});
