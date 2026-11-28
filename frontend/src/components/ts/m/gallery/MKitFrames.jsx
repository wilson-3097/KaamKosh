// The phone kit gallery (DEV only, shown at /dev/kit). Each frame draws kit parts with an
// artboard's sample words inside a box as wide as the artboard gives them, so the kit check
// script can compare every part with the artboard element it was lifted from.
// "?m=<frame>" in the address draws one frame alone; the two sheet frames open only that way.
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FONT } from "@/components/ts/tokens.js";
import { useLang } from "@/i18n/index.jsx";
import { istDay } from "@/lib/format.js";
import {
  BrandHeader,
  CardHead,
  CardTitle17,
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
  PageTitle22,
  PageTitle24,
  PickList,
  PickRow,
  ReplyHead56,
  ReplyLine,
  SectionTitle17,
  SheetTitle22,
  SpeakingRow,
} from "../index.js";
import { samplesFor } from "./samples.js";

// What a phone column gives its children: the artboards' root text settings, written out so
// nothing of the gallery page around a frame leaks into it.
const TEXT = {
  fontFamily: FONT,
  fontSize: "16px",
  fontWeight: "400",
  lineHeight: "normal",
  letterSpacing: "normal",
  textAlign: "start",
  color: "var(--ink)",
};
const SECTION = { display: "flex", flexDirection: "column", gap: "8px", alignItems: "flex-start" };
const CAPTION = { font: "12px/16px ui-monospace, monospace", color: "#707070" };
const WRAP = { display: "flex", flexWrap: "wrap", gap: "32px", alignItems: "flex-start" };
// The artboards' phone column (en-reply-saved root), for the two sheet frames.
const COLUMN = {
  width: "390px",
  height: "844px",
  boxSizing: "border-box",
  background: "var(--shell)",
  display: "flex",
  flexDirection: "column",
  position: "relative",
  overflow: "hidden",
  ...TEXT,
};
const ROW = { display: "flex" };
const ROW_10 = { display: "flex", gap: "10px" };
const ROW_12 = { display: "flex", gap: "12px" };
const ROW_WRAP_10 = { display: "flex", gap: "10px", flexWrap: "wrap" };
const STACK_10 = { display: "flex", flexDirection: "column", gap: "10px" };
const BADGE_ROW = { display: "flex", flexWrap: "wrap", gap: "6px" };
const MUTED_16 = { fontSize: "16px", color: "var(--ink-muted)" };

/** One labelled box of the gallery. `box` is the artboard region the parts sit in. */
function Frame({ id, board, box, children }) {
  return (
    <section aria-label={`kit m/${id}`} style={SECTION}>
      <code style={CAPTION}>{`m/${id} (${board})`}</code>
      <div
        style={{
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          background: "var(--surface)",
          ...TEXT,
          ...box,
        }}
      >
        {children}
      </div>
    </section>
  );
}

// The regions of the artboards: page bodies (390 wide), the bottom sheet's inside, the dock.
const BODY_12 = { width: "390px", padding: "20px", gap: "12px" };
const BODY_14 = { width: "390px", padding: "20px", gap: "14px" };
const BODY_HISAAB = { width: "390px", padding: "20px 20px 28px", gap: "14px" };
const BODY_LOGIN = { width: "390px", padding: "28px 24px", gap: "20px" };
const BODY_START = { width: "390px", padding: "24px 24px", gap: "18px" };
const SHEET_16 = { width: "390px", padding: "10px 20px 24px", gap: "16px" };
const SHEET_14 = { width: "390px", padding: "10px 20px 24px", gap: "14px" };
const DOCK_TYPE = { width: "390px", padding: "14px 20px 20px", gap: "10px" };
const HEADER = { width: "390px", background: "var(--shell)" };
const PASSPORT = {
  width: "390px",
  padding: "20px",
  gap: "14px",
  background: "var(--surface-page)",
};
// A card of the en-replies board is 321px wide with an 18px padding and a 1px border.
const BOARD_CARD = { width: "283px", gap: "12px" };

/** A phone column with one bottom sheet in it. The sheet is open only when the frame is asked for. */
function SheetFrame({ id, board, open, children }) {
  const [column, setColumn] = useState(null);
  return (
    <section aria-label={`kit m/${id}`} style={SECTION}>
      <code style={CAPTION}>{`m/${id} (${board})`}</code>
      {open ? (
        <div ref={setColumn} style={COLUMN}>
          <ColumnHostContext.Provider value={column}>{children}</ColumnHostContext.Provider>
        </div>
      ) : (
        <a href={`?m=${id}`} style={CAPTION}>{`open ?m=${id}`}</a>
      )}
    </section>
  );
}

