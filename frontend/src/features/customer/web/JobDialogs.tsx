// The small dialogs of the web customer page's job: Remind, Got payment, Read out and Bill PDF.
// One shell (the app's Modal: focus trap, Escape and the scrim close it), animated with transform and opacity only.
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import { Modal } from "@/components/ts/Modal.jsx";
import { SCRIM_WEB } from "@/components/ts/tokens.js";
import { useBill } from "@/data/queries.js";
import { type BillWho, billModel, makeBillPdf } from "@/features/job/details/billPdf.ts";
import type { JobMoney } from "@/features/job/details/jobMoney.ts";
import { parseRupees } from "@/features/job/details/PartModal.tsx";
import { applyReceived } from "@/features/job/details/patches.ts";
import type { Detail, T } from "@/features/job/details/types.ts";
import type { Edit } from "@/features/job/details/useJobEdit.ts";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { useColumnHost } from "@/layouts/columnHost.js";
import { saveBlob } from "@/lib/download.js";
import { money } from "@/lib/format.js";
import "./cardsCss.js";

const SCRIM = { position: "fixed", inset: "0", background: SCRIM_WEB } as const;
const STEP_MS = 800;

/** The draw-on tick: a path that strokes itself in (still, under reduced motion). */
export function Tick() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path className="wa-tick" d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

/** The shell: a centred card over the scrim. `id` names it for screen readers. */
function Shell({
  onClose,
  id,
  wide,
  children,
}: {
  onClose: () => void;
  id: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const host = useColumnHost();
  return (
    <Modal
      open
      onClose={onClose}
      host={host}
      labelledBy={id}
      scrim={SCRIM}
      label={undefined}
      scrimLabel={undefined}
      fallbackFocus={undefined}
    >
      <div className="wa-wrap">
        <div className={`wa-dlg${wide ? " wide" : ""}`}>{children}</div>
      </div>
    </Modal>
  );
}

/** The index of the witty line to show: it moves on every STEP_MS and stops after the last (`done`). */
function useSteps(count: number, ready: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= count) return undefined;
    const id = setTimeout(() => setN((x) => x + 1), STEP_MS);
    return () => clearTimeout(id);
  }, [n, count]);
  return { n: Math.min(n, count - 1), done: n >= count && ready };
}

function Progress({ lines, n, icon }: { lines: string[]; n: number; icon: string }) {
  return (
    <>
      <div className="wa-badge">
        <span className="wa-wob">
          <Icon name={icon} size={30} strokeWidth={2} style={undefined} />
        </span>
      </div>
      <p className="wa-step" role="status">
        {lines[n]}
      </p>
      <div className="wa-prog" aria-hidden="true">
        <i style={{ transform: `scaleX(${(n + 1) / lines.length})` }} />
      </div>
    </>
  );
}

export function RemindDialog({
  onClose,
  jobId,
  name,
  amount,
}: {
  onClose: () => void;
  jobId: number;
  name: string;
  amount: number;
}) {
  const t = useT() as T;
  const { lang } = useLang();
  const id = useId();
  const bill = useBill(jobId, "remind", { lang });
  const lines = [1, 2, 3, 4].map((i) => t(`wa.remind.s${i}`));
  const { n, done } = useSteps(lines.length, !bill.isLoading);
  const [copied, setCopied] = useState(false);
  const text = bill.data ? pickLine(lang, bill.data.text) : "";
  const waUrl: string | null = bill.data?.wa_url ?? null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Shell onClose={onClose} id={id}>
      {done && bill.isError ? (
        <>
          <div className="wa-badge">
            <Icon name="triangle-alert" size={30} strokeWidth={2} style={undefined} />
          </div>
          <h2 id={id}>{t("jd.err.save")}</h2>
          <div className="wa-btns">
            <button type="button" className="wa-btn ghost" onClick={onClose}>
              {t("jd.close")}
            </button>
            <button type="button" className="wa-btn" onClick={() => void bill.refetch()}>
              {t("action.retry")}
            </button>
          </div>
        </>
      ) : done ? (
        <>
          <div className="wa-badge">
            <Tick />
          </div>
          <h2 id={id}>{t("wa.remind.done")}</h2>
          <p>{t("wa.remind.sub", { amount: money(amount) })}</p>
          {text ? <div className="wa-msg">{text}</div> : null}
          {bill.data && !waUrl ? <p style={{ marginTop: 8 }}>{t("gap.pw.dlg.noPhone")}</p> : null}
          <div className="wa-btns">
            <button type="button" className="wa-btn ghost" onClick={onClose}>
              {t("jd.close")}
            </button>
            {text ? (
              <button type="button" className="wa-btn ghost" onClick={() => void copy()}>
                {copied ? t("gap.pw.dlg.copied") : t("gap.pw.dlg.copy")}
              </button>
            ) : null}
            {waUrl ? (
              <button
                type="button"
                className="wa-btn"
                onClick={() => window.open(waUrl, "_blank", "noopener,noreferrer")}
              >
                {t("gap.pw.dlg.whatsapp")}
              </button>
            ) : null}
          </div>
        </>
      ) : (
        <>
          <h2 id={id}>{t("wa.remind.title", { name })}</h2>
          <Progress lines={lines} n={n} icon="bell" />
        </>
      )}
    </Shell>
  );
}

