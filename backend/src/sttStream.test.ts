import assert from "node:assert/strict";
import { test } from "node:test";
import {
  grow,
  openUpstream,
  type SocketLike,
  silenceMs,
  steady,
  streamUrl,
  Turn,
} from "./sttStream.ts";

test("the turn text: finals in utterance order, then the partial, single spaces", () => {
  const t = new Turn();
  t.setFinal(1, "  doosra  vaakya ");
  t.setFinal(0, "pehla");
  t.setPartial(2, "teesra");
  assert.equal(t.text(), "pehla doosra vaakya teesra");
  assert.equal(t.utterances, 2);
  t.setFinal(2, "teesra final");
  assert.equal(t.text(), "pehla doosra vaakya teesra final");
  t.setPartial(1, "late partial of a finished utterance");
  assert.equal(t.text(), "pehla doosra vaakya teesra final");
  assert.equal(new Turn().text(), "");
});

test("the URL: language, model, mode and the fixed streaming settings", () => {
  const q = new URL(streamUrl("kn")).searchParams;
  assert.equal(q.get("language_code"), "kn-IN");
  assert.equal(q.get("stream_type"), "fast");
  assert.equal(new URL(streamUrl(null)).searchParams.get("language_code"), "auto");
});

test("the client sends audio_input and end, reads events, and ignores non-fatal errors", () => {
  const sent: string[] = [];
  const fns: Record<string, ((ev: never) => void)[]> = {};
  let opened: { url: string; headers: Record<string, string> } | undefined;
  const sock: SocketLike = {
    readyState: 1,
    send: (d) => void sent.push(d),
    close: () => {},
    addEventListener: (t, f) => {
      fns[t] = [...(fns[t] ?? []), f];
    },
  };
  const seen: string[] = [];
  const up = openUpstream({
    openSocket: (url, headers) => {
      opened = { url, headers };
      return sock;
    },
    key: "k",
    lang: "hi",
    on: {
      onReady: () => seen.push("ready"),
      onText: (k, t) => seen.push(`${k}:${t}`),
      onEnd: () => seen.push("end"),
      onError: () => seen.push("error"),
      onClose: () => seen.push("close"),
    },
  });
  const emit = (o: object) => {
    for (const f of fns.message ?? []) f({ data: JSON.stringify(o) } as never);
  };
  assert.deepEqual(opened?.headers, { "api-subscription-key": "k" });
  up.sendAudio(new Uint8Array([1, 2]));
  up.end();
  assert.deepEqual(
    sent.map((s) => JSON.parse(s)),
    [{ event: "audio_input", audio: "AQI=" }, { event: "end" }],
  );
  emit({ event: "session.begin" });
  emit({ event: "transcript.partial", utterance_idx: 0, text: "a" });
  emit({ event: "transcript.final", utterance_idx: 0, text: "a b" });
  emit({ event: "error", code: "chunk_too_large", is_fatal: false });
  emit({ event: "session.end" });
  for (const f of fns.message ?? []) f({ data: "not json" } as never);
  assert.deepEqual(seen, ["ready", "partial:a", "final:a b", "end"]);
  emit({ event: "error", code: "invalid_subscription_key", is_fatal: true });
  assert.equal(seen.at(-1), "error");
});

