// @vitest-environment jsdom
// The phone kit: what each part is (role, name, element), which icon and tone it carries, and how
// it behaves. Looks are checked against the artboards by the kit gallery, never here.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ICON_NODES } from "@/components/ts/iconNodes.js";
import { LanguageProvider } from "@/i18n/index.jsx";
import { MKitFrames } from "./gallery/MKitFrames.jsx";
import { sampleText } from "./gallery/samples.js";
import {
  BrandHeader,
  BrandMark40,
  CardHead,
  ColumnHostContext,
  HeardLine,
  ListTitle22,
  MBackLink,
  MBadge,
  MBottomSheet,
  MButton,
  MCard,
  MErrorLine,
  MetricLg,
  MetricMd,
  MField,
  MFieldRow,
  MIconButton,
  MInputShell,
  MJobCard,
  MLegend,
  MMonthBarRow,
  MNote,
  MPendingBanner,
  MPendingRow,
  MPhoneField,
  MRankBarRow,
  MRowList,
  MTextArea,
  MTextInput,
  MVisitRow,
  mobileDigits,
  PageTitle22,
  PageTitle24,
  PickList,
  PickRow,
  ReplyHead56,
  ReplyLine,
  SectionTitle17,
  SheetTitle22,
  SpeakingRow,
} from "./index.js";

afterEach(cleanup);

/** Draw `node` inside a router and a language, as every screen does. */
function draw(node, { lang = "en", at = "/" } = {}) {
  return render(
    <LanguageProvider initial={lang}>
      <MemoryRouter initialEntries={[at]}>{node}</MemoryRouter>
    </LanguageProvider>,
  );
}

/** The names of the kit icons drawn inside `root`, in order, read back from their paths. */
function iconsIn(root) {
  const sign = (nodes) =>
    nodes
      .map(([tag, attrs]) => {
        const pairs = Object.entries(attrs).map(([k, v]) => `${k}=${v}`);
        return `${tag}:${pairs.sort().join(",")}`;
      })
      .join("|");
  const known = Object.entries(ICON_NODES).map(([name, nodes]) => [name, sign(nodes)]);
  return Array.from(root.querySelectorAll("svg")).map((svg) => {
    const mine = sign(
      Array.from(svg.children).map((child) => [
        child.tagName.toLowerCase(),
        Object.fromEntries(Array.from(child.attributes).map((a) => [a.name, a.value])),
      ]),
    );
    return known.find(([, s]) => s === mine)?.[0] ?? "unknown";
  });
}

/** Shows where the router is and what state came with it. */
function Where() {
  const location = useLocation();
  return (
    <output data-testid="where" data-state={JSON.stringify(location.state)}>
      {location.pathname}
    </output>
  );
}

const JOB_NEW = {
  id: 37,
  number: 141,
  customer: "Sharma ji",
  customer_hi: "शर्मा जी",
  vehicle: "Swift",
  vehicle_hi: "स्विफ्ट",
  status: "new",
  due: "2026-11-29",
  assignee: "Raju",
  assignee_hi: "राजू",
  overdue: false,
  work: { hi: "ब्रेक से आवाज़ आ रही है", en: "Noise from the brakes" },
};
const JOB_LATE = {
  id: 35,
  number: 139,
  customer: "Khan sahab",
  customer_hi: "खान साहब",
  vehicle: "Splendor",
  vehicle_hi: "स्प्लेंडर",
  status: "waiting_parts",
  due: "2026-11-26",
  assignee: "Deepak",
  assignee_hi: "दीपक",
  overdue: true,
  work: { hi: "Chain set, खर्चा ₹1,800", en: "Chain set, estimate ₹1,800" },
};
// Saturday 28 Nov 2026, 15:10 in India: the day the artboards are drawn on.
const NOW = new Date("2026-11-28T09:40:00Z");

function Host({ children }) {
  const [column, setColumn] = useState(null);
  return (
    <div ref={setColumn} data-testid="column">
      <ColumnHostContext.Provider value={column}>{children}</ColumnHostContext.Provider>
    </div>
  );
}