export function PayDialog({
  onClose,
  jobId,
  m: live,
  name,
  run,
}: {
  onClose: () => void;
  jobId: number;
  m: JobMoney;
  name: string;
  run: (e: Edit) => Promise<boolean>;
}) {
  const t = useT() as T;
  // `live` is patched ahead of the save, so the figures are frozen on open
  const [m] = useState(live);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(String(m.left));
  const [bad, setBad] = useState(false);
  const [saved, setSaved] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const at = setTimeout(() => input.current?.select(), 0);
    return () => clearTimeout(at);
  }, []);
  // the tick stays a moment, then the dialog leaves by itself
  useEffect(() => {
    if (saved === null) return undefined;
    const at = setTimeout(onClose, 1600);
    return () => clearTimeout(at);
  }, [saved, onClose]);

  if (m.left <= 0 && saved === null) {
    return (
      <Shell onClose={onClose} id={id}>
        <div className="wa-badge">
          <Tick />
        </div>
        <h2 id={id}>{t("wa.pay.nothing")}</h2>
        <p>{t("wa.pay.nothingSub", { name })}</p>
        <div className="wa-btns">
          <button type="button" className="wa-btn" onClick={onClose}>
            {t("jd.close")}
          </button>
        </div>
      </Shell>
    );
  }
  const save = async () => {
    const n = parseRupees(text);
    if (n === null) return setBad(true);
    setBusy(true);
    // the same sum as the phone's Got payment: what came is added to what was paid, never above the bill
    const received = Math.min(m.total, m.paid + n);
    const ok = await run({
      patch: (d: Detail) => applyReceived(d, received),
      call: () => api.setReceived(jobId, received),
      saved:
        received >= m.total ? t("jd.saved.paid") : t("jd.saved.received", { amount: money(n) }),
    });
    if (ok) setSaved(received - m.paid);
    else setBusy(false);
  };
  if (saved !== null) {
    const left = Math.max(0, m.total - m.paid - saved);
    return (
      <Shell onClose={onClose} id={id}>
        <div className="wa-badge">
          <Tick />
        </div>
        <h2 id={id}>{t("wa.pay.noted", { amount: money(saved) })}</h2>
        <p>{left > 0 ? t("wa.pay.left", { amount: money(left) }) : t("wa.pay.clear")}</p>
      </Shell>
    );
  }
  return (
    <Shell onClose={onClose} id={id}>
      <div className="wa-badge">
        <Icon name="coin" size={30} strokeWidth={2} style={undefined} />
      </div>
      <h2 id={id}>{t("wa.pay.title")}</h2>
      <p>{t("wa.pay.ask", { name })}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) void save();
        }}
      >
        <div className="wa-amt">
          <span aria-hidden="true">₹</span>
          <input
            ref={input}
            inputMode="numeric"
            aria-label={t("jd.pay.received")}
            aria-invalid={bad ? true : undefined}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setBad(false);
            }}
          />
        </div>
        {bad ? (
          <span className="wa-err" role="alert">
            {t("jd.err.amount")}
          </span>
        ) : null}
        <div className="wa-btns">
          <button type="button" className="wa-btn ghost" onClick={onClose}>
            {t("jd.cancel")}
          </button>
          <button type="submit" className="wa-btn" disabled={busy}>
            {t("jd.save")}
          </button>
        </div>
      </form>
    </Shell>
  );
}

