// The web kit gallery (DEV only, shown at /dev/kit under the phone section). Each frame draws
// kit parts with one artboard's sample words, in a 1368px box (the white sheet's content width
// at a 1440px window) and in the column the artboard puts them in, so the kit check can compare
// every part with the artboard element it was lifted from. Markup that is not a kit part (a
// reply's head row, a hint row) is copied from the artboard here only to hold the parts.
import { useLang } from "@/i18n/index.jsx";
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
  PanelMicRow,
  PanelShell,
  ReplyCardShell,
  ReplyIconChip,
  SuggestionChip,
  SuggestionList,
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
} from "../index.js";
import { sampleText } from "./samples.js";

const FONT = "Inter, 'Noto Sans Devanagari', system-ui, sans-serif";
// The white sheet of every web artboard: 24px padding around a 1368px content box.
const FRAME = {
  width: "1368px",
  padding: "24px",
  background: "var(--surface)",
  borderRadius: "16px",
  fontFamily: FONT,
  color: "var(--ink)",
  display: "flex",
  flexDirection: "column",
  gap: "20px",
};
// Holds parts at their own width side by side (a column would stretch them).
const ROW = { display: "flex", gap: "8px" };
const CAPTION = { fontSize: "12px", color: "var(--ink-subtle)" };
// The dark top bar the nav brand sits on (en-web-imran-jobs header).
const DARK_BAR = { background: "var(--shell)", padding: "8px 20px" };
// Copied from the artboards, not kit parts.
const REPLY_HEAD = { display: "flex", alignItems: "center", gap: "10px" };
const REPLY_TITLE = { fontSize: "16px", fontWeight: "600", color: "#ffffff" };
const REPLY_LINE = { margin: "0", fontSize: "15px", lineHeight: "1.5", color: "#ffffff" };
const REPLY_ACTIONS = { display: "flex", gap: "8px" };
const HINTS = {
  display: "flex",
  flexWrap: "wrap",
  gap: "12px",
  fontSize: "12px",
  color: "var(--on-shell-muted)",
};
const HINT = { display: "inline-flex", alignItems: "center", gap: "6px" };
const MINI_ROW = { display: "flex", gap: "20px" };
const MINI_GRID = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "12px",
};
const BADGE_PAIR = { display: "flex", gap: "6px" };
const FIELD_LABEL = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  fontSize: "13px",
  color: "var(--ink-muted)",
};
const TIME = { color: "var(--ink-muted)" };
const NAME = { fontWeight: "500" };
const NAME_LINK = { color: "var(--ink)", fontWeight: "500", textDecoration: "none" };
const AMOUNT = { fontWeight: "600", fontVariantNumeric: "tabular-nums" };
const MUTED = { color: "var(--ink-muted)" };
const ASK_INTRO = {
  margin: "0",
  fontSize: "14px",
  lineHeight: "1.55",
  color: "var(--on-shell-muted)",
};
const COMPLAINT_ROW = { display: "flex", gap: "10px", alignItems: "flex-start" };
const COMPLAINT_COL = { display: "flex", flexDirection: "column", gap: "2px" };
const COMPLAINT_META = { fontSize: "13px", color: "var(--ink-muted)" };
const COMPLAINT_TEXT = { fontSize: "15px", fontWeight: "500" };
const ANSWER_P = { margin: "0", fontSize: "15px", lineHeight: "1.55" };
const NA_ROW = { display: "flex", gap: "10px", alignItems: "flex-start" };
const NA_TEXT = { fontSize: "15px", lineHeight: "1.5" };
const HERO = { background: "var(--primary-tint)", padding: "48px", borderRadius: "24px" };
// en-web-login: the card is a column, so the 44px block button stretches as a flex item.
const AUTH_CARD = {
  width: "480px",
  display: "flex",
  flexDirection: "column",
  background: "var(--surface)",
  borderRadius: "16px",
  padding: "32px",
  boxSizing: "border-box",
};
const PASSPORT_WORD = { fontSize: "14px", color: "var(--ink-muted)" };
// en-web-imran-menu: the language block is 292px wide inside the 300px menu.
const MENU_BOX = { width: "292px" };
// en-web-voice-states: four 358px columns, each state a panel.
const STATES = { display: "grid", gridTemplateColumns: "repeat(4, 358px)", gap: "24px" };
const HEARD_LABEL = { fontSize: "13px", color: "var(--on-shell-muted)" };
const HEARD_QUOTE = { fontSize: "15px", lineHeight: "1.5" };
const SAVING = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "14px",
  color: "var(--primary-dark-text)",
};
const DOT_1 = { width: "8px", height: "8px", borderRadius: "999px", background: "var(--primary)" };
const DOT_2 = { ...DOT_1, background: "var(--primary-mid)" };
const DOT_3 = { ...DOT_1, background: "var(--primary-light)" };

