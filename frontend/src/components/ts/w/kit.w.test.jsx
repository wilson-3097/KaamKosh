// @vitest-environment jsdom
// The web kit: what each part is (role, name, element), which icon and tone it carries, and how it
// behaves. Looks are checked against the artboards by the kit gallery, never here.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/index.jsx";
import { WKitFrames } from "./gallery/WKitFrames.jsx";
import {
  ContextChip,
  DarkButton,
  DarkComposer,
  FactRow,
  FactRows,
  JobChoiceList,
  JobChoiceRow,
  Kbd,
  MicButton52,
  PanelHeader,
  PanelMark,
  PanelMicRow,
  PanelShell,
  ReplyCardShell,
  ReplyIconChip,
  SendButton40,
  SuggestionChip,
  SuggestionList,
  twinBarHeight,
  WBackLink,
  WBadge,
  WBadgeGroup,
  WBarCell,
  WBrandMark,
  WButton,
  WCard,
  WCardHead,
  WColumns,
  WFilterPill,
  WGroupRow,
  WIconButton,
  WLegend,
  WMain,
  WMiniStat,
  WMonthSelect,
  WPageHead,
  WPersonChip,
  WPillRow,
  WSearchField,
  WSegmented,
  WSide,
  WStatDivider,
  WStatGroup,
  WStatTile,
  WTable,
  WTableFrame,
  WTd,
  WTHead,
  WTh,
  WToolbar,
  WTwinBarChart,
} from "./index.js";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Draw `node` inside a router and a language, as every screen does. */
function draw(node, { lang = "en" } = {}) {
  return render(
    <LanguageProvider initial={lang}>
      <MemoryRouter>{node}</MemoryRouter>
    </LanguageProvider>,
  );
}

const svgCount = (el) => el.querySelectorAll("svg").length;

function View() {
  const [value, setValue] = useState("board");
  return (
    <WSegmented
      label="View"
      value={value}
      onChange={setValue}
      items={[
        { value: "table", label: "Table", icon: "list" },
        { value: "board", label: "Board", icon: "chart-column" },
      ]}
    />
  );
}