/** The phone section of the kit gallery. */
export function MKitFrames() {
  const { lang } = useLang();
  const [params] = useSearchParams();
  const only = params.get("m");
  const s = samplesFor(lang);
  const show = (id) => !only || only === id;
  const tomorrow = istDay(new Date(Date.now() + 24 * 60 * 60 * 1000));
  const job141 = {
    id: 37,
    number: 141,
    customer: "Sharma ji",
    vehicle: "Swift",
    status: "new",
    due: tomorrow,
    assignee: "Raju",
    overdue: false,
    work: { en: s.jobsShop.work141, hi: s.jobsShop.work141 },
  };
  const job139 = {
    id: 35,
    number: 139,
    customer: "Khan sahab",
    vehicle: "Splendor",
    status: "waiting_parts",
    due: "2025-11-26",
    assignee: "Deepak",
    overdue: true,
    work: { en: s.jobsShop.work139, hi: s.jobsShop.work139 },
  };

  return (
    <div data-kit="m" style={WRAP}>
      {show("brand") ? (
        <Frame id="brand" board="login" box={HEADER}>
          <BrandHeader />
        </Frame>
      ) : null}

      {show("login") ? (
        <Frame id="login" board="login" box={BODY_LOGIN}>
          <PageTitle24>{s.login.title}</PageTitle24>
          <MField label={s.login.mobile}>
            <MPhoneField value="" placeholder={s.login.digits} onChange={() => {}} />
          </MField>
          <MButton>{s.login.submit}</MButton>
        </Frame>
      ) : null}

      {show("otp") ? (
        <Frame id="otp" board="otp" box={BODY_START}>
          <MBackLink to="/dev/kit">{s.otp.back}</MBackLink>
          <PageTitle24>{s.otp.title}</PageTitle24>
          <MErrorLine>{s.otp.error}</MErrorLine>
          <MButton>{s.otp.submit}</MButton>
        </Frame>
      ) : null}

      {show("signup-name") ? (
        <Frame id="signup-name" board="signup-name" box={BODY_START}>
          <MField label={s.signupName.name}>
            <MTextInput defaultValue="Ravi" placeholder={s.signupName.namePh} />
          </MField>
          <MField label={s.signupName.mobile} helper={s.signupName.helper}>
            <MPhoneField value="9123456789" onChange={() => {}} />
          </MField>
        </Frame>
      ) : null}

      {show("perm") ? (
        <Frame id="perm" board="mic-permission" box={SHEET_16}>
          <SheetTitle22 center>{s.perm.title}</SheetTitle22>
          <div style={STACK_10}>
            <MButton icon="mic">{s.perm.allow}</MButton>
            <MButton variant="secondary" icon="keyboard">
              {s.perm.type}
            </MButton>
          </div>
        </Frame>
      ) : null}

      {show("job-shop") ? (
        <Frame id="job-shop" board="raju-job141" box={BODY_12}>
          <div style={BADGE_ROW}>
            <MBadge tone="success" icon="check">
              {s.job.completed}
            </MBadge>
            <MBadge tone="success" icon="shield-check">
              {s.job.confirmed}
            </MBadge>
            <MBadge tone="neutral" icon="rotate-ccw">
              {s.job.repeat}
            </MBadge>
          </div>
          <MRowList pad="4">
            <MFieldRow first label={s.job.assigned}>
              {s.job.assignedValue}
            </MFieldRow>
            <MFieldRow label={s.job.due}>{s.job.dueValue}</MFieldRow>
            <MFieldRow label={s.job.complaint}>{s.job.complaintValue}</MFieldRow>
            <MFieldRow label={s.job.total}>{s.job.totalValue}</MFieldRow>
            <MFieldRow label={s.job.payment}>
              <MBadge tone="success" icon="wallet">
                {s.job.paid}
              </MBadge>
            </MFieldRow>
          </MRowList>
          <SectionTitle17 top="6">{s.job.updates}</SectionTitle17>
          <div style={BADGE_ROW}>
            <MBadge tone="info" icon="plus">
              {s.job.new}
            </MBadge>
            <MBadge tone="primary" icon="wrench">
              {s.job.inProgress}
            </MBadge>
          </div>
          {/* On the artboard the notes sit in a timeline entry: 350 less the 16px dot and 14px gap. */}
          <div style={{ width: "320px", display: "flex", flexDirection: "column", gap: "6px" }}>
            <MNote tone="success" icon="check">
              {s.job.noteOk}
            </MNote>
            <MNote tone="neutral" icon="pencil">
              {s.job.noteChanged}
            </MNote>
          </div>
        </Frame>
      ) : null}

      {show("job-solo") ? (
        <Frame id="job-solo" board="imran-job" box={BODY_12}>
          <MRowList pad="4">
            <MFieldRow first label={s.soloJob.finding}>
              <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ flex: "1" }}>{s.soloJob.findingValue}</span>
                <MIconButton variant="ghost40" label={s.soloJob.edit} />
              </span>
            </MFieldRow>
            <MFieldRow label={s.soloJob.work}>
              <span style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ flex: "1" }}>{s.soloJob.workValue}</span>
                <MIconButton variant="ghost40" label={s.soloJob.edit} />
              </span>
            </MFieldRow>
          </MRowList>
          <SectionTitle17 top="4">{s.soloJob.earlier}</SectionTitle17>
          <MRowList pad="2">
            <MVisitRow
              first
              date={s.soloJob.visit1Date}
              work={s.soloJob.visit1Work}
              amount={s.soloJob.visit1Amount}
            />
            <MVisitRow
              date={s.soloJob.visit2Date}
              work={s.soloJob.visit2Work}
              amount={s.soloJob.visit2Amount}
            />
          </MRowList>
        </Frame>
      ) : null}

      {show("pending") ? (
        <Frame id="pending" board="imran-pending" box={BODY_12}>
          <MBackLink to="/dev/kit">{s.pending.back}</MBackLink>
          <PageTitle24>{s.pending.title}</PageTitle24>
          <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
            <MetricLg>{s.pending.amount}</MetricLg>
            <span style={{ fontSize: "17px", color: "var(--ink-muted)" }}>{s.pending.from}</span>
          </div>
          <MCard pad="16" gap="12">
            <MButton variant="secondary" size="48" icon="check">
              {s.pending.mark}
            </MButton>
          </MCard>
        </Frame>
      ) : null}

      {show("jobs-solo") ? (
        <Frame id="jobs-solo" board="imran-jobs" box={BODY_12}>
          <PageTitle22>{s.jobsSolo.title}</PageTitle22>
          <MPendingBanner to="/dev/kit" label={s.jobsSolo.pending} amount={1450} jobs={2} />
          <MCard pad="16" gap="4">
            <div style={{ fontSize: "16px", fontWeight: "600", color: "var(--ink-muted)" }}>
              {s.jobsSolo.today}
            </div>
          </MCard>
        </Frame>
      ) : null}

      {show("jobs-shop") ? (
        <Frame id="jobs-shop" board="raju-jobs" box={BODY_12}>
          <ListTitle22 count={7}>{s.jobsShop.title}</ListTitle22>
          <MJobCard job={job141} to="/dev/kit" />
          <MJobCard job={job139} to="/dev/kit" />
        </Frame>
      ) : null}

      {show("hisaab-solo") ? (
        <Frame id="hisaab-solo" board="imran-hisaab" box={BODY_HISAAB}>
          <MCard pad="20" gap="8">
            <CardHead title={s.hisaab.earnedTitle} />
            <MetricLg tabular>{s.hisaab.earned}</MetricLg>
          </MCard>
          <MCard pad="20" gap="8">
            <MetricMd>{s.hisaab.spent}</MetricMd>
          </MCard>
          <MPendingRow to="/dev/kit" label={s.hisaab.pending} amount={1450} jobs={2} />
          <MCard pad="20" gap="14">
            <CardHead title={s.hisaab.monthTitle} subtitle={s.hisaab.monthSub} />
            <MLegend earned={s.hisaab.legendEarned} spent={s.hisaab.legendSpent} />
            <MMonthBarRow
              label={s.hisaab.jun}
              labelWidth="56"
              earned={s.hisaab.junEarned}
              spent={s.hisaab.junSpent}
              earnedPct={71}
              spentPct={17}
            />
          </MCard>
          <MCard pad="20" gap="14">
            <CardHead title={s.hisaab.typeTitle} subtitle={s.hisaab.typeSub} />
            <MRankBarRow
              label={s.hisaab.rankLabel}
              count={s.hisaab.rankCount}
              amount={s.hisaab.rankAmount}
              pct={60}
            />
          </MCard>
          <MButton icon="mic" to="/dev/kit">
            {s.hisaab.ask}
          </MButton>
        </Frame>
      ) : null}

      {show("hisaab-shop") ? (
        <Frame id="hisaab-shop" board="meena-hisaab" box={BODY_HISAAB}>
          <MCard pad="20" gap="14">
            <MMonthBarRow
              label={s.hisaabShop.jun}
              labelWidth="80"
              earned={s.hisaabShop.junEarned}
              spent={s.hisaabShop.junSpent}
              earnedPct={79}
              spentPct={25}
            />
          </MCard>
        </Frame>
      ) : null}

      {show("home") ? (
        <Frame id="home" board="meena-home" box={BODY_14}>
          <PageTitle22>{s.home.title}</PageTitle22>
          <MCard pad="16" gap="10">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <CardTitle17>{s.home.awaiting}</CardTitle17>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "12px",
                padding: "12px 0",
                borderTop: "1px solid var(--line)",
              }}
            >
              <div style={{ flex: "1", minWidth: "0" }} />
              <MButton variant="secondary" size="48" icon="check">
                {s.home.ok}
              </MButton>
            </div>
            <MButton icon="check">{s.home.okAll}</MButton>
          </MCard>
          <MCard pad="16" gap="10">
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <MBadge tone="warning" icon="indian-rupee">
                {s.home.cost}
              </MBadge>
            </div>
            <div style={ROW_10}>
              <MButton variant="secondary" size="48" flex icon="x" to="/dev/kit">
                {s.home.no}
              </MButton>
              <MButton variant="secondary" size="48" flex icon="check">
                {s.home.ok}
              </MButton>
            </div>
          </MCard>
          <MPendingBanner
            to="/dev/kit"
            label={s.home.pending}
            amount={9300}
            jobs={4}
            pad="14px 16px"
          />
          <MButton variant="secondary" size="48" icon="list">
            {s.home.all}
          </MButton>
        </Frame>
      ) : null}

      {show("mywork") ? (
        <Frame id="mywork" board="raju-mera-kaam" box={BODY_12}>
          <MCard pad="16" gap="12">
            <MButton variant="secondary" size="48" icon="link" as="a" href="/p/sample">
              {s.mywork.share}
            </MButton>
          </MCard>
          <MRowList pad="2">
            <div
              style={{ display: "flex", flexDirection: "column", gap: "6px", padding: "12px 0" }}
            >
              <div>
                <MBadge tone="info" icon="user-check">
                  {s.mywork.self}
                </MBadge>
              </div>
            </div>
          </MRowList>
          <div>
            <MBadge tone="success" icon="shield-check">
              {s.mywork.employer}
            </MBadge>
          </div>
        </Frame>
      ) : null}

      {show("passport") ? (
        <Frame id="passport" board="raju-passport" box={PASSPORT}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: "10px",
            }}
          >
            <MCard pad="14" gap="2">
              <span style={MUTED_16}>{s.passport.completed}</span>
              <span style={{ fontSize: "24px", fontWeight: "600" }}>
                {s.passport.completedValue}
              </span>
            </MCard>
            <MCard pad="14" gap="2">
              <span style={MUTED_16}>{s.passport.attested}</span>
              <span style={{ fontSize: "24px", fontWeight: "600" }}>
                {s.passport.attestedValue}
              </span>
            </MCard>
          </div>
          <MCard pad="20" gap="14">
            <CardHead title={s.passport.typeTitle} />
            <MRankBarRow label={s.passport.brakes} count={s.passport.brakesCount} pct={100} />
          </MCard>
          <MCard pad="20" gap="6">
            <CardHead title={s.passport.recent} />
          </MCard>
        </Frame>
      ) : null}

      {show("reply-network") ? (
        <Frame id="reply-network" board="network" box={SHEET_16}>
          <ReplyHead56 tone="danger" icon="wifi-off" title={s.network.title} />
          <ReplyLine size="18">{s.network.line}</ReplyLine>
          <div style={ROW_12}>
            <MButton variant="secondary" flex icon="keyboard">
              {s.network.type}
            </MButton>
            <MButton flex icon="rotate-ccw">
              {s.network.retry}
            </MButton>
          </div>
        </Frame>
      ) : null}

      {show("reply-history-solo") ? (
        <Frame id="reply-history-solo" board="imran-history" box={SHEET_16}>
          <HeardLine>{s.historySolo.heard}</HeardLine>
          <ReplyHead56 tone="info" icon="history" title={s.historySolo.title} />
          <ReplyLine>{s.historySolo.line}</ReplyLine>
          <SpeakingRow onStop={() => {}}>{s.historySolo.speaking}</SpeakingRow>
          <MRowList pad="2">
            <MVisitRow
              first
              date={s.soloJob.visit1Date}
              work={s.soloJob.visit1Work}
              amount={s.soloJob.visit1Amount}
            />
            <MVisitRow
              date={s.soloJob.visit2Date}
              work={s.soloJob.visit2Work}
              amount={s.soloJob.visit2Amount}
            />
          </MRowList>
          <div style={ROW}>
            <MButton flex icon="check">
              {s.historySolo.ok}
            </MButton>
          </div>
        </Frame>
      ) : null}

      {show("reply-history-shop") ? (
        <Frame id="reply-history-shop" board="salim-history" box={SHEET_14}>
          <ReplyHead56
            tone="info"
            icon="history"
            title={s.historyShop.title}
            subtitle={s.historyShop.sub}
          />
          <MNote tone="primary" icon="wrench">
            {s.historyShop.note}
          </MNote>
        </Frame>
      ) : null}

      {show("reply-pick") ? (
        <Frame id="reply-pick" board="replies" box={BOARD_CARD}>
          <PickList>
            <PickRow title={s.pick.t1} subtitle={s.pick.s1} />
            <PickRow title={s.pick.t2} subtitle={s.pick.s2} />
          </PickList>
          <div style={BADGE_ROW}>
            <MBadge tone="info" icon="plus">
              {s.pick.new}
            </MBadge>
            <MBadge tone="neutral" icon="user">
              {s.pick.who}
            </MBadge>
            <MBadge tone="neutral" icon="calendar">
              {s.pick.due}
            </MBadge>
          </div>
          <div style={ROW_WRAP_10}>
            <MButton variant="secondary" size="48" flex icon="undo-2">
              {s.pick.undo}
            </MButton>
            <MButton size="48" flex icon="check">
              {s.pick.ok}
            </MButton>
          </div>
        </Frame>
      ) : null}

      {show("dock-type") ? (
        <Frame id="dock-type" board="type-mode" box={DOCK_TYPE}>
          <MField label={s.dock.label} gap="6">
            <MTextArea placeholder={s.dock.placeholder} />
          </MField>
          <div style={ROW_10}>
            <MIconButton variant="square56" label={s.dock.speak} />
            <MButton flex icon="send">
              {s.dock.send}
            </MButton>
          </div>
        </Frame>
      ) : null}

      {show("sheet-saved") ? (
        <SheetFrame id="sheet-saved" board="reply-saved" open={only === "sheet-saved"}>
          <MBottomSheet open onClose={() => {}} scrimTap="none" labelledBy="kit-m-saved">
            <ReplyHead56 tone="success" icon="check" title={s.saved.title} id="kit-m-saved" />
            <ReplyLine>{s.saved.line}</ReplyLine>
            <SpeakingRow onStop={() => {}}>{s.saved.speaking}</SpeakingRow>
            <MRowList pad="4">
              <MFieldRow first label={s.saved.job}>
                {s.saved.jobValue}
              </MFieldRow>
              <MFieldRow label={s.saved.finding}>{s.saved.findingValue}</MFieldRow>
              <MFieldRow label={s.saved.need}>{s.saved.needValue}</MFieldRow>
              <MFieldRow label={s.saved.estimate}>
                {`${s.saved.estimateValue} `}
                <span style={{ fontWeight: "400", color: "var(--ink-muted)" }}>
                  {s.saved.notAdded}
                </span>
              </MFieldRow>
              <MFieldRow label={s.saved.status}>
                <MBadge tone="primary" icon="wrench">
                  {s.saved.inProgress}
                </MBadge>
              </MFieldRow>
            </MRowList>
            <div style={ROW_12}>
              <MButton variant="secondary" flex icon="undo-2">
                {s.saved.undo}
              </MButton>
              <MButton flex icon="check">
                {s.saved.ok}
              </MButton>
            </div>
          </MBottomSheet>
        </SheetFrame>
      ) : null}

      {show("sheet-reason") ? (
        <SheetFrame id="sheet-reason" board="meena-job137" open={only === "sheet-reason"}>
          <MBottomSheet open onClose={() => {}} gap="14px" labelledBy="kit-m-reason">
            <SheetTitle22 id="kit-m-reason">{s.reason.title}</SheetTitle22>
            <p
              style={{
                margin: "0",
                fontSize: "16px",
                lineHeight: "1.5",
                color: "var(--ink-muted)",
              }}
            >
              {s.reason.line}
            </p>
            <div style={STACK_10}>
              <MButton variant="secondary" align="start">
                {s.reason.r1}
              </MButton>
              <MButton variant="secondary" align="start">
                {s.reason.r2}
              </MButton>
              <MButton variant="secondary" align="start">
                {s.reason.r3}
              </MButton>
            </div>
            <MButton variant="ghost">{s.reason.cancel}</MButton>
          </MBottomSheet>
        </SheetFrame>
      ) : null}
    </div>
  );
}
