// job_update.lang: the language a sentence was said in, shown on the timeline.
import assert from "node:assert/strict";
import { after, test } from "node:test";
import type { JobDetail } from "@kaamkosh/shared/types";
import type { Audio } from "../stt.ts";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

async function langs(fields: Record<string, string>, audio?: Audio) {
  const kit = await makeKit({ env: { SARVAM_API_KEY: "s" } });
  kit.respond(
    () =>
      new Response(
        JSON.stringify({ transcript: "chain badli, 1000 baaki", language_code: "ta-IN" }),
      ),
  );
  const meena = await kit.login("9000000002", "222222");
  const made = await kit.say(meena, { text: "naya job Gupta ji ki scooter, chain loose" });
  const id = made.card?.kind === "saved" ? made.card.job.id : 0;
  const res = await kit.sayRaw(meena, { screen: "job", job_id: String(id), ...fields }, audio);
  assert.equal(res.status, 200);
  const d = JSON.parse(
    (
      await kit.app.inject({
        method: "GET",
        url: `/api/jobs/${id}`,
        headers: { authorization: `Bearer ${meena}` },
      })
    ).body,
  ) as JobDetail;
  return { kit, timeline: d.timeline };
}

test("text with lang=kn stores kn and the timeline shows it with the source", async () => {
  const { timeline } = await langs({
    client_id: "lg-1",
    source: "device_speech",
    text: "chain badli, 1000 baaki",
    lang: "kn",
  });
  const t = timeline.find((x) => x.work_done?.includes("chain"));
  assert.ok(t);
  assert.equal(t.lang, "kn");
  assert.equal(t.source, "device_speech");
});

test("text with no lang stores null", async () => {
  const { timeline } = await langs({
    client_id: "lg-2",
    source: "typed",
    text: "chain badli, 1000 baaki",
  });
  const t = timeline.find((x) => x.work_done?.includes("chain"));
  assert.ok(t);
  assert.equal(t.lang, null);
  assert.equal(t.source, "typed");
});

test("audio keeps the language its speech engine heard, not the one the app asked for", async () => {
  const audio: Audio = { bytes: new Uint8Array(2000), type: "audio/webm", name: "a.webm" };
  const { timeline } = await langs({ client_id: "lg-4", source: "voice", lang: "hi" }, audio);
  const t = timeline.find((x) => x.work_done?.includes("chain"));
  assert.ok(t);
  assert.equal(t.lang, "ta");
  assert.equal(t.source, "voice");
});

test("a bad lang is a 400", async () => {
  const kit = await makeKit();
  const meena = await kit.login("9000000002", "222222");
  const res = await kit.sayRaw(meena, {
    client_id: "lg-3",
    screen: "home",
    source: "typed",
    text: "hello",
    lang: "xx",
  });
  assert.equal(res.status, 400);
});

test("a held sentence keeps its lang when it is committed", async () => {
  const kit = await makeKit();
  const meena = await kit.login("9000000002", "222222");
  const made = await kit.say(meena, { text: "naya job Gupta ji ki scooter, chain loose" });
  const id = made.card?.kind === "saved" ? made.card.job.id : 0;
  const held = await kit.say(meena, {
    screen: "job",
    job_id: String(id),
    source: "device_speech",
    text: "chain badli, 1000 baaki",
    lang: "bn",
    hold: "true",
  });
  assert.ok(held.held);
  const headers = { authorization: `Bearer ${meena}` };
  await kit.app.inject({ method: "POST", url: `/api/held/${held.held?.id}/commit`, headers });
  const d = JSON.parse(
    (await kit.app.inject({ method: "GET", url: `/api/jobs/${id}`, headers })).body,
  ) as JobDetail;
  assert.equal(d.timeline.find((x) => x.work_done?.includes("chain"))?.lang, "bn");
});