describe("WButton", () => {
  it("is a <button type=button> by default, with its icon before the label", () => {
    const onClick = vi.fn();
    draw(
      <WButton icon="list" onClick={onClick}>
        Export
      </WButton>,
    );
    const button = screen.getByRole("button", { name: "Export" });
    expect(button.getAttribute("type")).toBe("button");
    expect(button.dataset.variant).toBe("secondary");
    expect(button.dataset.size).toBe("40");
    expect(svgCount(button)).toBe(1);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("takes type=submit for a form", () => {
    draw(
      <WButton variant="primary" size={44} type="submit">
        Log in
      </WButton>,
    );
    expect(screen.getByRole("button", { name: "Log in" }).getAttribute("type")).toBe("submit");
  });

  it("is a router link with `to` and a plain anchor with `href`", () => {
    draw(
      <>
        <WButton variant="ghost" size={32} icon="chart-column" to="/hisaab">
          Hisaab
        </WButton>
        <WButton variant="primary" href="/p/abc" target="_blank">
          Open page
        </WButton>
      </>,
    );
    expect(screen.getByRole("link", { name: "Hisaab" }).getAttribute("href")).toBe("/hisaab");
    const open = screen.getByRole("link", { name: "Open page" });
    expect(open.getAttribute("href")).toBe("/p/abc");
    expect(open.getAttribute("target")).toBe("_blank");
  });

  it("falls back to size 40 for a size the variant does not draw", () => {
    draw(
      <WButton variant="ghost" size={44}>
        Clear
      </WButton>,
    );
    expect(screen.getByRole("button", { name: "Clear" }).dataset.size).toBe("40");
  });

  it("stops the tap when disabled or busy, and says busy", () => {
    const onClick = vi.fn();
    draw(
      <>
        <WButton disabled onClick={onClick}>
          OK
        </WButton>
        <WButton busy onClick={onClick}>
          Received
        </WButton>
        <WButton busy to="/jobs" onClick={onClick}>
          All job cards
        </WButton>
      </>,
    );
    const ok = screen.getByRole("button", { name: "OK" });
    const received = screen.getByRole("button", { name: "Received" });
    expect(ok.disabled).toBe(true);
    expect(received.disabled).toBe(true);
    expect(received.getAttribute("aria-busy")).toBe("true");
    const link = screen.getByRole("link", { name: "All job cards" });
    expect(link.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(ok);
    fireEvent.click(link);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("WIconButton", () => {
  it("is a named icon-only button with the pencil", () => {
    const onClick = vi.fn();
    draw(<WIconButton label="Edit Amount" onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Edit Amount" });
    expect(button.getAttribute("type")).toBe("button");
    expect(svgCount(button)).toBe(1);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe("WBadge and WBadgeGroup", () => {
  it("carries its tone and its icon; an unknown tone is neutral", () => {
    draw(
      <WBadgeGroup>
        <WBadge tone="warning" icon="package">
          Waiting for parts
        </WBadge>
        <WBadge tone="danger" icon="triangle-alert">
          Late
        </WBadge>
        <WBadge tone="purple">Odd</WBadge>
      </WBadgeGroup>,
    );
    const parts = screen.getByText("Waiting for parts");
    expect(parts.dataset.tone).toBe("warning");
    expect(svgCount(parts)).toBe(1);
    expect(screen.getByText("Late").dataset.tone).toBe("danger");
    expect(screen.getByText("Odd").dataset.tone).toBe("neutral");
    expect(svgCount(screen.getByText("Odd"))).toBe(0);
  });
});

describe("WBackLink and WPageHead", () => {
  it("draws a plain head: h1, subtitle, actions", () => {
    draw(
      <WPageHead
        title="Jobs"
        subtitle="94 finished jobs · Sat, Nov 28"
        actions={<WButton icon="list">Export</WButton>}
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Jobs" })).toBeTruthy();
    expect(screen.getByText("94 finished jobs · Sat, Nov 28")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Export" })).toBeTruthy();
  });

  it("draws the back link, the muted number, the badges and the id", () => {
    draw(
      <WPageHead
        titleId="job-title"
        back={{ to: "/jobs", label: "Job cards" }}
        number="141"
        title="Sharma ji · Swift"
        badges={<WBadge tone="success">Completed</WBadge>}
      />,
    );
    const back = screen.getByRole("link", { name: "Job cards" });
    expect(back.getAttribute("href")).toBe("/jobs");
    expect(svgCount(back)).toBe(1);
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.textContent).toBe("141 Sharma ji · Swift");
    expect(h1.id).toBe("job-title");
    expect(screen.getByText("Completed")).toBeTruthy();
  });

  it("WBackLink is a router link", () => {
    draw(<WBackLink to="/jobs?filter=pending">Jobs</WBackLink>);
    expect(screen.getByRole("link", { name: "Jobs" }).getAttribute("href")).toBe(
      "/jobs?filter=pending",
    );
  });
});

describe("WColumns, WMain, WSide", () => {
  it("puts the side column in a named <aside>", () => {
    draw(
      <WColumns>
        <WMain>main</WMain>
        <WSide label="Voice and money">side</WSide>
      </WColumns>,
    );
    expect(screen.getByRole("complementary", { name: "Voice and money" }).textContent).toBe("side");
  });
});

describe("WCard and WCardHead", () => {
  it("draws only the drawn pad/gap pairs", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    draw(
      <>
        <WCard pad="20px" gap="10px" data-testid="a" />
        <WCard pad="18px" gap="12px" narrow data-testid="b" />
        <WCard overflowVisible data-testid="c" />
        <WCard pad="12px" gap="3px" data-testid="d" />
        <WCard as="section" aria-label="Cost requests" data-testid="e" />
      </>,
    );
    expect(screen.getByTestId("a").dataset.card).toBe("20/10");
    expect(screen.getByTestId("b").dataset.card).toBe("18/12");
    expect(screen.getByTestId("c").dataset.card).toBe("20/14");
    expect(screen.getByTestId("d").dataset.card).toBe("12/3");
    expect(error).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("region", { name: "Cost requests" })).toBeTruthy();
  });

  it("WCardHead draws title, subtitle and action", () => {
    draw(
      <WCardHead
        title="This month"
        subtitle="Nov 1 – 28"
        action={
          <WButton variant="ghost" size={32} to="/hisaab">
            Hisaab
          </WButton>
        }
      />,
    );
    expect(screen.getByText("This month")).toBeTruthy();
    expect(screen.getByText("Nov 1 – 28")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Hisaab" })).toBeTruthy();
  });
});

describe("WTable", () => {
  it("builds a named table with column headers, cells and a group row", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    draw(
      <WTableFrame>
        <WTable minWidth={720} label="Finished jobs">
          <WTHead>
            <WTh>Time</WTh>
            <WTh align="right">Amount</WTh>
          </WTHead>
          <tbody>
            <WGroupRow colSpan={2}>Today · Sat, Nov 28</WGroupRow>
            <tr>
              <WTd highlight>11:40</WTd>
              <WTd align="right" highlight>
                ₹450
              </WTd>
            </tr>
          </tbody>
        </WTable>
      </WTableFrame>,
    );
    const table = screen.getByRole("table", { name: "Finished jobs" });
    const headers = within(table).getAllByRole("columnheader");
    expect(headers.map((h) => h.textContent)).toEqual(["Time", "Amount"]);
    expect(headers[0].getAttribute("scope")).toBe("col");
    expect(screen.getByText("Today · Sat, Nov 28").getAttribute("colspan")).toBe("2");
    expect(within(table).getAllByRole("cell")).toHaveLength(3);
    expect(error).not.toHaveBeenCalled();
  });

  it("complains in DEV about a width the artboards do not draw", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    draw(
      <WTable minWidth={333}>
        <tbody />
      </WTable>,
    );
    expect(error).toHaveBeenCalledTimes(1);
  });
});

describe("filters", () => {
  it("WFilterPill says pressed and draws its count, 0 included", () => {
    const onClick = vi.fn();
    draw(
      <WToolbar>
        <WPillRow>
          <WFilterPill active count={94} onClick={onClick}>
            All
          </WFilterPill>
          <WFilterPill count={0}>Pending</WFilterPill>
          <WFilterPill>This week</WFilterPill>
        </WPillRow>
      </WToolbar>,
    );
    const all = screen.getByRole("button", { name: "All 94" });
    expect(all.getAttribute("aria-pressed")).toBe("true");
    expect(all.getAttribute("type")).toBe("button");
    expect(screen.getByRole("button", { name: "Pending 0" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
    expect(screen.getByRole("button", { name: "This week" })).toBeTruthy();
    fireEvent.click(all);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("WSegmented is a named group of pressed buttons and reports the value", () => {
    draw(<View />);
    const group = screen.getByRole("group", { name: "View" });
    const table = within(group).getByRole("button", { name: "Table" });
    expect(table.getAttribute("aria-pressed")).toBe("false");
    expect(svgCount(table)).toBe(1);
    fireEvent.click(table);
    expect(table.getAttribute("aria-pressed")).toBe("true");
    expect(within(group).getByRole("button", { name: "Board" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
  });

  it("WSegmented fill draws text only", () => {
    const onChange = vi.fn();
    draw(
      <WSegmented
        variant="fill"
        label="Language"
        value="en"
        onChange={onChange}
        items={[
          { value: "hi", label: "हिं", icon: "list" },
          { value: "en", label: "EN" },
        ]}
      />,
    );
    const hi = screen.getByRole("button", { name: "हिं" });
    expect(svgCount(hi)).toBe(0);
    fireEvent.click(hi);
    expect(onChange).toHaveBeenCalledWith("hi");
  });

  it("WSearchField is a named search box that reports its text", () => {
    const onChange = vi.fn();
    draw(<WSearchField value="" onChange={onChange} label="Search customer or work" />);
    const box = screen.getByRole("searchbox", { name: "Search customer or work" });
    expect(box.getAttribute("placeholder")).toBe("Search customer or work");
    fireEvent.change(box, { target: { value: "Sharma" } });
    expect(onChange).toHaveBeenCalledWith("Sharma");
  });

  it("WMonthSelect is a named select that reports the month", () => {
    const onChange = vi.fn();
    draw(
      <WMonthSelect
        value="2026-11"
        onChange={onChange}
        label="Month"
        options={[
          { value: "2026-11", label: "November 2026" },
          { value: "2026-10", label: "October 2026" },
        ]}
      />,
    );
    const select = screen.getByRole("combobox", { name: "Month" });
    expect(
      within(select)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["November 2026", "October 2026"]);
    fireEvent.change(select, { target: { value: "2026-10" } });
    expect(onChange).toHaveBeenCalledWith("2026-10");
  });
});

describe("stats", () => {
  it("draws tiles, a link tile, dividers and a mini stat", () => {
    const { container } = draw(
      <WStatGroup>
        <WStatTile label="Earned this month" value="₹14,250" sub="21 jobs" icon="indian-rupee" />
        <WStatDivider />
        <WStatTile label="Pending money" value="₹1,450" icon="clock" tone="warning" to="/pending" />
        <WStatDivider />
        <WStatTile label="Due" value="Sun, Nov 29" small />
        <WMiniStat label="Jobs" value="21" />
      </WStatGroup>,
    );
    expect(screen.getByText("21 jobs")).toBeTruthy();
    const link = screen.getByRole("link", { name: /Pending money/ });
    expect(link.getAttribute("href")).toBe("/pending");
    expect(link.querySelector("[data-tone]").dataset.tone).toBe("warning");
    expect(screen.getByText("Earned this month").querySelector("[data-tone]").dataset.tone).toBe(
      "primary",
    );
    expect(svgCount(screen.getByText("Due"))).toBe(0);
    expect(screen.getByText("Sun, Nov 29").tagName).toBe("SPAN");
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Jobs")).toBeTruthy();
  });
});

describe("bars", () => {
  it("twinBarHeight scales to the tallest earned month (180px)", () => {
    expect(twinBarHeight(12400, 17500)).toBe(128);
    expect(twinBarHeight(17500, 17500)).toBe(180);
    expect(twinBarHeight(2900, 17500)).toBe(30);
    expect(twinBarHeight(0, 17500)).toBe(0);
    expect(twinBarHeight(500, 0)).toBe(0);
    expect(twinBarHeight(20000, 17500)).toBe(180);
  });

  it("WTwinBarChart draws one bar per month when spent is null", () => {
    const { container } = draw(
      <WTwinBarChart
        months={[
          { key: "06", label: "Jun", earned: 12400, spent: null, earnedText: "₹12,400" },
          { key: "07", label: "Jul", earned: 9000, spent: null, earnedText: "₹9,000" },
        ]}
      />,
    );
    expect(container.querySelectorAll("[data-bar]")).toHaveLength(2);
    expect(container.querySelectorAll('[data-bar="spent"]')).toHaveLength(0);
  });

  it("WTwinBarChart draws two bars and a label per month", () => {
    const { container } = draw(
      <WTwinBarChart
        months={[
          {
            key: "06",
            label: "Jun",
            earned: 12400,
            spent: 2900,
            earnedText: "₹12,400",
            spentText: "₹2,900",
          },
          {
            key: "09",
            label: "Sep",
            earned: 17500,
            spent: 4200,
            earnedText: "₹17,500",
            spentText: "₹4,200",
          },
        ]}
      />,
    );
    expect(container.querySelectorAll('[data-bar="earned"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-bar="spent"]')).toHaveLength(2);
    expect(container.querySelector('[data-bar="earned"]').style.height).toBe("128px");
    expect(screen.getByText("Sep")).toBeTruthy();
    expect(screen.getByText("₹4,200")).toBeTruthy();
  });

  it("WBarCell clamps its share and shows the value; WLegend names its series", () => {
    const { container } = draw(
      <>
        <WBarCell pct={140} value="₹4,800" />
        <WBarCell pct={-3} value="₹0" />
        <WLegend
          items={[
            { label: "Earned", color: "primary" },
            { label: "Spent on parts", color: "orange" },
          ]}
        />
      </>,
    );
    const fills = [...container.querySelectorAll("div > div > div")].filter((d) => d.style.width);
    expect(fills.map((d) => d.style.width)).toEqual(["100%", "0%"]);
    expect(screen.getByText("₹4,800")).toBeTruthy();
    expect(screen.getByText("Spent on parts")).toBeTruthy();
  });
});

describe("person and brand", () => {
  it("WPersonChip shows the initial and the name", () => {
    draw(<WPersonChip name="deepak" />);
    expect(screen.getByText("D")).toBeTruthy();
    expect(screen.getByText("deepak")).toBeTruthy();
  });

  it("WBrandMark shows the word and what follows it", () => {
    const { container } = draw(
      <WBrandMark size={28} label="KaamKosh">
        <span>· Work record</span>
      </WBrandMark>,
    );
    expect(screen.getByText("KaamKosh")).toBeTruthy();
    expect(screen.getByText("· Work record")).toBeTruthy();
    expect(svgCount(container)).toBe(1);
  });
});

describe("dark panel", () => {
  it("PanelShell is a named region only when given a label", () => {
    draw(
      <>
        <PanelShell label="Voice" ring>
          <PanelHeader
            title="Speak or type"
            hint="Silent here"
            hintTitle="Replies are shown, not spoken, on a wide screen"
          />
        </PanelShell>
        <PanelShell data-testid="ask">
          <PanelHeader variant="ask" title="Ask" hint="never drawn" />
        </PanelShell>
      </>,
    );
    const voice = screen.getByRole("region", { name: "Voice" });
    expect(within(voice).getByText("Silent here").getAttribute("title")).toBe(
      "Replies are shown, not spoken, on a wide screen",
    );
    const ask = screen.getByTestId("ask");
    expect(ask.hasAttribute("aria-label")).toBe(false);
    expect(within(ask).queryByText("never drawn")).toBeNull();
    expect(svgCount(ask)).toBe(1);
  });

  it("PanelMark draws one icon, hidden from screen readers", () => {
    const { container } = draw(<PanelMark icon="message-circle" />);
    expect(container.firstChild.getAttribute("aria-hidden")).toBe("true");
    expect(svgCount(container)).toBe(1);
  });

  it("DarkButton is a button, a link with `to`, and stops when disabled", () => {
    const onClick = vi.fn();
    draw(
      <div>
        <DarkButton variant="secondary" icon="undo-2" onClick={onClick}>
          Undo
        </DarkButton>
        <DarkButton icon="check" disabled onClick={onClick}>
          OK
        </DarkButton>
        <DarkButton variant="secondary" icon="chevron-right" to="/jobs/37">
          Open job 141
        </DarkButton>
      </div>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "OK" }).disabled).toBe(true);
    expect(screen.getByRole("link", { name: "Open job 141" }).getAttribute("href")).toBe(
      "/jobs/37",
    );
  });

  it("MicButton52 and SendButton40 are named icon buttons", () => {
    const speak = vi.fn();
    draw(
      <PanelMicRow>
        <MicButton52 label="Speak" onClick={speak} />
        <SendButton40 label="Send" />
      </PanelMicRow>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Speak" }));
    expect(speak).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Send" }).getAttribute("type")).toBe("button");
  });
});

function Composer({ onSubmit, busy = false }) {
  const [value, setValue] = useState("");
  return (
    <DarkComposer
      value={value}
      onChange={setValue}
      onSubmit={onSubmit}
      placeholder="Say or type: whose job, what you did, how much"
      label="Sentence"
      sendLabel="Send"
      busy={busy}
    />
  );
}

describe("DarkComposer", () => {
  it("sends the trimmed text on Enter and on Send, never empty", () => {
    const onSubmit = vi.fn();
    draw(<Composer onSubmit={onSubmit} />);
    const input = screen.getByRole("textbox", { name: "Sentence" });
    expect(input.getAttribute("placeholder")).toBe(
      "Say or type: whose job, what you did, how much",
    );
    expect(input.className).toBe("dk");
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "  Sharma ji 300 liye  " } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSubmit).toHaveBeenLastCalledWith("Sharma ji 300 liye");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it("ignores Shift+Enter and Enter during IME composition", () => {
    const onSubmit = vi.fn();
    draw(<Composer onSubmit={onSubmit} />);
    const input = screen.getByRole("textbox", { name: "Sentence" });
    fireEvent.change(input, { target: { value: "naya job" } });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("does not send while busy, and the send button says so", () => {
    const onSubmit = vi.fn();
    draw(<Composer onSubmit={onSubmit} busy />);
    const input = screen.getByRole("textbox", { name: "Sentence" });
    fireEvent.change(input, { target: { value: "OK sab" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Send" }).disabled).toBe(true);
  });
});

describe("reply parts", () => {
  it("ReplyIconChip carries its dark tone; an unknown tone is neutral", () => {
    const { container } = draw(
      <ReplyCardShell>
        <ReplyIconChip tone="danger" icon="wifi-off" />
        <ReplyIconChip tone="nope" icon="lock" />
      </ReplyCardShell>,
    );
    const chips = container.querySelectorAll("[data-tone]");
    expect([...chips].map((c) => c.dataset.tone)).toEqual(["danger", "neutral"]);
    expect(chips[0].getAttribute("aria-hidden")).toBe("true");
    expect(svgCount(chips[0])).toBe(1);
  });

  it("FactRows draw label and value pairs", () => {
    draw(
      <FactRows>
        <FactRow label="Job">141 · Sharma ji · Swift</FactRow>
        <FactRow label="Estimate">₹1,500 · not added</FactRow>
      </FactRows>,
    );
    expect(screen.getByText("Estimate").nextSibling.textContent).toBe("₹1,500 · not added");
  });

  it("JobChoiceRow is a button named by its lines", () => {
    const onClick = vi.fn();
    draw(
      <JobChoiceList>
        <JobChoiceRow
          title="140 Sharma ji · WagonR"
          subtitle="AC thanda nahi kar raha"
          onClick={onClick}
        />
      </JobChoiceList>,
    );
    const row = screen.getByRole("button", { name: /140 Sharma ji · WagonR/ });
    expect(row.getAttribute("type")).toBe("button");
    expect(svgCount(row)).toBe(1);
    fireEvent.click(row);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("ContextChip writes the job, one space, then the note", () => {
    const { container } = draw(
      <ContextChip label="Job 141 · Sharma ji · Swift" note="· no name needed" />,
    );
    expect(container.textContent).toBe("Job 141 · Sharma ji · Swift · no name needed");
    expect(svgCount(container)).toBe(1);
  });

  it("Kbd is a <kbd> and SuggestionChip a button", () => {
    const onClick = vi.fn();
    draw(
      <>
        <Kbd>Ctrl Z</Kbd>
        <SuggestionList>
          <SuggestionChip onClick={onClick}>Kiska paisa baaki hai?</SuggestionChip>
        </SuggestionList>
      </>,
    );
    expect(screen.getByText("Ctrl Z").tagName).toBe("KBD");
    fireEvent.click(screen.getByRole("button", { name: "Kiska paisa baaki hai?" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('SuggestionChip box="content" is content-box, the default is not', () => {
    draw(
      <>
        <SuggestionChip box="content">Solo</SuggestionChip>
        <SuggestionChip>Team</SuggestionChip>
      </>,
    );
    expect(getComputedStyle(screen.getByRole("button", { name: "Solo" })).boxSizing).toBe(
      "content-box",
    );
    expect(getComputedStyle(screen.getByRole("button", { name: "Team" })).boxSizing).not.toBe(
      "content-box",
    );
  });
});

describe("gallery", () => {
  it.each(["en", "hi"])("draws every frame in %s", (lang) => {
    draw(<WKitFrames />, { lang });
    const names = screen.getAllByRole("region").map((r) => r.getAttribute("aria-label"));
    for (const frame of [
      "jobs",
      "job",
      "customer",
      "hisaab",
      "home",
      "rajujobs",
      "board",
      "menu",
      "ask",
      "login",
      "passport",
      "mywork",
      "states",
      "meenahisaab",
      "salim",
      "listening",
    ]) {
      expect(names).toContain(`kit w/${frame}`);
    }
  });
});
