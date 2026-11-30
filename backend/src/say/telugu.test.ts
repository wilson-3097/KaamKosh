// Telugu: number words and sentences, written by Claude as a draft and not yet read by a native speaker. The rules read
// "వర్మ గారి ఇంట్లో ఫ్యాన్ మార్చాను, 500 తీసుకున్నాను" as they read the Hindi "वर्मा जी के घर पंखा बदला, 500 लिए".
import assert from "node:assert/strict";
import { test } from "node:test";
import { REF, SOLO_CTX, TEAM_CTX } from "./fixtures.ts";
import { sameStrict } from "./names.ts";
import { findNumbers, tokenize } from "./numbers.ts";
import { parse } from "./parser.ts";

const read = (t: string) => findNumbers(tokenize(t).tokens).map((n) => n.value);

const PHRASES: [string, number][] = [
  ["ఇరవై ఐదు", 25],
  ["ముప్పై", 30],
  ["పదిహేను", 15],
  ["పద్దెనిమిది", 18],
  ["రెండున్నర వేలు", 2500],
  ["ఒకటిన్నర వేలు", 1500],
  ["నూట యాభై", 150],
  ["నూట ఇరవై ఐదు", 125],
  ["ఐదు వందలు", 500],
  ["తొమ్మిది వందలు", 900],
  ["రెండొందలు", 200],
  ["పదిహేను వందలు", 1500],
  ["ఐదు వందల యాభై", 550],
  ["వెయ్యి", 1000],
  ["రెండు వేలు", 2000],
  ["రెండు వేల ఐదు వందలు", 2500],
  ["మూడున్నర వేలు", 3500],
  ["రెండు లక్షలు", 200000],
  ["ఒక కోటి", 10000000],
  ["500 రూపాయలు", 500],
  ["ఒక రూపాయి", 1],
];
test("Telugu amounts are read as their one amount", () => {
  for (const [text, value] of PHRASES) assert.deepEqual(read(text), [value], text);
});

test("ఒక is 'a': an amount only beside a unit or a rupee word", () => {
  assert.deepEqual(read("ఒక పని"), []);
  assert.deepEqual(read("ఒక వేయి"), [1000]);
});

test("the Verma sentence parses as the Hindi one does", () => {
  const hindi = parse("वर्मा जी के घर पंखा बदला, 500 लिए", TEAM_CTX);
  const te = parse("వర్మ గారి ఇంట్లో ఫ్యాన్ మార్చాను, 500 తీసుకున్నాను", TEAM_CTX);
  assert.equal(te.intent, hindi.intent);
  assert.equal(te.target.ref, hindi.target.ref);
  assert.equal(te.target.ref, REF.activa);
  assert.equal(te.target.customer_said, "Verma ji");
  assert.equal(te.fields.amount, 500);
  assert.equal(te.fields.payment, "received");
  assert.ok(te.fields.work_done?.includes("ఫ్యాన్"), te.fields.work_done ?? "");
  // a shop without Verma still names him and reads the amount
  const solo = parse("వర్మ గారి ఇంట్లో ఫ్యాన్ మార్చాను, 500 తీసుకున్నాను", SOLO_CTX);
  assert.equal(solo.target.named, true);
  assert.equal(solo.fields.amount, 500);
  assert.equal(solo.fields.payment, "received");
});

test("a bill in words, a customer with a case ending, a payment, a status", () => {
  const brake = parse("శర్మ గారికి బ్రేక్ ప్యాడ్ మార్చాను, పదిహేను వందలు", SOLO_CTX);
  assert.equal(brake.target.ref, REF.sharmaSolo);
  assert.equal(brake.fields.amount, 1500);
  const khan = parse("ఖాన్ గారి బండి రెడీ, ఇంకా 2000 బాకీ", TEAM_CTX);
  assert.equal(khan.target.ref, REF.splendor);
  assert.equal(khan.fields.status, "completed");
  assert.equal(khan.fields.amount, 2000);
  assert.equal(khan.fields.payment, "pending");
  const gave = parse("గుప్తా గారు 500 ఇచ్చారు", SOLO_CTX);
  assert.equal(gave.target.ref, REF.guptaSolo);
  assert.equal(gave.fields.amount, 500);
  assert.equal(gave.fields.payment, "received");
  const wait = parse("అయ్యర్ గారి ఐ ట్వంటీ కి పార్ట్స్ కోసం వెయిటింగ్", TEAM_CTX);
  assert.equal(wait.fields.status, "waiting_parts");
  assert.equal(parse("అన్డూ", TEAM_CTX).intent, "undo");
});

test("a member is given a job, with a due day", () => {
  const u = parse("శర్మ గారి స్విఫ్ట్ సలీంకి ఇవ్వండి, రేపు సాయంత్రం వరకు", TEAM_CTX);
  assert.equal(u.intent, "schedule");
  assert.equal(u.fields.assignee_said, "Salim");
  assert.equal(u.fields.due, "tomorrow");
});

test("a Telugu verb or word of the lexicon is never read as a customer by its sound", () => {
  // "చేశా" sounds like Joshi, "డబ్బు" like Dubey
  const u = parse("శర్మ గారి స్విఫ్ట్ సర్వీస్ చేసా, డబ్బు రేపు ఇస్తారు", TEAM_CTX);
  assert.equal(u.target.ref, REF.swift);
  assert.equal(parse("థామస్ గారి యాక్సెస్ డెలివరీ చేశాను", TEAM_CTX).target.ref, REF.access);
  assert.equal(sameStrict("చేశాను", { name: "Joshi ji", spoken: null }), false);
});

test("a Telugu name with the word-final anusvara is the Latin name", () => {
  assert.equal(sameStrict("సలీం", { name: "Salim", spoken: "सलीम" }), true);
  assert.equal(sameStrict("సలీంకి", { name: "Salim", spoken: "सलीम" }), true);
});
