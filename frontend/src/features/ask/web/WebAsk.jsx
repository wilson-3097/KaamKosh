// /ask on the web (en-web-imran-ask): the thread of questions and answers (oldest first, the last
// 50), the light composer under it and the scope cards on the side. A question typed or said here
// is sent with api.ask; a question that arrives in router state (a chip or the panel composer of
// Hisaab) is sent once on arrival. There is no voice panel on this page.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { WColumns, WMain, WPageHead, WSide } from "@/components/ts/w/WPage.jsx";
import { KEYS } from "@/data/keys.js";
import { useChat } from "@/data/queries.js";
import { ErrorLine, LoadFailed, StillBlocks } from "@/features/hisaab/web/hisaabParts.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import WebShell from "@/layouts/WebShell.jsx";
import { useSession } from "@/session/index.jsx";
import { pickEngine } from "@/speech/capabilities.js";
import { dictate } from "../dictate.js";
import Examples from "../Examples.jsx";
import { ListeningLine, ThinkingAnswer, TranscribingLine } from "../Thinking.jsx";
import { useVisitSplit } from "../visit.js";
import { AnswerCard, UserBubble } from "./AnswerCard.jsx";
import AskComposer from "./AskComposer.jsx";
import HistoryPane from "./HistoryPane.jsx";
import ScopeCards from "./ScopeCards.jsx";

const HERO = {
  flex: "1",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "20px",
  padding: "24px 0",
};
const HERO_ICON = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "44px",
  height: "44px",
  borderRadius: "999px",
  background: "var(--primary-soft)",
};
const HERO_TITLE = { margin: "0", fontSize: "20px", fontWeight: "600", textAlign: "center" };
// the thread fills the page and the composer sits under it, at the bottom of the window
const PAGE = {
  display: "flex",
  flexDirection: "column",
  gap: "16px",
  minHeight: "calc(100dvh - 230px)",
};
const THREAD = { display: "flex", flexDirection: "column", gap: "14px" };

/** The words of a failed send. */
function failureKey(error) {
  if (error?.code === "network") return "err.network";
  if (error?.code === "too_large") return "voice.tooLong";
  if (error?.code === "slow_down") return "voice.slowDown";
  return "err.tryAgain";
}

// the newest answer carries the follow-up chips; earlier ones are plain
const messageOf = (onAsk, busy, lastId) => (message) =>
  message.role === "user" ? (
    <UserBubble key={message.id}>{message.text}</UserBubble>
  ) : (
    <AnswerCard
      key={message.id}
      message={message}
      onAsk={message.id === lastId ? onAsk : null}
      busy={busy}
    />
  );