function noop() {}

/** One frame: a captioned 1368px sheet named "kit w/<name>". */
function Frame({ name, children }) {
  return (
    <div style={{ maxWidth: "100%", overflowX: "auto" }}>
      <section aria-label={`kit w/${name}`} style={FRAME}>
        <span style={CAPTION}>{`kit w/${name}`}</span>
        {children}
      </section>
    </div>
  );
}

/** The voice panel at rest under a reply (header, mic row, hints), as on en-web-imran-jobs. */
function VoicePanelFrame({ s, children, ring = false }) {
  return (
    <PanelShell label={s("panel.label")} ring={ring}>
      <PanelHeader
        title={s("panel.title")}
        hint={s("panel.hint")}
        hintTitle={s("panel.hintTitle")}
      />
      {children}
      <PanelMicRow>
        <MicButton52 label={s("panel.speak")} onClick={noop} />
        <DarkComposer
          value=""
          onChange={noop}
          onSubmit={noop}
          placeholder={s("panel.placeholder")}
          label={s("panel.sentence")}
          sendLabel={s("panel.send")}
        />
      </PanelMicRow>
      <div style={HINTS}>
        <span style={HINT}>
          <Kbd>Space</Kbd>
          {s("panel.kbdSpeak")}
        </span>
        <span style={HINT}>
          <Kbd>/</Kbd>
          {s("panel.kbdType")}
        </span>
        <span style={HINT}>
          <Kbd>Ctrl Z</Kbd>
          {s("panel.kbdUndo")}
        </span>
      </div>
    </PanelShell>
  );
}

