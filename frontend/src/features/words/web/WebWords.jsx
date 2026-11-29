// /words on the web (en-gap-web-words): the words the shop taught the app in a table, a Delete
// button per spelling, and the side card that says what the list does.
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WCard, WCardHead } from "@/components/ts/w/WCard.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { WTable, WTableFrame, WTd, WTHead, WTh } from "@/components/ts/w/WTable.jsx";
import { useDeleteWord } from "@/data/mutations.js";
import { useWords } from "@/data/queries.js";
import { FailedLine, failedWords, LoadingBlock } from "@/features/jobs/web/soloTable.jsx";
import { useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { quoted, wordKey } from "../view.js";

const BOLD = { fontWeight: "600" };
const BODY = { fontSize: "14px", lineHeight: "1.55", color: "var(--ink-muted)" };
const QUIET = { margin: "0", fontSize: "14px", color: "var(--ink-muted)" };
const FAILED = { margin: "0", fontSize: "14px", color: "var(--danger-text)" };

/** "Words I learned": the table of spellings from the server, with Delete per row. */
export default function WebWords() {
  const t = useT();
  const words = useWords();
  const remove = useDeleteWord();
  const gone = remove.variables;
  const list = words.data?.words ?? [];

  let table;
  if (words.isError && !words.data) {
    table = <FailedLine onRetry={() => words.refetch()} />;
  } else if (!words.data) {
    table = <LoadingBlock height={160} />;
  } else if (list.length === 0) {
    table = <p style={QUIET}>{t("gap.account.words.empty")}</p>;
  } else {
    table = (
      <WTableFrame>
        <WTable minWidth={560} label={t("gap.account.words")}>
          <WTHead>
            <WTh>{t("gap.account.words.colWord")}</WTh>
            <WTh>{t("gap.account.words.colHeard")}</WTh>
            <WTh align="right">
              <span />
            </WTh>
          </WTHead>
          <tbody>
            {list.map((word) => {
              const busy =
                remove.isPending &&
                gone?.entity === word.entity &&
                gone?.id === word.id &&
                gone?.alias === word.alias;
              return (
                <tr key={wordKey(word)}>
                  <WTd>
                    <span style={BOLD}>{word.name}</span>
                  </WTd>
                  <WTd>{quoted(word.alias)}</WTd>
                  <WTd align="right">
                    <WButton
                      size={32}
                      icon="x"
                      busy={busy}
                      aria-label={t("gap.account.words.deleteName", { name: word.name })}
                      style={{ color: "var(--danger-text)" }}
                      onClick={() =>
                        remove.mutate({ entity: word.entity, id: word.id, alias: word.alias })
                      }
                    >
                      {t("gap.account.words.delete")}
                    </WButton>
                  </WTd>
                </tr>
              );
            })}
          </tbody>
        </WTable>
      </WTableFrame>
    );
  }

  return (
    <WebShell>
      <WPageHead
        back={{ to: "/", label: t("gap.account.back") }}
        title={t("gap.account.words")}
        subtitle={words.data ? t("gap.account.words.count", { count: list.length }) : undefined}
      />
      <WColumns>
        <WMain>
          {table}
          {remove.isError ? <p style={FAILED}>{failedWords(remove.error, t)}</p> : null}
        </WMain>
        <WSide>
          <WCard pad="20px" gap="14px">
            <WCardHead title={t("gap.account.words.what")} />
            <span style={BODY}>{t("gap.account.words.whatBody")}</span>
          </WCard>
        </WSide>
      </WColumns>
    </WebShell>
  );
}