export function SpeakDialog({
  onClose,
  text,
  speaking,
  stop,
}: {
  onClose: () => void;
  text: string;
  speaking: boolean;
  stop: () => void;
}) {
  const t = useT() as T;
  const id = useId();
  const began = useRef(false);
  // it closes by itself when the reading ends
  useEffect(() => {
    if (speaking) began.current = true;
    else if (began.current) onClose();
  }, [speaking, onClose]);
  const leave = () => {
    stop();
    onClose();
  };
  return (
    <Shell onClose={leave} id={id}>
      <div className="wa-badge">
        <div className="wa-bars" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
      <h2 id={id}>{t("wa.speak.title")}</h2>
      <p>{text}</p>
      <div className="wa-btns">
        <button type="button" className="wa-btn ghost" onClick={leave}>
          {t("wa.speak.stop")}
        </button>
      </div>
    </Shell>
  );
}

type Made = { filename: string; blob: Blob; images: string[] };

export function BillPdfDialog({
  onClose,
  detail,
  work,
  who,
}: {
  onClose: () => void;
  detail: Detail;
  work: string;
  who: BillWho;
}) {
  const t = useT() as T;
  const id = useId();
  const lines = [1, 2, 3, 4].map((i) => t(`wa.pdf.s${i}`));
  const [made, setMade] = useState<Made | null>(null);
  const [failed, setFailed] = useState(false);
  const { n, done } = useSteps(lines.length, made !== null || failed);
  // biome-ignore lint/correctness/useExhaustiveDependencies: made once per opening, from the bill as it was when the button was pressed
  useEffect(() => {
    let urls: string[] = [];
    let gone = false;
    makeBillPdf(billModel(detail, work, who, t)).then(
      (file) => {
        if (gone) return;
        // the pages are shown as pictures: a PDF in a frame is blocked by the CSP (object-src 'none')
        urls = file.pages.map((p) =>
          URL.createObjectURL(new Blob([new Uint8Array(p)], { type: "image/jpeg" })),
        );
        setMade({ filename: file.filename, blob: file.blob, images: urls });
      },
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
      for (const u of urls) URL.revokeObjectURL(u);
    };
  }, []);
  const share = async () => {
    if (!made) return;
    const file = new File([made.blob], made.filename, { type: "application/pdf" });
    try {
      if (navigator.canShare?.({ files: [file] }))
        await navigator.share({ files: [file], title: made.filename });
      else saveBlob(made.filename, made.blob);
    } catch {
      /* the person closed the share sheet */
    }
  };
  return (
    <Shell onClose={onClose} id={id} wide={done && made !== null}>
      {done && made ? (
        <>
          <h2 id={id} style={{ marginTop: 0 }}>
            {t("wa.pdf.done")}
          </h2>
          <section className="wa-frame" aria-label={t("wa.pdf.preview")}>
            {made.images.map((src, i) => (
              <img
                key={src}
                src={src}
                alt={`${t("wa.pdf.preview")} ${i + 1}/${made.images.length}`}
                draggable={false}
              />
            ))}
          </section>
          <div className="wa-btns">
            <button type="button" className="wa-btn ghost" onClick={onClose}>
              {t("jd.close")}
            </button>
            <button type="button" className="wa-btn ghost" onClick={() => void share()}>
              <Icon name="share" size={18} strokeWidth={2} style={undefined} />
              {t("wa.pdf.share")}
            </button>
            <button
              type="button"
              className="wa-btn"
              onClick={() => saveBlob(made.filename, made.blob)}
            >
              <Icon name="download" size={18} strokeWidth={2} style={undefined} />
              {t("wa.pdf.download")}
            </button>
          </div>
        </>
      ) : done && failed ? (
        <>
          <h2 id={id}>{t("wa.pdf.failed")}</h2>
          <div className="wa-btns">
            <button type="button" className="wa-btn" onClick={onClose}>
              {t("jd.close")}
            </button>
          </div>
        </>
      ) : (
        <>
          <h2 id={id}>{t("wa.pdf.title")}</h2>
          <Progress lines={lines} n={n} icon="file-text" />
        </>
      )}
    </Shell>
  );
}