/** The Ask page. */
export default function WebAsk() {
  const t = useT();
  const { lang } = useLang();
  const { me } = useSession();
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const chat = useChat();
  const inputRef = useRef(null);
  const recording = useRef(null);
  const mounted = useRef(false);
  const arrived = useRef(null);
  const seen = useRef(null);
  const [draft, setDraft] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [shown, setShown] = useState(() => new Set());
  const [listening, setListening] = useState(false);
  const [micFailed, setMicFailed] = useState(null);
  // chips whose question came back with no answer turn into "Needs data"
  const [needs, setNeeds] = useState(() => new Set());

  const ask = useMutation({
    mutationFn: (input) => api.ask(input),
    onSuccess: (response, input) => {
      const question = input.text ?? response.transcript;
      const at = new Date().toISOString();
      const stamp = Date.now();
      // The question, then the answer, at the end of the thread; the read that follows replaces
      // these with what the server kept.
      queryClient.setQueryData(KEYS.chat, (old) => ({
        messages: [
          ...(old?.messages ?? []),
          ...(question
            ? [{ id: -stamp, role: "user", text: question, reply: null, result: null, at }]
            : []),
          {
            id: -stamp - 1,
            role: "app",
            text: response.reply?.en ?? "",
            reply: response.reply,
            result: response.result,
            community: response.community,
            at,
          },
        ],
      }));
      if (input.text !== undefined && !response.result && !response.community)
        setNeeds((old) => new Set(old).add(input.text));
      if (input.text !== undefined && input.text === draft.trim()) setDraft("");
      queryClient.invalidateQueries({ queryKey: KEYS.chat });
    },
  });
  const clear = useMutation({
    mutationFn: () => api.clearChat(),
    onSuccess: () => queryClient.setQueryData(KEYS.chat, { messages: [] }),
  });

  const all = chat.data?.messages ?? [];
  const { earlier, current: messages } = useVisitSplit(all, Boolean(chat.data));
  const waiting = ask.isPending && ask.variables?.text ? ask.variables.text : null;
  const transcribing = ask.isPending && Boolean(ask.variables?.audio);

  function send(text) {
    const said = String(text ?? "").trim();
    if (!said || ask.isPending || chat.isPending) return;
    setMicFailed(null);
    ask.mutate({ text: said });
  }

  // A question handed over by the Hisaab panel is sent once; a mic tap there starts listening.
  // biome-ignore lint/correctness/useExhaustiveDependencies: one send per arrival, keyed by the location
  useEffect(() => {
    if (arrived.current === location.key) return;
    // wait for the first read of the chat, so what was asked before this visit is told from what is asked now
    if (chat.isPending) return;
    const state = location.state;
    if (!state?.question && !state?.focus && !state?.listen) return;
    arrived.current = location.key;
    if (state.question) {
      // Held in the box, so a failed send leaves the words there.
      setDraft(state.question);
      ask.mutate({ text: state.question });
    } else if (state.listen)
      setTimeout(() => {
        if (mounted.current) toggleMic();
      }, 0);
    else inputRef.current?.focus();
    navigate(location.pathname + location.search, { replace: true, state: null });
  }, [location.key, chat.isPending]);

  // The newest line stays in view: a new question or answer brings the composer back on screen.
  useEffect(() => {
    const before = seen.current;
    seen.current = messages.length;
    if (before !== null && (messages.length > before || waiting)) {
      inputRef.current?.scrollIntoView?.({ block: "nearest" });
    }
  }, [messages.length, waiting]);

  // Leaving the page closes an open mic.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      recording.current?.cancel();
    };
  }, []);

  function toggleMic() {
    const kind = pickEngine(me?.mode);
    // No microphone path here: the mic hands the person the text box.
    if (!kind) {
      inputRef.current?.focus();
      setMicFailed("voice.panel.noMic");
      return;
    }
    if (recording.current) {
      recording.current.stop();
      return;
    }
    if (ask.isPending) return;
    setMicFailed(null);
    // The words go into the box as they come; the person reads them and presses Enter.
    const before = draft.trim();
    const put = (words) => setDraft(before ? `${before} ${words}` : words);
    const handle = dictate({ kind, lang, onPartial: put });
    recording.current = handle;
    setListening(true);
    handle.result.then(
      (words) => {
        recording.current = null;
        setListening(false);
        put(words);
        inputRef.current?.focus();
      },
      (error) => {
        recording.current = null;
        setListening(false);
        if (error?.code === "cancelled") return;
        setMicFailed(error?.code === "not_heard" ? "voice.notHeard.web" : "voice.panel.noMic");
      },
    );
  }

  // Earlier questions: each with the answer that follows it, in the order they were asked
  const questions = earlier.filter((m) => m.role === "user");
  const pairs = earlier.filter((m, i) => {
    if (m.role === "user") return shown.has(m.id);
    const before = earlier[i - 1];
    return before?.role === "user" && shown.has(before.id);
  });
  const toggle = (id) =>
    setShown((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const historyButton =
    questions.length > 0 ? (
      <WButton
        variant="secondary"
        size={40}
        icon="clock"
        aria-expanded={historyOpen}
        onClick={() => setHistoryOpen(!historyOpen)}
      >
        {t("ask.earlier", { n: questions.length })}
      </WButton>
    ) : null;

  const clearButton = (
    <>
      {historyButton}
      <WButton
        variant="ghost"
        size={40}
        icon="x"
        busy={clear.isPending}
        disabled={all.length === 0}
        onClick={() => clear.mutate()}
      >
        {t("w.ask.clear")}
      </WButton>
    </>
  );

  const showMessage = messageOf(
    send,
    ask.isPending || chat.isPending,
    messages[messages.length - 1]?.id,
  );
  let thread;
  if (chat.isError && !chat.data) {
    thread = (
      <LoadFailed error={chat.error} onRetry={() => chat.refetch()} busy={chat.isFetching} />
    );
  } else if (chat.isPending) {
    thread = <StillBlocks heights={[44, 140, 44, 220]} label={t("w.ask.loading")} />;
  } else {
    thread = (
      <div style={{ ...THREAD, flex: "1" }}>
        {pairs.map(showMessage)}
        {messages.length === 0 && !ask.isPending && !listening ? (
          <div style={HERO}>
            <span style={HERO_ICON}>
              <Icon name="sparkle" size={22} stroke="var(--primary)" strokeWidth={1.75} />
            </span>
            <h2 style={HERO_TITLE}>{t("ask.hero")}</h2>
          </div>
        ) : null}
        {messages.map(showMessage)}
        {listening ? <ListeningLine /> : null}
        {waiting ? <UserBubble>{waiting}</UserBubble> : null}
        {transcribing ? (
          <UserBubble>
            <TranscribingLine />
          </UserBubble>
        ) : null}
        {ask.isPending ? <ThinkingAnswer /> : null}
      </div>
    );
  }

  return (
    <WebShell>
      <WPageHead title={t("nav.ask")} actions={clearButton} />
      <WColumns>
        <WMain>
          <div style={PAGE}>
            <div style={{ display: "flex", gap: "16px", alignItems: "stretch", flex: "1" }}>
              {historyOpen ? (
                <HistoryPane
                  questions={questions}
                  shown={shown}
                  onToggle={toggle}
                  label={t("ask.earlier.hide")}
                />
              ) : null}
              <div style={{ flex: "1", minWidth: "0", display: "flex", flexDirection: "column" }}>
                {thread}
              </div>
            </div>
            <Examples
              onPick={send}
              busy={ask.isPending || chat.isPending}
              asked={ask.variables?.text ?? null}
              needs={needs}
            />
            <AskComposer
              inputRef={inputRef}
              value={draft}
              onChange={setDraft}
              onSubmit={() => send(draft)}
              onMic={toggleMic}
              recording={listening}
              busy={ask.isPending}
            />
            {ask.isError ? <ErrorLine>{t(failureKey(ask.error))}</ErrorLine> : null}
            {micFailed ? <ErrorLine>{t(micFailed)}</ErrorLine> : null}
            {clear.isError ? <ErrorLine>{t(failureKey(clear.error))}</ErrorLine> : null}
          </div>
        </WMain>
        <WSide>
          <ScopeCards />
        </WSide>
      </WColumns>
    </WebShell>
  );
}
