// /words on the phone (en-gap-words): the words the shop taught the app, each with a delete button.
import { Icon } from "@/components/ts/Icon.jsx";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { PageTitle24 } from "@/components/ts/m/MTitles.jsx";
import { useDeleteWord } from "@/data/mutations.js";
import { useWords } from "@/data/queries.js";
import { LoadFailed, LoadingBlocks, QuietLine } from "@/features/jobs/mobile/soloParts.jsx";
import { useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { quoted, wordKey } from "../view.js";

const BODY = { padding: "20px", gap: "12px" };
const INTRO = { margin: "0", fontSize: "16px", lineHeight: "1.5", color: "var(--ink-muted)" };
const LIST = { border: "1px solid var(--line)", borderRadius: "12px", padding: "0 16px" };
const ROW = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  padding: "12px 0",
  borderTop: "1px solid var(--line)",
};
const TEXT = { flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" };
const NAME = { fontSize: "17px", fontWeight: "600" };
const HEARD = { fontSize: "15px", color: "var(--ink-muted)" };
const DELETE = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "48px",
  height: "48px",
  borderRadius: "8px",
  border: "1px solid var(--line)",
  background: "var(--surface)",
  cursor: "pointer",
};
const FOOT = { margin: "0", fontSize: "15px", lineHeight: "1.5", color: "var(--ink-subtle)" };

/** "Words I learned": the list from the server; the cross deletes one spelling. */
export default function MobileWords() {
  const t = useT();
  const words = useWords();
  const remove = useDeleteWord();
  const gone = remove.variables;
  const list = words.data?.words ?? [];

  let body;
  if (words.isError && !words.data) {
    body = <LoadFailed error={words.error} onRetry={() => words.refetch()} />;
  } else if (!words.data) {
    body = <LoadingBlocks count={3} />;
  } else if (list.length === 0) {
    body = <QuietLine>{t("gap.account.words.empty")}</QuietLine>;
  } else {
    body = (
      <div style={LIST}>
        {list.map((word) => {
          const busy =
            remove.isPending &&
            gone?.entity === word.entity &&
            gone?.id === word.id &&
            gone?.alias === word.alias;
          return (
            <div key={wordKey(word)} style={ROW}>
              <div style={TEXT}>
                <span style={NAME}>{word.name}</span>
                <span style={HEARD}>
                  {t("gap.account.words.heardAs", { alias: quoted(word.alias) })}
                </span>
              </div>
              <button
                type="button"
                aria-label={t("gap.account.words.deleteName", { name: word.name })}
                disabled={busy}
                aria-busy={busy || undefined}
                className={busy ? "kk-disabled" : "kk-hover-surface"}
                onClick={() =>
                  remove.mutate({ entity: word.entity, id: word.id, alias: word.alias })
                }
                style={DELETE}
              >
                <Icon name="x" size={20} stroke="var(--danger-text)" strokeWidth={2} />
              </button>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <MobileShell body={BODY}>
      <MBackLink to="/">{t("gap.account.back")}</MBackLink>
      <PageTitle24>{t("gap.account.words")}</PageTitle24>
      <p style={INTRO}>{t("gap.account.words.intro")}</p>
      {body}
      {remove.isError ? (
        <QuietLine>
          {remove.error?.code === "network" ? t("err.network") : t("err.tryAgain")}
        </QuietLine>
      ) : null}
      <p style={FOOT}>{t("gap.account.words.owners")}</p>
    </MobileShell>
  );
}