function Name() {
  const [value, setValue] = useState("Ravi");
  return (
    <MField label="Your name" helper="As your customers know you.">
      <MTextInput
        value={value}
        placeholder="Name"
        onChange={(event) => setValue(event.target.value)}
      />
    </MField>
  );
}
function Phone({ onDigits }) {
  const [value, setValue] = useState("");
  return (
    <MField label="Mobile number">
      <MPhoneField
        value={value}
        placeholder="10 digits"
        onChange={(digits) => {
          setValue(digits);
          onDigits(digits);
        }}
      />
    </MField>
  );
}

describe("MButton", () => {
  it("is a real button with its word and icon, and takes a tap", () => {
    const onClick = vi.fn();
    draw(
      <MButton icon="check" onClick={onClick}>
        OK
      </MButton>,
    );
    const button = screen.getByRole("button", { name: "OK" });
    expect(button.tagName).toBe("BUTTON");
    expect(button.getAttribute("type")).toBe("button");
    expect(button.dataset.variant).toBe("primary");
    expect(button.dataset.size).toBe("56");
    expect(iconsIn(button)).toEqual(["check"]);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("marks its variant and size, and a ghost is always 48", () => {
    draw(
      <>
        <MButton variant="secondary" size="48" icon="undo-2">
          Undo
        </MButton>
        <MButton variant="ghost">Cancel</MButton>
        <MButton variant="secondary" flex align="start">
          Not needed
        </MButton>
      </>,
    );
    const undo = screen.getByRole("button", { name: "Undo" });
    expect(undo.dataset.variant).toBe("secondary");
    expect(undo.dataset.size).toBe("48");
    expect(screen.getByRole("button", { name: "Cancel" }).dataset.size).toBe("48");
    expect(screen.getByRole("button", { name: "Not needed" }).dataset.size).toBe("56");
  });

  it("can be a submit button", () => {
    const onSubmit = vi.fn((event) => event.preventDefault());
    draw(
      <form onSubmit={onSubmit}>
        <MButton type="submit">Get OTP</MButton>
      </form>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Get OTP" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("does not take a tap while disabled or busy", () => {
    const onClick = vi.fn();
    draw(
      <>
        <MButton disabled onClick={onClick}>
          Send
        </MButton>
        <MButton busy onClick={onClick}>
          Mark received
        </MButton>
      </>,
    );
    const send = screen.getByRole("button", { name: "Send" });
    const mark = screen.getByRole("button", { name: "Mark received" });
    expect(send.disabled).toBe(true);
    expect(send.getAttribute("aria-busy")).toBeNull();
    expect(mark.disabled).toBe(true);
    expect(mark.getAttribute("aria-busy")).toBe("true");
    fireEvent.click(send);
    fireEvent.click(mark);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("is a router link with `to` and carries the state", () => {
    draw(
      <Routes>
        <Route
          path="/"
          element={
            <MButton variant="secondary" size="48" icon="list" to="/jobs" state={{ from: "home" }}>
              All job cards
            </MButton>
          }
        />
        <Route path="/jobs" element={<Where />} />
      </Routes>,
    );
    const link = screen.getByRole("link", { name: "All job cards" });
    expect(link.getAttribute("href")).toBe("/jobs");
    fireEvent.click(link);
    expect(screen.getByTestId("where").textContent).toBe("/jobs");
    expect(screen.getByTestId("where").dataset.state).toBe('{"from":"home"}');
  });

  it("is the element named by `as`, and a disabled link stays put", () => {
    draw(
      <Routes>
        <Route
          path="/"
          element={
            <>
              <MButton as="a" href="/p/abc" target="_blank" rel="noreferrer" icon="link">
                Share my work page
              </MButton>
              <MButton to="/ask" disabled>
                Ask about your money
              </MButton>
              <Where />
            </>
          }
        />
        <Route path="/ask" element={<Where />} />
      </Routes>,
    );
    const share = screen.getByRole("link", { name: "Share my work page" });
    expect(share.getAttribute("href")).toBe("/p/abc");
    expect(share.getAttribute("target")).toBe("_blank");
    const ask = screen.getByRole("link", { name: "Ask about your money" });
    expect(ask.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(ask);
    expect(screen.getByTestId("where").textContent).toBe("/");
  });
});

describe("MIconButton", () => {
  it("is named by its label and draws the icon of its variant", () => {
    const onEdit = vi.fn();
    draw(
      <>
        <MIconButton variant="ghost40" label="Edit" onClick={onEdit} />
        <MIconButton variant="square56" label="Speak instead" />
        <MIconButton variant="ghost40" icon="x" label="Close" />
      </>,
    );
    const edit = screen.getByRole("button", { name: "Edit" });
    expect(edit.getAttribute("type")).toBe("button");
    expect(iconsIn(edit)).toEqual(["pencil"]);
    expect(iconsIn(screen.getByRole("button", { name: "Speak instead" }))).toEqual(["mic"]);
    expect(iconsIn(screen.getByRole("button", { name: "Close" }))).toEqual(["x"]);
    fireEvent.click(edit);
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("is a link with `to`", () => {
    draw(<MIconButton variant="square56" label="Speak instead" to="/jobs" />);
    expect(screen.getByRole("link", { name: "Speak instead" }).getAttribute("href")).toBe("/jobs");
  });
});

describe("MBadge and MNote", () => {
  it("carry their tone, icon and word", () => {
    draw(
      <>
        <MBadge tone="warning" icon="package">
          Waiting for parts
        </MBadge>
        <MBadge>Raju</MBadge>
        <MBadge tone="purple">Odd</MBadge>
        <MNote tone="success" icon="check">
          Cost request · OK by Meena, 10:50
        </MNote>
      </>,
    );
    const badge = screen.getByText("Waiting for parts");
    expect(badge.tagName).toBe("SPAN");
    expect(badge.dataset.tone).toBe("warning");
    expect(iconsIn(badge)).toEqual(["package"]);
    expect(screen.getByText("Raju").dataset.tone).toBe("neutral");
    expect(iconsIn(screen.getByText("Raju"))).toEqual([]);
    expect(screen.getByText("Odd").dataset.tone).toBe("neutral");
    const note = screen.getByText("Cost request · OK by Meena, 10:50").parentElement;
    expect(note.dataset.tone).toBe("success");
    expect(iconsIn(note)).toEqual(["check"]);
  });
});

describe("MBackLink", () => {
  it("is a link with the chevron that goes back with its state", () => {
    draw(
      <Routes>
        <Route
          path="/jobs/37"
          element={
            <MBackLink to="/home" state={{ tile: "late" }}>
              Home
            </MBackLink>
          }
        />
        <Route path="/home" element={<Where />} />
      </Routes>,
      { at: "/jobs/37" },
    );
    const back = screen.getByRole("link", { name: "Home" });
    expect(iconsIn(back)).toEqual(["chevron-left"]);
    fireEvent.click(back);
    expect(screen.getByTestId("where").textContent).toBe("/home");
    expect(screen.getByTestId("where").dataset.state).toBe('{"tile":"late"}');
  });
});

describe("titles", () => {
  it("are the right headings", () => {
    draw(
      <>
        <PageTitle24>Pending money</PageTitle24>
        <PageTitle22>Jobs</PageTitle22>
        <ListTitle22 count={7}>Open jobs</ListTitle22>
        <SheetTitle22 id="why">Why not?</SheetTitle22>
        <SheetTitle22 center>KaamKosh needs your mic</SheetTitle22>
        <SectionTitle17 top="6">Updates</SectionTitle17>
        <CardHead title="Month by month" subtitle="Last 6 months" />
        <CardHead title="Work by type" />
      </>,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Pending money" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Jobs" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Open jobs · 7" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Why not?" }).id).toBe("why");
    expect(screen.getByRole("heading", { level: 2, name: "KaamKosh needs your mic" })).toBeTruthy();
    expect(screen.getByText("Updates").tagName).toBe("DIV");
    expect(screen.getByText("Month by month").nextElementSibling.textContent).toBe("Last 6 months");
    expect(screen.getByText("Work by type").nextElementSibling).toBeNull();
  });

  it("leaves the count out when there is none", () => {
    draw(<ListTitle22>Open jobs</ListTitle22>);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Open jobs");
  });
});

describe("MCard", () => {
  it("draws the asked pair as the asked element", () => {
    draw(
      <MCard pad="20" gap="14" as="section" aria-label="Month by month">
        inside
      </MCard>,
    );
    const card = screen.getByRole("region", { name: "Month by month" });
    expect(card.tagName).toBe("SECTION");
    expect(card.dataset.card).toBe("20/14");
    expect(card.textContent).toBe("inside");
  });

  it("falls back to 16/12 for a pair that is not drawn, and says so", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    draw(
      <MCard pad="20" gap="12">
        odd
      </MCard>,
    );
    expect(screen.getByText("odd").dataset.card).toBe("16/12");
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});

describe("row lists", () => {
  it("draw field rows and visit rows", () => {
    draw(
      <>
        <MRowList pad="4">
          <MFieldRow first label="Customer">
            Sharma ji · Sector 12
          </MFieldRow>
          <MFieldRow label="Payment">
            <MBadge tone="success" icon="wallet">
              Paid
            </MBadge>
          </MFieldRow>
        </MRowList>
        <MRowList pad="2">
          <MVisitRow first date="Oct 14" work="pankhe ka regulator badla" amount="₹250" />
          <MVisitRow date="Aug 22" work="switchboard theek kiya" />
        </MRowList>
      </>,
    );
    const fields = document.querySelector('[data-list="4"]');
    expect(within(fields).getByText("Customer").nextElementSibling.textContent).toBe(
      "Sharma ji · Sector 12",
    );
    expect(within(fields).getByText("Payment").nextElementSibling.textContent).toBe("Paid");
    const visits = document.querySelector('[data-list="2"]');
    expect(visits.children).toHaveLength(2);
    expect(visits.children[0].textContent).toBe("Oct 14pankhe ka regulator badla₹250");
    expect(visits.children[1].children).toHaveLength(2);
  });
});

describe("MJobCard", () => {
  it("opens its job and shows number, names, work, who, due day and status", () => {
    draw(
      <Routes>
        <Route path="/" element={<MJobCard job={JOB_NEW} now={NOW} />} />
        <Route path="/jobs/:id" element={<Where />} />
      </Routes>,
    );
    const card = screen.getByRole("link");
    expect(card.getAttribute("href")).toBe("/jobs/37");
    expect(card.dataset.job).toBe("37");
    expect(card.dataset.status).toBe("new");
    expect(card.dataset.late).toBeUndefined();
    expect(within(card).getByText("141")).toBeTruthy();
    expect(within(card).getByText("Sharma ji · Swift")).toBeTruthy();
    expect(within(card).getByText("Noise from the brakes")).toBeTruthy();
    expect(within(card).getByText("Raju")).toBeTruthy();
    expect(within(card).getByText("Due tomorrow")).toBeTruthy();
    expect(within(card).getByText("New").dataset.tone).toBe("info");
    expect(iconsIn(card)).toEqual(["user", "calendar", "plus"]);
    fireEvent.click(card);
    expect(screen.getByTestId("where").textContent).toBe("/jobs/37");
  });

  it("puts the Late badge after the status badge and keeps the due day", () => {
    draw(<MJobCard job={JOB_LATE} now={NOW} />);
    const card = screen.getByRole("link");
    const tones = Array.from(card.querySelectorAll("[data-tone]")).map((b) => b.dataset.tone);
    expect(tones).toEqual(["warning", "danger"]);
    expect(card.dataset.late).toBe("true");
    expect(within(card).getByText("Late")).toBeTruthy();
    expect(within(card).getByText("Due Nov 26")).toBeTruthy();
    expect(iconsIn(card)).toEqual(["user", "calendar", "package", "triangle-alert"]);
  });

  it("keeps names in Latin script on a Hindi screen, with Hindi work and words", () => {
    draw(<MJobCard job={JOB_NEW} now={NOW} />, { lang: "hi" });
    const card = screen.getByRole("link");
    expect(within(card).getByText("Sharma ji · Swift")).toBeTruthy();
    expect(within(card).getByText("Raju")).toBeTruthy();
    expect(within(card).getByText("ब्रेक से आवाज़ आ रही है")).toBeTruthy();
    expect(within(card).getByText("कल तक")).toBeTruthy();
    expect(within(card).getByText("नया")).toBeTruthy();
  });

  it("goes where `to` says with the state, and leaves out what the job lacks", () => {
    const bare = {
      id: 9,
      number: 77,
      customer: null,
      vehicle: "Activa",
      status: "completed",
      due: "2026-11-20",
      assignee: null,
      overdue: false,
      work: null,
    };
    draw(
      <Routes>
        <Route
          path="/"
          element={<MJobCard job={bare} to="/jobs/9?x=1" state={{ from: "home" }} now={NOW} />}
        />
        <Route path="/jobs/:id" element={<Where />} />
      </Routes>,
    );
    const card = screen.getByRole("link");
    expect(card.getAttribute("href")).toBe("/jobs/9?x=1");
    expect(within(card).getByText("Activa")).toBeTruthy();
    expect(within(card).queryByText(/Due/)).toBeNull();
    expect(iconsIn(card)).toEqual(["check"]);
    expect(card.querySelector("[data-tone]").dataset.tone).toBe("success");
    fireEvent.click(card);
    expect(screen.getByTestId("where").dataset.state).toBe('{"from":"home"}');
  });
});

describe("pending money", () => {
  it("the banner links with the amount and the count, in both languages", () => {
    const { unmount } = draw(
      <MPendingBanner to="/pending" label="Pending money" amount={1450} jobs={2} />,
    );
    const banner = screen.getByRole("link");
    expect(banner.getAttribute("href")).toBe("/pending");
    expect(banner.textContent).toBe("Pending money₹1,450 · 2 jobs");
    expect(iconsIn(banner)).toEqual(["clock", "chevron-right"]);
    unmount();
    draw(<MPendingBanner to="/hisaab" label="बाक़ी पैसे" amount={9300} jobs={4} pad="14px 16px" />, {
      lang: "hi",
    });
    expect(screen.getByRole("link").textContent).toBe("बाक़ी पैसे₹9,300 · 4 job");
  });

  it("the row shows the label, the amount and the count apart", () => {
    draw(<MPendingRow to="/pending" label="Pending money" amount={1450} jobs={1} />);
    const row = screen.getByRole("link");
    expect(row.getAttribute("href")).toBe("/pending");
    expect(within(row).getByText("Pending money")).toBeTruthy();
    expect(within(row).getByText("₹1,450")).toBeTruthy();
    expect(within(row).getByText("1 job")).toBeTruthy();
  });
});

describe("figures and bars", () => {
  it("draw their text", () => {
    draw(
      <>
        <MetricLg>₹1,450</MetricLg>
        <MetricLg tabular>₹14,250</MetricLg>
        <MetricMd>₹3,150</MetricMd>
        <MLegend earned="Earned" spent="Spent on parts" />
      </>,
    );
    expect(screen.getByText("₹1,450").tagName).toBe("SPAN");
    expect(screen.getByText("₹14,250")).toBeTruthy();
    expect(screen.getByText("₹3,150")).toBeTruthy();
    expect(screen.getByText("Earned")).toBeTruthy();
    expect(screen.getByText("Spent on parts")).toBeTruthy();
  });

  it("a rank row keeps its amount cell when there is no amount, and clamps the bar", () => {
    draw(
      <>
        <MRankBarRow data-testid="a" label="MCB and fuse" count="5 jobs" amount="₹2,900" pct={60} />
        <MRankBarRow data-testid="b" label="Brakes" count="12 jobs" pct={140} />
        <MRankBarRow data-testid="c" label="Other" count="0 jobs" pct={-3} />
      </>,
    );
    const a = screen.getByTestId("a");
    expect(a.querySelector('[data-part="amount"]').textContent).toBe("₹2,900");
    expect(a.querySelector('[data-part="fill"]').style.width).toBe("60%");
    const b = screen.getByTestId("b");
    expect(b.querySelector('[data-part="amount"]')).not.toBeNull();
    expect(b.querySelector('[data-part="amount"]').textContent).toBe("");
    expect(b.querySelector('[data-part="fill"]').style.width).toBe("100%");
    expect(screen.getByTestId("c").querySelector('[data-part="fill"]').style.width).toBe("0%");
  });

  it("a month row draws both bars and both values", () => {
    draw(
      <MMonthBarRow
        data-testid="jun"
        label="Jun"
        labelWidth="80"
        earned="₹1,28,000"
        spent="₹41,000"
        earnedPct={79}
        spentPct={25.4}
      />,
    );
    const row = screen.getByTestId("jun");
    expect(row.textContent).toBe("Jun₹1,28,000₹41,000");
    expect(row.querySelector('[data-part="earned"]').style.width).toBe("79%");
    expect(row.querySelector('[data-part="spent"]').style.width).toBe("25%");
  });
});

describe("MBottomSheet", () => {
  it("draws nothing while closed", () => {
    draw(
      <MBottomSheet open={false} onClose={() => {}} label="Reply">
        <p>inside</p>
      </MBottomSheet>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText("inside")).toBeNull();
  });

  it("is a named dialog inside the phone column, with the grabber first", () => {
    draw(
      <Host>
        <MBottomSheet open onClose={() => {}} labelledBy="title">
          <SheetTitle22 id="title">Why not?</SheetTitle22>
        </MBottomSheet>
      </Host>,
    );
    const dialog = screen.getByRole("dialog", { name: "Why not?" });
    expect(screen.getByTestId("column").contains(dialog)).toBe(true);
    const sheet = document.querySelector('[data-part="sheet"]');
    expect(sheet.firstElementChild.dataset.part).toBe("grabber");
    expect(sheet.contains(screen.getByRole("heading", { level: 2, name: "Why not?" }))).toBe(true);
  });

  it("takes its name from `label` and its place from `host`", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    draw(
      <MBottomSheet open onClose={() => {}} label="Reply" host={host} gap="14px">
        <p>inside</p>
      </MBottomSheet>,
    );
    expect(host.contains(screen.getByRole("dialog", { name: "Reply" }))).toBe(true);
    host.remove();
  });

  it("Escape closes it", () => {
    const onClose = vi.fn();
    draw(
      <MBottomSheet open onClose={onClose} label="Reply">
        <MButton>OK</MButton>
      </MBottomSheet>,
    );
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a tap on the scrim closes it, unless scrimTap is none", async () => {
    // A dialog starts to listen for taps outside it a moment after it opens.
    const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
    const tap = () => {
      // The scrim is drawn by Modal, just before the dialog.
      const dialog = document.querySelector('[role="dialog"]');
      const scrim = document.querySelector('[data-part="scrim"]') ?? dialog.previousElementSibling;
      fireEvent.pointerDown(scrim, { button: 0, pointerType: "mouse" });
      fireEvent.mouseDown(scrim);
      fireEvent.pointerUp(scrim);
      fireEvent.mouseUp(scrim);
      fireEvent.click(scrim);
    };
    const onClose = vi.fn();
    const { unmount } = draw(
      <MBottomSheet open onClose={onClose} label="Reply">
        <MButton>OK</MButton>
      </MBottomSheet>,
    );
    await settle();
    tap();
    expect(onClose).toHaveBeenCalled();
    unmount();
    onClose.mockClear();
    draw(
      <MBottomSheet open onClose={onClose} label="Saving" scrimTap="none">
        <p>inside</p>
      </MBottomSheet>,
    );
    await settle();
    tap();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("names a closable scrim with scrimLabel and marks the dialog modal", async () => {
    const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
    const onClose = vi.fn();
    const { unmount } = draw(
      <MBottomSheet open onClose={onClose} label="Reply" scrimLabel="Close">
        <MButton>OK</MButton>
      </MBottomSheet>,
    );
    await settle();
    const scrim = document.querySelector('[data-part="scrim"]');
    expect(scrim.tagName).toBe("BUTTON");
    expect(scrim.getAttribute("aria-label")).toBe("Close");
    expect(screen.getByRole("dialog").getAttribute("aria-modal")).toBe("true");
    fireEvent.pointerDown(scrim, { button: 0, pointerType: "mouse" });
    fireEvent.click(scrim);
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
    draw(
      <MBottomSheet open onClose={() => {}} label="Reply">
        <MButton>OK</MButton>
      </MBottomSheet>,
    );
    const plain = document.querySelector('[data-part="scrim"]');
    expect(plain.tagName).toBe("DIV");
    expect(plain.hasAttribute("aria-label")).toBe(false);
  });

  it("lifts above the keyboard", () => {
    draw(
      <MBottomSheet open onClose={() => {}} label="Amount" keyboardInset={280.4}>
        <p>inside</p>
      </MBottomSheet>,
    );
    expect(document.querySelector('[data-part="sheet"]').style.bottom).toBe("280px");
    expect(document.querySelector('[data-part="sheet"]').style.maxHeight).toBe(
      "calc(100% - 328px)", // 48px + 280px, folded by jsdom
    );
  });
});

describe("reply parts", () => {
  it("the head carries tone, icon, title and subtitle", () => {
    draw(
      <>
        <ReplyHead56 tone="success" icon="check" title="Saved" id="reply-title" />
        <ReplyHead56 tone="info" icon="history" title="Sharma ji · Swift" subtitle="Job 141" />
      </>,
    );
    const saved = screen.getByText("Saved");
    expect(saved.id).toBe("reply-title");
    expect(saved.closest("[data-tone]").dataset.tone).toBe("success");
    expect(iconsIn(saved.closest("[data-tone]"))).toEqual(["check"]);
    const history = screen.getByText("Sharma ji · Swift");
    expect(history.nextElementSibling.textContent).toBe("Job 141");
    expect(iconsIn(history.closest("[data-tone]"))).toEqual(["history"]);
  });

  it("the line is a paragraph", () => {
    draw(<ReplyLine size="18">Your recording is kept.</ReplyLine>);
    expect(screen.getByText("Your recording is kept.").tagName).toBe("P");
  });

  it("the speaking row is a button that stops the voice", () => {
    const onStop = vi.fn();
    draw(<SpeakingRow onStop={onStop}>Speaking · tap to stop</SpeakingRow>);
    const row = screen.getByRole("button", { name: "Speaking · tap to stop" });
    expect(row.getAttribute("type")).toBe("button");
    expect(iconsIn(row)).toEqual(["volume-2"]);
    fireEvent.click(row);
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it("the heard line adds the curly quotes", () => {
    draw(<HeardLine>Sharma ji ke yahan pehle kya kiya tha?</HeardLine>);
    const line = screen.getByText("“Sharma ji ke yahan pehle kya kiya tha?”");
    expect(iconsIn(line.parentElement)).toEqual(["mic"]);
  });

  it("a pick row is a button named by its two lines", () => {
    const onPick = vi.fn();
    draw(
      <PickList>
        <PickRow
          title="140 Sharma ji · WagonR"
          subtitle="AC thanda nahi kar raha"
          onClick={onPick}
        />
        <PickRow title="141 Sharma ji · Swift" />
      </PickList>,
    );
    const rows = screen.getAllByRole("button");
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toBe("140 Sharma ji · WagonRAC thanda nahi kar raha");
    expect(iconsIn(rows[0])).toEqual(["chevron-right"]);
    fireEvent.click(rows[0]);
    expect(onPick).toHaveBeenCalledTimes(1);
  });
});

describe("brand", () => {
  it("the header shows the name and the tagline in the screen language", () => {
    const { unmount, container } = draw(<BrandHeader />);
    expect(screen.getByText("KaamKosh")).toBeTruthy();
    expect(screen.getByText("Manage work, remember work, prove work")).toBeTruthy();
    expect(container.querySelector("svg")).toBeTruthy();
    unmount();
    draw(<BrandHeader />, { lang: "hi" });
    expect(screen.getByText("काम संभालें, काम याद रखें, काम साबित करें")).toBeTruthy();
  });

  it("the mark is a mic with a rupee coin", () => {
    const { container } = draw(<BrandMark40 />);
    expect(container.querySelectorAll("svg circle")).toHaveLength(1);
  });
});

describe("fields", () => {
  it("a label names its input, and the helper sits under it", () => {
    draw(<Name />);
    const input = screen.getByLabelText(/Your name/);
    expect(input.tagName).toBe("INPUT");
    expect(input.getAttribute("type")).toBe("text");
    expect(input.getAttribute("placeholder")).toBe("Name");
    fireEvent.change(input, { target: { value: "Ravi Kumar" } });
    expect(input.value).toBe("Ravi Kumar");
    expect(screen.getByText("As your customers know you.")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("an error turns the box red and is written after the label", () => {
    const { container } = draw(
      <MField label="Team code" error="Wrong team code.">
        <MTextInput defaultValue="MSC-000" />
      </MField>,
    );
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe("Wrong team code.");
    expect(iconsIn(alert)).toEqual(["triangle-alert"]);
    const label = container.querySelector("label");
    expect(label.contains(alert)).toBe(false);
    expect(label.nextElementSibling).toBe(alert);
    expect(label.querySelector("[data-invalid]")).not.toBeNull();
    expect(label.querySelector("input").getAttribute("aria-invalid")).toBe("true");
  });

  it("error={true} turns the box red without a line of its own", () => {
    const { container } = draw(
      <MField label="OTP" error>
        <MTextInput type="tel" defaultValue="4827" />
      </MField>,
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(container.querySelector("[data-invalid]")).not.toBeNull();
    expect(container.querySelector("input").getAttribute("type")).toBe("tel");
  });

  it("the shell takes the page's own input", () => {
    draw(
      <MField label="Amount">
        <MInputShell>
          <input aria-label="Rupees" />
        </MInputShell>
      </MField>,
    );
    expect(screen.getByLabelText("Rupees")).toBeTruthy();
  });

  it("the error line can carry another icon", () => {
    draw(<MErrorLine icon="wifi-off">No network.</MErrorLine>);
    expect(iconsIn(screen.getByRole("alert"))).toEqual(["wifi-off"]);
  });

  it("the phone field shows 5 + 5 and gives back bare digits", () => {
    const onDigits = vi.fn();
    draw(<Phone onDigits={onDigits} />);
    const input = screen.getByLabelText(/Mobile number/);
    expect(input.getAttribute("type")).toBe("tel");
    expect(input.getAttribute("inputmode")).toBe("numeric");
    expect(input.getAttribute("autocomplete")).toBe("tel-national");
    expect(screen.getByText("+91")).toBeTruthy();
    fireEvent.change(input, { target: { value: "9000000001" } });
    expect(onDigits).toHaveBeenLastCalledWith("9000000001");
    expect(input.value).toBe("90000 00001");
    fireEvent.change(input, { target: { value: "+91 91234 56789" } });
    expect(onDigits).toHaveBeenLastCalledWith("9123456789");
    expect(input.value).toBe("91234 56789");
    fireEvent.change(input, { target: { value: "09000000002" } });
    expect(onDigits).toHaveBeenLastCalledWith("9000000002");
    fireEvent.change(input, { target: { value: "90000 0000199" } });
    expect(onDigits).toHaveBeenLastCalledWith("9000000001");
    fireEvent.change(input, { target: { value: "900" } });
    expect(input.value).toBe("900");
  });

  it.each([
    ["", ""],
    [null, ""],
    ["98765", "98765"],
    ["98765 43210", "9876543210"],
    ["+91 98765 43210", "9876543210"],
    ["919876543210", "9876543210"],
    ["09876543210", "9876543210"],
    ["9198765432", "9198765432"],
    ["98765-43210-99", "9876543210"],
  ])("mobileDigits(%j) is %j", (typed, digits) => {
    expect(mobileDigits(typed)).toBe(digits);
  });

  it("the text box has three rows and takes what is typed", () => {
    const onChange = vi.fn();
    draw(
      <MField label="Type one sentence" gap="6">
        <MTextArea placeholder="Whose job, what you did, how much" onChange={onChange} />
      </MField>,
    );
    const box = screen.getByLabelText(/Type one sentence/);
    expect(box.tagName).toBe("TEXTAREA");
    expect(box.getAttribute("rows")).toBe("3");
    fireEvent.change(box, { target: { value: "Sharma ji ka switch badla" } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe("the kit gallery", () => {
  const FRAMES = [
    "brand",
    "login",
    "otp",
    "signup-name",
    "perm",
    "job-shop",
    "job-solo",
    "pending",
    "jobs-solo",
    "jobs-shop",
    "hisaab-solo",
    "hisaab-shop",
    "home",
    "mywork",
    "passport",
    "reply-network",
    "reply-history-solo",
    "reply-history-shop",
    "reply-pick",
    "dock-type",
    "sheet-saved",
    "sheet-reason",
  ];
  const frames = () =>
    Array.from(document.querySelectorAll('section[aria-label^="kit m/"]')).map((node) =>
      node.getAttribute("aria-label").slice("kit m/".length),
    );

  it.each(["en", "hi"])("draws every frame in %s, with both sheets closed", (lang) => {
    draw(<MKitFrames />, { lang, at: "/dev/kit" });
    expect(frames()).toEqual(FRAMES);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getAllByText(sampleText(lang, "otp.error"))).toHaveLength(1);
  });

  it("draws one frame alone when asked, and opens a sheet frame", () => {
    draw(<MKitFrames />, { at: "/dev/kit?m=sheet-reason" });
    expect(frames()).toEqual(["sheet-reason"]);
    expect(screen.getByRole("dialog", { name: "Why not?" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
  });

  it("gives Hindi samples the English word where the artboards keep it", () => {
    expect(sampleText("hi", "home.ok")).toBe("OK");
    expect(sampleText("hi", "saved.ok")).toBe("ठीक है");
    expect(sampleText("en", "nothing.here")).toBeUndefined();
  });
});