function JobsFrame({ s }) {
  return (
    <Frame name="jobs">
      <div style={DARK_BAR}>
        <WBrandMark size={32} label="KaamKosh" />
      </div>
      <WPageHead
        title={s("jobs.title")}
        subtitle={s("jobs.subtitle")}
        actions={
          <WButton variant="secondary" size={40} icon="list">
            Export
          </WButton>
        }
      />
      <WColumns>
        <WMain>
          <WToolbar>
            <WPillRow>
              <WFilterPill active count={94}>
                {s("jobs.all")}
              </WFilterPill>
              <WFilterPill count={2}>{s("jobs.pending")}</WFilterPill>
              <WFilterPill count={9}>{s("jobs.week")}</WFilterPill>
            </WPillRow>
            <WSearchField value="" onChange={noop} label={s("jobs.search")} />
          </WToolbar>
          <WTableFrame>
            <WTable minWidth={720}>
              <WTHead>
                <WTh>{s("jobs.thTime")}</WTh>
                <WTh>{s("jobs.thCustomer")}</WTh>
                <WTh>{s("jobs.thWork")}</WTh>
                <WTh align="right">Amount</WTh>
                <WTh>{s("jobs.thPayment")}</WTh>
              </WTHead>
              <tbody>
                <WGroupRow colSpan={5}>{s("jobs.today")}</WGroupRow>
                <tr>
                  <WTd highlight>
                    <span style={TIME}>11:40</span>
                  </WTd>
                  <WTd highlight>
                    <a href="#kit" style={NAME_LINK}>
                      Sharma ji · Sector 12
                    </a>{" "}
                    <WBadge tone="primary" icon="check">
                      {s("jobs.justSaved")}
                    </WBadge>
                  </WTd>
                  <WTd highlight>{s("jobs.work1")}</WTd>
                  <WTd align="right" highlight>
                    <span style={AMOUNT}>₹450</span>
                  </WTd>
                  <WTd highlight>
                    <WBadge tone="success" icon="wallet">
                      {s("jobs.paid")}
                    </WBadge>
                  </WTd>
                </tr>
                <tr>
                  <WTd>
                    <span style={TIME}>09:15</span>
                  </WTd>
                  <WTd>
                    <span style={NAME}>Gupta ji</span>
                  </WTd>
                  <WTd>{s("jobs.work2")}</WTd>
                  <WTd align="right">
                    <span style={AMOUNT}>₹400</span>
                  </WTd>
                  <WTd>
                    <WBadge tone="success" icon="wallet">
                      {s("jobs.paid")}
                    </WBadge>
                  </WTd>
                </tr>
                <WGroupRow colSpan={5}>{s("jobs.yesterday")}</WGroupRow>
                <tr>
                  <WTd>
                    <span style={TIME}>17:30</span>
                  </WTd>
                  <WTd>
                    <span style={NAME}>Khanna ji</span>
                  </WTd>
                  <WTd>{s("jobs.work3")}</WTd>
                  <WTd align="right">
                    <span style={AMOUNT}>₹650</span>
                  </WTd>
                  <WTd>
                    <WBadge tone="warning" icon="clock">
                      {s("jobs.pending")}
                    </WBadge>
                  </WTd>
                </tr>
              </tbody>
            </WTable>
          </WTableFrame>
        </WMain>
        <WSide>
          <VoicePanelFrame s={s}>
            <ReplyCardShell>
              <div style={REPLY_HEAD}>
                <ReplyIconChip tone="success" icon="check" />
                <span style={REPLY_TITLE}>{s("jobs.saved")}</span>
              </div>
              <p style={REPLY_LINE}>{s("jobs.savedLine")}</p>
              <FactRows>
                <FactRow label={s("jobs.factCustomer")}>Sharma ji · Sector 12</FactRow>
                <FactRow label={s("jobs.factFinding")}>{s("jobs.finding")}</FactRow>
                <FactRow label={s("jobs.factWork")}>{s("jobs.work1")}</FactRow>
                <FactRow label="Amount">{s("jobs.factAmount")}</FactRow>
              </FactRows>
              <div style={REPLY_ACTIONS}>
                <DarkButton variant="secondary" icon="undo-2">
                  {s("jobs.undo")}
                </DarkButton>
                <DarkButton variant="primary" icon="check">
                  {s("jobs.ok")}
                </DarkButton>
              </div>
            </ReplyCardShell>
          </VoicePanelFrame>
          <WCard pad="20px" gap="10px">
            <WCardHead title={s("jobs.pendingMoney")} />
            <div style={ROW}>
              <WButton variant="secondary" size={32} icon="check">
                {s("jobs.received")}
              </WButton>
            </div>
          </WCard>
          <WCard pad="20px" gap="10px">
            <WCardHead
              title={s("jobs.thisMonth")}
              action={
                <WButton variant="ghost" size={32} icon="chart-column" to="/dev/kit">
                  {s("jobs.hisaab")}
                </WButton>
              }
            />
            <div style={MINI_ROW}>
              <WMiniStat label={s("jobs.earned")} value="₹14,250" />
              <WMiniStat label={s("jobs.jobs")} value="21" />
            </div>
          </WCard>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function JobFrame({ s }) {
  return (
    <Frame name="job">
      <WPageHead
        back={{ to: "/dev/kit", label: s("job.back") }}
        number="141"
        title="Sharma ji · Swift"
        badges={
          <>
            <WBadge tone="success" icon="check">
              {s("job.completed")}
            </WBadge>
            <WBadge tone="success" icon="shield-check">
              {s("job.confirmed")}
            </WBadge>
            <WBadge tone="neutral" icon="rotate-ccw">
              {s("job.repeat")}
            </WBadge>
          </>
        }
        subtitle={s("job.subtitle")}
        actions={
          <>
            <WButton variant="secondary" icon="chevron-left">
              {s("job.previous")}
            </WButton>
            <WButton variant="secondary" icon="chevron-right">
              {s("job.next")}
            </WButton>
          </>
        }
      />
      <WColumns>
        <WMain>
          <WStatGroup>
            <WStatTile label={s("job.with")} value="Raju" small />
            <WStatDivider />
            <WStatTile label={s("job.due")} value={s("job.dueValue")} small />
            <WStatDivider />
            <WStatTile label={s("job.total")} value="₹1,200" />
            <WStatDivider />
            <WStatTile label={s("job.payment")} value={s("job.paymentValue")} small />
          </WStatGroup>
          <WCard pad="16px" gap="14px">
            <div style={COMPLAINT_ROW}>
              <span style={COMPLAINT_COL}>
                <span style={COMPLAINT_META}>{s("job.complaintMeta")}</span>
                <span style={COMPLAINT_TEXT}>{s("job.complaint")}</span>
              </span>
            </div>
          </WCard>
          <WCard pad="20px" gap="14px">
            <WCardHead
              title={s("job.updates")}
              subtitle={s("job.updatesSub")}
              action={
                <WButton variant="ghost" size={32} icon="list">
                  {s("job.showRemoved")}
                </WButton>
              }
            />
          </WCard>
        </WMain>
        <WSide>
          <WCard pad="20px" gap="4px">
            <WCardHead title={s("job.money")} />
          </WCard>
          <PanelShell label={s("panel.label")}>
            <PanelHeader
              title={s("panel.title")}
              hint={s("panel.hint")}
              hintTitle={s("panel.hintTitle")}
            />
            <ContextChip label="Job 141 · Sharma ji · Swift" note={s("job.noName")} />
            <ReplyCardShell>
              <div style={REPLY_HEAD}>
                <ReplyIconChip tone="neutral" icon="lock" />
                <span style={REPLY_TITLE}>{s("job.closed")}</span>
              </div>
            </ReplyCardShell>
          </PanelShell>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function CustomerFrame({ s }) {
  return (
    <Frame name="customer">
      <WPageHead
        back={{ to: "/dev/kit", label: s("customer.back") }}
        title="Sharma ji · Sector 12"
        subtitle={s("customer.since")}
        actions={
          <WButton variant="secondary" icon="users">
            {s("customer.merge")}
          </WButton>
        }
      />
      <WColumns>
        <WMain>
          <WCard>
            <WCardHead
              title={s("customer.when")}
              subtitle={s("customer.selected")}
              action={
                <div style={BADGE_PAIR}>
                  <WBadge tone="success" icon="check">
                    {s("customer.completed")}
                  </WBadge>
                  <WBadge tone="primary" icon="check">
                    {s("customer.justSaved")}
                  </WBadge>
                </div>
              }
            />
            <span style={FIELD_LABEL}>
              {s("customer.finding")}
              <WIconButton label={s("customer.editFinding")} />
            </span>
          </WCard>
        </WMain>
        <WSide>
          <WCard pad="16px" gap="14px">
            <WCardHead title={s("customer.from")} />
            <div style={MINI_GRID}>
              <WMiniStat label={s("customer.jobs")} value="3" />
              <WMiniStat label={s("customer.earned")} value="₹1,050" />
              <WMiniStat label={s("customer.pending")} value="₹0" />
            </div>
          </WCard>
        </WSide>
      </WColumns>
    </Frame>
  );
}

const MONTHS = [
  { key: "06", m: "jun", earned: 12400, spent: 2900, earnedText: "₹12,400", spentText: "₹2,900" },
  { key: "07", m: "jul", earned: 15800, spent: 3600, earnedText: "₹15,800", spentText: "₹3,600" },
  { key: "08", m: "aug", earned: 13200, spent: 3100, earnedText: "₹13,200", spentText: "₹3,100" },
  { key: "09", m: "sep", earned: 17500, spent: 4200, earnedText: "₹17,500", spentText: "₹4,200" },
  { key: "10", m: "oct", earned: 16900, spent: 3800, earnedText: "₹16,900", spentText: "₹3,800" },
  { key: "11", m: "nov", earned: 14250, spent: 3150, earnedText: "₹14,250", spentText: "₹3,150" },
];

function HisaabFrame({ s }) {
  return (
    <Frame name="hisaab">
      <WPageHead
        title={s("hisaab.title")}
        subtitle={s("hisaab.subtitle")}
        actions={
          <WMonthSelect
            value="2026-11"
            onChange={noop}
            label={s("hisaab.month")}
            options={[
              { value: "2026-11", label: s("hisaab.nov") },
              { value: "2026-10", label: s("hisaab.oct") },
            ]}
          />
        }
      />
      <WColumns>
        <WMain>
          <WStatGroup>
            <WStatTile
              label={s("hisaab.earnedTitle")}
              value="₹14,250"
              sub={s("hisaab.earnedSub")}
              icon="indian-rupee"
              tone="primary"
            />
            <WStatDivider />
            <WStatTile
              label={s("hisaab.spentTitle")}
              value="₹3,150"
              sub={s("hisaab.spentSub")}
              icon="package"
              tone="warning"
            />
            <WStatDivider />
            <WStatTile
              label={s("hisaab.keptTitle")}
              value="₹11,100"
              sub={s("hisaab.keptSub")}
              icon="wallet"
              tone="success"
            />
            <WStatDivider />
            <WStatTile
              label={s("hisaab.pendingTitle")}
              value="₹1,450"
              sub={s("hisaab.pendingSub")}
              icon="clock"
              tone="warning"
              to="/dev/kit"
            />
          </WStatGroup>
          <WCard>
            <WCardHead title={s("hisaab.monthly")} subtitle={s("hisaab.monthlySub")} />
            <WLegend
              items={[
                { label: s("hisaab.legendEarned"), color: "primary" },
                { label: s("hisaab.legendSpent"), color: "orange" },
              ]}
            />
            <WTwinBarChart months={MONTHS.map((m) => ({ ...m, label: s(`hisaab.m.${m.m}`) }))} />
          </WCard>
          <WCard>
            <WCardHead title={s("hisaab.byType")} subtitle={s("hisaab.byTypeSub")} />
            <WTableFrame>
              <WTable minWidth={420}>
                <WTHead>
                  <WTh>{s("hisaab.thType")}</WTh>
                  <WTh>{s("hisaab.thJobs")}</WTh>
                  <WTh>{s("hisaab.thMoney")}</WTh>
                </WTHead>
                <tbody>
                  <tr>
                    <WTd>
                      <span style={NAME}>{s("hisaab.wiring")}</span>
                    </WTd>
                    <WTd>
                      <span style={MUTED}>{s("hisaab.wiringJobs")}</span>
                    </WTd>
                    <WTd>
                      <WBarCell pct={100} value="₹4,800" />
                    </WTd>
                  </tr>
                </tbody>
              </WTable>
            </WTableFrame>
          </WCard>
        </WMain>
        <WSide>
          <PanelShell>
            <PanelHeader variant="ask" title={s("hisaab.ask")} />
            <p style={ASK_INTRO}>{s("hisaab.askIntro")}</p>
            <SuggestionList>
              <SuggestionChip onClick={noop}>{s("hisaab.chip1")}</SuggestionChip>
              <SuggestionChip onClick={noop}>{s("hisaab.chip2")}</SuggestionChip>
              <SuggestionChip onClick={noop}>{s("hisaab.chip3")}</SuggestionChip>
            </SuggestionList>
            <PanelMicRow>
              <MicButton52 label={s("panel.speak")} onClick={noop} />
              <DarkComposer
                value=""
                onChange={noop}
                onSubmit={noop}
                placeholder={s("hisaab.askPlaceholder")}
                label={s("panel.sentence")}
                sendLabel={s("panel.send")}
              />
            </PanelMicRow>
          </PanelShell>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function HomeFrame({ s }) {
  return (
    <Frame name="home">
      <WPageHead
        title={s("home.title")}
        subtitle={s("home.subtitle")}
        actions={
          <WButton variant="secondary" size={40} icon="list" to="/dev/kit">
            {s("home.allJobs")}
          </WButton>
        }
      />
      <WColumns>
        <WMain>
          <WStatGroup>
            <WStatTile
              label={s("home.open")}
              value="7"
              sub={s("home.openSub")}
              icon="list"
              tone="info"
              to="/dev/kit"
            />
            <WStatDivider />
            <WStatTile
              label={s("home.late")}
              value="2"
              sub={s("home.lateSub")}
              icon="triangle-alert"
              tone="danger"
              to="/dev/kit"
            />
            <WStatDivider />
            <WStatTile
              label={s("home.parts")}
              value="3"
              sub={s("home.partsSub")}
              icon="package"
              tone="warning"
              to="/dev/kit"
            />
            <WStatDivider />
            <WStatTile
              label={s("home.awaiting")}
              value="2"
              sub={s("home.awaitingSub")}
              icon="shield-check"
              tone="primary"
            />
          </WStatGroup>
          <WCard>
            <WCardHead
              title={s("home.awaitingTitle")}
              subtitle={s("home.awaitingTitleSub")}
              action={
                <WButton variant="primary" icon="check">
                  {s("home.okAll")}
                </WButton>
              }
            />
            <WTableFrame>
              <WTable minWidth={760}>
                <WTHead>
                  <WTh />
                  <WTh>{s("home.thNo")}</WTh>
                  <WTh>{s("home.thCustomer")}</WTh>
                </WTHead>
                <tbody>
                  <tr>
                    <WTd>
                      <WPersonChip name="Raju" />
                    </WTd>
                    <WTd>{s("home.thNo")}</WTd>
                    <WTd>{s("home.thCustomer")}</WTd>
                  </tr>
                </tbody>
              </WTable>
            </WTableFrame>
          </WCard>
          <WCard overflowVisible>
            <WCardHead title={s("home.costTitle")} subtitle={s("home.costSub")} />
            <WBadgeGroup>
              <WBadge tone="warning" icon="indian-rupee">
                {s("home.costBadge")}
              </WBadge>
            </WBadgeGroup>
            <div style={ROW}>
              <WButton variant="secondary" size={32} icon="x" to="/dev/kit">
                {s("home.no")}
              </WButton>
            </div>
          </WCard>
        </WMain>
        <WSide>
          <WCard pad="20px" gap="8px">
            <WCardHead title={s("home.pendingTitle")} />
          </WCard>
          <WCard pad="20px" gap="6px">
            <WCardHead title={s("home.team")} />
          </WCard>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function RajuJobsFrame({ s }) {
  return (
    <Frame name="rajujobs">
      <WColumns>
        <WMain>
          <WTableFrame>
            <WTable minWidth={900}>
              <WTHead>
                <WTh>{s("raju.thNo")}</WTh>
                <WTh>{s("raju.thWith")}</WTh>
                <WTh>{s("raju.thStatus")}</WTh>
              </WTHead>
              <tbody>
                <tr>
                  <WTd>139</WTd>
                  <WTd>
                    <WPersonChip name="Deepak" />
                  </WTd>
                  <WTd>
                    <WBadgeGroup>
                      <WBadge tone="warning" icon="package">
                        {s("raju.parts")}
                      </WBadge>
                      <WBadge tone="danger" icon="triangle-alert">
                        {s("raju.late")}
                      </WBadge>
                    </WBadgeGroup>
                  </WTd>
                </tr>
              </tbody>
            </WTable>
          </WTableFrame>
        </WMain>
        <WSide>
          <WCard pad="20px" gap="8px">
            <WCardHead title={s("raju.withYou")} />
            <div style={ROW}>
              <WBadge tone="info" icon="plus">
                {s("raju.new")}
              </WBadge>
            </div>
          </WCard>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function BoardFrame({ s }) {
  return (
    <Frame name="board">
      <div style={ROW}>
        <WSegmented
          label={s("board.view")}
          value="board"
          onChange={noop}
          items={[
            { value: "table", label: s("board.table"), icon: "list" },
            { value: "board", label: s("board.board"), icon: "chart-column" },
          ]}
        />
        <WSearchField value="" onChange={noop} label={s("board.search")} />
      </div>
    </Frame>
  );
}

function MenuFrame({ s, lang }) {
  return (
    <Frame name="menu">
      <div style={MENU_BOX}>
        <WSegmented
          variant="fill"
          label={s("menu.language")}
          value={lang}
          onChange={noop}
          items={[
            { value: "hi", label: "हिं" },
            { value: "en", label: "EN" },
          ]}
        />
      </div>
    </Frame>
  );
}

function AskFrame({ s }) {
  return (
    <Frame name="ask">
      <div style={ROW}>
        <WButton variant="ghost" size={40} icon="x">
          {s("ask.clear")}
        </WButton>
      </div>
      <WColumns>
        <WMain>
          <WCard pad="18px" gap="12px" narrow>
            <p style={ANSWER_P}>{s("ask.answer")}</p>
          </WCard>
          <WCard pad="16px" gap="14px" narrow>
            <div style={NA_ROW}>
              <span style={NA_TEXT}>{s("ask.notAvailable")}</span>
            </div>
          </WCard>
        </WMain>
        <WSide>
          <WCard>
            <WButton variant="secondary" size={40} icon="chart-column" to="/dev/kit">
              {s("ask.openHisaab")}
            </WButton>
          </WCard>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function StartFrame({ s }) {
  return (
    <>
      <Frame name="login">
        <div style={HERO}>
          <WBrandMark size={36} label="KaamKosh" />
        </div>
        <div style={AUTH_CARD}>
          <WButton variant="primary" size={44} to="/dev/kit">
            {s("login.submit")}
          </WButton>
        </div>
      </Frame>
      <Frame name="passport">
        <WBrandMark size={28} label="KaamKosh">
          <span style={PASSPORT_WORD}>{s("passport.record")}</span>
        </WBrandMark>
      </Frame>
    </>
  );
}

function MyWorkFrame({ s }) {
  return (
    <Frame name="mywork">
      <WColumns>
        <WMain>
          <WStatGroup>
            <WStatTile
              label={s("mywork.done")}
              value="38"
              sub={s("mywork.doneSub")}
              icon="check"
              tone="success"
            />
            <WStatDivider />
            <WStatTile
              label={s("mywork.employer")}
              value="31"
              sub={s("mywork.employerSub")}
              icon="shield-check"
              tone="success"
            />
            <WStatDivider />
            <WStatTile
              label={s("mywork.self")}
              value="7"
              sub={s("mywork.selfSub")}
              icon="user-check"
              tone="info"
            />
          </WStatGroup>
          <WPillRow>
            <WFilterPill active count={38}>
              {s("mywork.all")}
            </WFilterPill>
            <WFilterPill count={31}>{s("mywork.employer")}</WFilterPill>
            <WFilterPill count={7}>{s("mywork.self")}</WFilterPill>
          </WPillRow>
        </WMain>
        <WSide>
          <div style={ROW}>
            <WButton variant="primary" size={40} icon="chevron-right" to="/dev/kit">
              {s("mywork.open")}
            </WButton>
          </div>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function StatesFrame({ s }) {
  const head = (tone, icon, key) => (
    <div style={REPLY_HEAD}>
      <ReplyIconChip tone={tone} icon={icon} />
      <span style={REPLY_TITLE}>{s(key)}</span>
    </div>
  );
  return (
    <Frame name="states">
      <div style={STATES}>
        <PanelShell>
          <ReplyCardShell>{head("success", "check", "states.saved")}</ReplyCardShell>
        </PanelShell>
        <PanelShell>
          <ReplyCardShell>{head("info", "plus", "states.newJob")}</ReplyCardShell>
        </PanelShell>
        <PanelShell>
          <ReplyCardShell>{head("primary", "pencil", "states.changed")}</ReplyCardShell>
        </PanelShell>
        <PanelShell>
          <ReplyCardShell>{head("warning", "triangle-alert", "states.open")}</ReplyCardShell>
        </PanelShell>
        <PanelShell>
          <ReplyCardShell>{head("danger", "circle-help", "states.notUnderstood")}</ReplyCardShell>
        </PanelShell>
        <PanelShell>
          <ReplyCardShell>{head("neutral", "undo-2", "states.removed")}</ReplyCardShell>
        </PanelShell>
        <PanelShell>
          <ReplyCardShell>
            {head("info", "circle-help", "states.found")}
            <p style={REPLY_LINE}>{s("states.foundLine")}</p>
            <JobChoiceList>
              <JobChoiceRow
                title="140 Sharma ji · WagonR"
                subtitle={s("states.choice1Sub")}
                onClick={noop}
              />
            </JobChoiceList>
          </ReplyCardShell>
        </PanelShell>
        <PanelShell>
          <ReplyCardShell gap="10px">
            <span style={HEARD_LABEL}>{s("states.heard")}</span>
            <span style={HEARD_QUOTE}>{s("states.heardQuote")}</span>
            <span style={SAVING}>
              <span style={DOT_1} />
              <span style={DOT_2} />
              <span style={DOT_3} />
              {s("states.saving")}
            </span>
          </ReplyCardShell>
        </PanelShell>
      </div>
    </Frame>
  );
}

function MeenaHisaabFrame({ s }) {
  return (
    <Frame name="meenahisaab">
      <WColumns>
        <WMain />
        <WSide>
          <PanelShell>
            <SuggestionList>
              <SuggestionChip onClick={noop}>{s("meena.chip1")}</SuggestionChip>
              <SuggestionChip onClick={noop}>{s("meena.chip2")}</SuggestionChip>
              <SuggestionChip onClick={noop}>{s("meena.chip3")}</SuggestionChip>
            </SuggestionList>
          </PanelShell>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function SalimFrame({ s }) {
  return (
    <Frame name="salim">
      <WColumns>
        <WMain />
        <WSide>
          <PanelShell label={s("panel.label")}>
            <ReplyCardShell>
              <div style={REPLY_ACTIONS}>
                <DarkButton variant="secondary" icon="chevron-right" to="/dev/kit">
                  {s("salim.openJob")}
                </DarkButton>
                <DarkButton variant="primary" icon="check">
                  {s("jobs.ok")}
                </DarkButton>
              </div>
            </ReplyCardShell>
          </PanelShell>
        </WSide>
      </WColumns>
    </Frame>
  );
}

function ListeningFrame({ s }) {
  return (
    <Frame name="listening">
      <WColumns>
        <WMain />
        <WSide>
          <PanelShell label={s("panel.label")} ring>
            <PanelHeader
              title={s("panel.title")}
              hint={s("panel.hint")}
              hintTitle={s("panel.hintTitle")}
            />
          </PanelShell>
        </WSide>
      </WColumns>
    </Frame>
  );
}

/** WKitFrames(): every web kit frame, in the language of the device. */
export function WKitFrames() {
  const { lang } = useLang();
  const s = (key) => sampleText(lang, key);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
      <JobsFrame s={s} />
      <JobFrame s={s} />
      <CustomerFrame s={s} />
      <HisaabFrame s={s} />
      <HomeFrame s={s} />
      <RajuJobsFrame s={s} />
      <BoardFrame s={s} />
      <MenuFrame s={s} lang={lang} />
      <AskFrame s={s} />
      <StartFrame s={s} />
      <MyWorkFrame s={s} />
      <StatesFrame s={s} />
      <MeenaHisaabFrame s={s} />
      <SalimFrame s={s} />
      <ListeningFrame s={s} />
    </div>
  );
}
