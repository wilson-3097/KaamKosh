// Ask about your money, as a chat, on the phone (imran-chat). U5.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { api } from "@/api";
import { Icon } from "@/components/ts/Icon.jsx";
import { MBackLink } from "@/components/ts/m/MBackLink.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { PageTitle24 } from "@/components/ts/m/MTitles.jsx";
import { KEYS } from "@/data/keys.js";
import { useChat } from "@/data/queries.js";
import { LoadFailed, Loading } from "@/features/home/mobile/homeParts.jsx";
import { LISTEN_SECONDS, useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useLang, useT } from "@/i18n/index.jsx";
import MobileShell from "@/layouts/MobileShell.jsx";
import { readStored } from "@/lib/storage.js";
import { useSession } from "@/session/index.jsx";
import { micPermission, pickEngine } from "@/speech/capabilities.js";
import { start as startRecognition } from "@/speech/recognition.js";
import { start as startRecorder } from "@/speech/recorder.js";
import EarlierChats from "../EarlierChats.jsx";
import Examples from "../Examples.jsx";
import { ListeningLine, ThinkingAnswer, TranscribingLine } from "../Thinking.jsx";
import { useVisitSplit } from "../visit.js";
import { AnswerCard, Chips, Composer, UserBubble } from "./chatParts.jsx";

const BODY = { padding: "20px", gap: "14px" };
const HERO = {
  flex: "1",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "16px",
  padding: "16px 0",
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
const ENGINES = { recognition: startRecognition, recorder: startRecorder };

/** The words of a failed send: no network, or a plain "try again". */
const failureKey = (error) => (error?.code === "network" ? "err.network" : "err.tryAgain");

const showMessage = (message) =>
  message.role === "user" ? (
    <UserBubble key={message.id}>{message.text}</UserBubble>
  ) : (
    <AnswerCard key={message.id} message={message} />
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
      inputRef.current?.focus();
      return;
    }
    if (recording.current) {
      recording.current.stop().catch(() => {});
      return;
    }
    if (ask.isPending) return;
    // First use on this device: the voice loop's own explainer comes before the browser asks.
    if (!readStored("kk.micAsked") && (await micPermission()) !== "granted") {
      voice.explainMic({ onAllow: () => toggleMic(), onType: () => inputRef.current?.focus() });
      return;
    }
    setMicFailed(null);
    const handle = ENGINES[kind]({ lang: lang === "en" ? "en-IN" : "hi-IN" });
    recording.current = handle;
    setListening(true);
    // A recorder keeps recording until told: the mic stops itself after the voice loop's limit.
    clearTimeout(hardStop.current);
    hardStop.current = setTimeout(() => {
      recording.current?.stop().catch(() => {});
    }, LISTEN_SECONDS * 1000);
    handle.result.then(
      (result) => {
        clearTimeout(hardStop.current);
        recording.current = null;
        setListening(false);
        if (kind === "recorder") {
          const audio =
            typeof File === "function"
              ? new File([result.blob], result.filename, { type: result.type })
              : result.blob;
          ask.mutate({ audio });
          return;
        }
        const text = String(result?.text ?? "").trim();
        if (text) ask.mutate({ text });
        else setMicFailed("voice.notHeard");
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

  return (
    <MobileShell
      body={BODY}
      bodyRef={bodyRef}
      footer={
        <Composer
          inputRef={inputRef}
          value={draft}
          onChange={setDraft}
          onSend={() => send(draft)}
          onMic={toggleMic}
          recording={listening}
        />
      }
    >
      <MBackLink to="/hisaab">{t("nav.hisaab")}</MBackLink>
      <PageTitle24>{t("nav.ask")}</PageTitle24>
      {chat.isError && !chat.data ? (
        <LoadFailed onRetry={() => chat.refetch()} busy={chat.isFetching} />
      ) : null}
      {chat.isPending ? <Loading /> : null}
      <EarlierChats messages={earlier} render={showMessage} />
      {empty ? (
        <div style={HERO}>
          <span style={HERO_ICON}>
            <Icon name="sparkle" size={22} stroke="var(--primary)" strokeWidth={1.75} />
          </span>
          <h2 style={HERO_TITLE}>{t("ask.hero")}</h2>
          <Examples onPick={send} busy={ask.isPending} />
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
      {empty ? null : (
        <Chips
          chips={[t("m.ask.chip.pending"), t("m.ask.chip.monthly")]}
          busy={ask.isPending}
          onPick={send}
        />
      )}
      {ask.isError ? <MErrorLine>{t(failureKey(ask.error))}</MErrorLine> : null}
      {micFailed ? <MErrorLine icon="mic-off">{t(micFailed)}</MErrorLine> : null}
    </MobileShell>
  );
}