test("a partial: a shorter replay of what is shown is skipped, a stutter is shown once", () => {
  assert.equal(
    steady("शर्मा जी का पंखा का पंखा का बदला पांच पांच सौ सौ रुपये"),
    "शर्मा जी का पंखा का बदला पांच सौ रुपये",
  );
  assert.equal(steady("stop stop listening"), "stop listening");
  assert.equal(steady("Sharma ji ka pankha badla"), "Sharma ji ka pankha badla");
  const t = new Turn();
  assert.equal(t.setPartial(0, "शर्मा जी का पंखा"), true);
  assert.equal(t.setPartial(0, "शर्मा"), false, "the replay from the first word");
  assert.equal(t.setPartial(0, "शर्मा जी"), false);
  assert.equal(t.setPartial(0, ""), false, "an empty guess");
  assert.equal(t.text(), "शर्मा जी का पंखा");
  assert.equal(t.setPartial(0, "शर्मा जी का पंखा"), false, "the same again");
  assert.equal(t.setPartial(0, "शर्मा जी का पंखा बदला"), true);
  assert.equal(
    t.setPartial(0, "शर्मा जी की"),
    false,
    "a changed guess much shorter than what is shown waits",
  );
  assert.equal(
    t.setPartial(0, "शर्मा जी का पंखा बदली थी"),
    true,
    "a changed guess of the same length replaces it",
  );
  assert.equal(t.text(), "शर्मा जी का पंखा बदली थी");
  t.setFinal(0, "Sharma जी का पंखा बदला बदला।");
  assert.equal(t.text(), "Sharma जी का पंखा बदला बदला।", "the final is not touched");
  assert.equal(t.setPartial(0, "शर्मा"), false, "nothing after the final");
  assert.equal(t.setPartial(1, "पाँच"), true, "the next utterance starts fresh");
  assert.equal(t.text(), "Sharma जी का पंखा बदला बदला। पाँच");
});

test("a guess that runs past the end is joined on its overlap; a different one replaces, never piles up", () => {
  const t = new Turn();
  for (const guess of ["आठ सौ रुपये लिए", "आठ सौ", "रुपये लिए पाँच सौ मिल गए"]) t.setPartial(0, guess);
  assert.equal(t.text(), "आठ सौ रुपये लिए पाँच सौ मिल गए");
  // As the service sent them for one sentence: revised guesses that share no first word.
  const r = new Turn();
  for (const guess of [
    "गु",
    "गुप्त पिता",
    "गुप्त पिता जी किस",
    "गो",
    "गुप्त पिता जी किस गोती की चे",
    "गुप्त",
    "गुप्ता जी की स्कूटी की चेन बदली",
  ])
    r.setPartial(0, guess);
  assert.equal(r.text(), "गुप्ता जी की स्कूटी की चेन बदली");
  // Only the tail left: the short head gives way.
  const w = new Turn();
  for (const guess of ["जी", "", "आठ सौ", "आठ सौ रुपये लिए पाँच"]) w.setPartial(0, guess);
  assert.equal(w.text(), "आठ सौ रुपये लिए पाँच");
});

test("an utterance still waiting for its final keeps its words when the next one starts", () => {
  const t = new Turn();
  t.setPartial(0, "गुप्ता जी की चेन बदली");
  t.setPartial(1, "आठ सौ लिए");
  assert.equal(t.text(), "गुप्ता जी की चेन बदली आठ सौ लिए");
  t.setFinal(0, "Gupta जी की chain बदली,");
  assert.equal(t.text(), "Gupta जी की chain बदली, आठ सौ लिए");
  assert.equal(t.utterances, 1);
});

test("a replay cut off inside its last word is still a replay; a short tail does not wipe out the head", () => {
  assert.equal(grow("शर्मा जी का पंखा बदला", "शर्मा जी का पं"), "शर्मा जी का पंखा बदला");
  assert.equal(
    grow("शर्मा जी का पंखा बदला पांच सौ रुपये", "शर्मा जी का पंखा बदला पांच सौ रुप"),
    "शर्मा जी का पंखा बदला पांच सौ रुपये",
  );
  assert.equal(grow("A B C D E F G H I", "X2 C D"), "A B C D E F G H I");
  assert.equal(grow("A B C", "A B D"), "A B D", "a revision from the same first word");
});

test("the pause that finishes an utterance: 400 ms unless the setting is a sane number", () => {
  assert.equal(new URL(streamUrl("hi")).searchParams.get("silence_duration_ms"), "400");
  assert.equal(silenceMs("700"), 700);
  for (const bad of [undefined, "", "abc", "50", "99999", "400.5"])
    assert.equal(silenceMs(bad), 400);
});
