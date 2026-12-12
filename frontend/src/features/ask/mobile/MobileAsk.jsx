// Ask about your money, as a chat, on the phone (imran-chat). U5.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { PageTitle24 } from "@/components/ts/m/MTitles.jsx";
import { VoiceBar } from "@/components/ts/r3/index.ts";
import { KEYS } from "@/data/keys.js";
import { useChat } from "@/data/queries.js";
import { LoadFailed, Loading } from "@/features/home/mobile/homeParts.jsx";
import { LISTEN_SECONDS, useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { readStored } from "@/lib/storage.js";
import { useSession } from "@/session/index.jsx";
import { micPermission, pickEngine } from "@/speech/capabilities.js";
import { dictate } from "../dictate.js";
import EarlierChats from "../EarlierChats.jsx";
import Examples from "../Examples.jsx";
import { ListeningLine, ThinkingAnswer, TranscribingLine } from "../Thinking.jsx";
import { useVisitSplit } from "../visit.js";
import { AnswerCard, Composer, UserBubble } from "./chatParts.jsx";

// 176px under the last row: the pinned composer or voice bar never covers it
const BODY = { padding: "16px 16px 176px", gap: "14px" };
const HERO = {
  flex: "1",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "12px",
  padding: "8px 0",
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

const FOOTER = {
  flex: "none",
  borderTop: "1px solid var(--rule, var(--line))",
  padding: "8px 16px 12px",
  background: "var(--card, var(--surface))",
};

/** The words of a failed send: no network, or a plain "try again". */
const failureKey = (error) => (error?.code === "network" ? "err.network" : "err.tryAgain");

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

/** /ask on a phone: the thread oldest first, then the chips, with the composer pinned below. */
export default function MobileAsk() {
  const t = useT();
  const { lang } = useLang();
  const { me } = useSession();
  const queryClient = useQueryClient();
  const chat = useChat();
  const voice = useVoice();
  const bodyRef = useRef(null);
  const inputRef = useRef(null);
  const recording = useRef(null);
  const hardStop = useRef(null);
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [micFailed, setMicFailed] = useState(null);
  // the voice bar is the way in; the keyboard button (or words said) swaps it for the text box
  const [typing, setTyping] = useState(false);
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
            at,
          },
        ],
      }));
      if (input.text !== undefined && !response.result)
        setNeeds((old) => new Set(old).add(input.text));
      if (input.text !== undefined && input.text === draft.trim()) setDraft("");
      queryClient.invalidateQueries({ queryKey: KEYS.chat });
    },
  });

  const { earlier, current: messages } = useVisitSplit(
    chat.data?.messages ?? [],
    Boolean(chat.data),
  );
  const empty = messages.length === 0 && !ask.isPending && !listening && Boolean(chat.data);
  const waiting = ask.isPending && ask.variables?.text ? ask.variables.text : null;
  const transcribing = ask.isPending && Boolean(ask.variables?.audio);

  // The newest line stays in view: a new question or answer scrolls the thread to its end.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the count and the waiting line are what move the thread
  useEffect(() => {
    const body = bodyRef.current;
    if (body) body.scrollTop = body.scrollHeight;
  }, [messages.length, waiting, listening, transcribing]);

  // Leaving the page closes an open mic.
  useEffect(
    () => () => {
      clearTimeout(hardStop.current);
      recording.current?.cancel();
    },
    [],
  );

  function send(text) {
    const said = String(text ?? "").trim();
    if (!said || ask.isPending || chat.isPending) return;
    ask.mutate({ text: said });
  }

  async function toggleMic() {
    const kind = pickEngine(me?.mode);
    // No microphone path here: the mic hands the person the text box.
    if (!kind) {
      setTyping(true);
      return;
    }
    if (recording.current) {
      recording.current.stop();
      return;
    }
    if (ask.isPending) return;
    // First use on this device: the voice loop's own explainer comes before the browser asks.
    if (!readStored("kk.micAsked") && (await micPermission()) !== "granted") {
      voice.explainMic({ onAllow: () => toggleMic(), onType: () => setTyping(true) });
      return;
    }
    setMicFailed(null);
    // The words go into the box as they come; the person reads them and taps Send.
    const before = draft.trim();
    const put = (words) => setDraft(before ? `${before} ${words}` : words);
    const handle = dictate({ kind, lang, onPartial: put });
    recording.current = handle;
    setListening(true);
    // A recorder keeps recording until told: the mic stops itself after the voice loop's limit.
    clearTimeout(hardStop.current);
    hardStop.current = setTimeout(() => recording.current?.stop(), LISTEN_SECONDS * 1000);
    handle.result.then(
      (words) => {
        clearTimeout(hardStop.current);
        recording.current = null;
        setListening(false);
        put(words);
        setTyping(true);
      },
      (error) => {
        clearTimeout(hardStop.current);
        recording.current = null;
        setListening(false);
        if (error?.code === "cancelled") return;
        setMicFailed(error?.code === "not_heard" ? "voice.notHeard" : "voice.type.noMic");
      },
    );
  }

  const showMessage = messageOf(
    send,
    ask.isPending || chat.isPending,
    messages[messages.length - 1]?.id,
  );
  return (
    <MobileShell
      body={BODY}
      bodyRef={bodyRef}
      footer={
        <div className="kk-safe-bottom" style={{ ...FOOTER, "--pb": "20px" }}>
          {typing || draft.trim() ? (
            <Composer
              inputRef={inputRef}
              value={draft}
              onChange={setDraft}
              onSend={() => send(draft)}
              onMic={toggleMic}
              onBlur={() => !draft.trim() && !recording.current && setTyping(false)}
              recording={listening}
            />
          ) : (
            <VoiceBar
              label={t("r3.ask.holdSay")}
              keyboardLabel={t("r3.ask.typeInstead")}
              onHoldStart={toggleMic}
              onHoldEnd={() => recording.current?.stop()}
              onKeyboard={() => setTyping(true)}
              disabled={ask.isPending}
            />
          )}
        </div>
      }
    >
      <MBackLink to="/hisaab">{t("nav.hisaab")}</MBackLink>
      <PageTitle24>{t("nav.ask")}</PageTitle24>
      <Examples
        scroll
        onPick={send}
        busy={ask.isPending || chat.isPending}
        asked={ask.variables?.text ?? null}
        needs={needs}
      />
      {chat.isError && !chat.data ? (
        <LoadFailed error={chat.error} onRetry={() => chat.refetch()} busy={chat.isFetching} />
      ) : null}
      {chat.isPending ? <Loading /> : null}
      <EarlierChats messages={earlier} render={showMessage} />
      {empty ? (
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
      {ask.isError ? <MErrorLine>{t(failureKey(ask.error))}</MErrorLine> : null}
      {micFailed ? <MErrorLine icon="mic-off">{t(micFailed)}</MErrorLine> : null}
    </MobileShell>
  );
}
