# The sentence corpus

`*.json` here are sentences a shopkeeper or technician might say, in Hindi (`hi`), Hinglish (`hinglish`), English (`en`),
Kannada (`kn`), Bengali (`bn`), Tamil (`ta`) and Marathi (`mr`), each with what the speaker means. The file name is
`<category>.<language>.json`; the categories are `new_job`, `work_amount`, `payment`, `status`, `assign_due_parts`,
`estimate_need`, `correct_undo`, `questions` and `traps` (sentences a reader must NOT misread: two amounts, a phone
number, an unknown customer, no information at all).

A row: `id`, `lang`, `style`, `ctx` (`team`: a manager with technicians; `solo`: a one-person shop), `text`, `expect`
and an optional `note`. `style` is how the sentence is written: `native_words` and `native_digits` (the language's own
script), `latin_digits`, `english_words`, `latin` (the language written in English letters), `mixed`, `plain`,
`digits`, `number_words`, `fillers` ("umm, woh ..."), `name_variant` (a name spelled another way).

`expect` is what the speaker MEANS, never what the code happens to answer. A field that is absent is not checked. A
field that is `null` must be read as nothing. `intent` is `update_job`, `new_job`, `correct`, `undo`, `remove_job`,
`schedule` (who does the job, by when), `ask_history`, `ask_status`, `ask_count`, `ask_today`, `ask_mine`, `unknown`.
`ref` is a customer or vehicle of the fixtures (`fixtures.ts`): `v1`... a vehicle, `c1`... a customer. A customer who
is not in the shop has `unknown_customer: true`; an unclear one has `ambiguous: true`: either must never be given a
`ref`. Amounts are whole rupees; `amount_kind` is `charged`, `estimate` or `total`.

How a reading is judged (`corpusEval.ts`): `ok` when every expected field is read; `missed` when something meant is
not read (the speaker is asked again: a cost, not a bug); `wrong` when a field is read with a different value (a wrong
save if it were saved: a bug).

## What runs

- `corpus.test.ts` is the ratchet over the rules (no model): rows that read right must stay right, and no row may read
  wrong that did not. `UPDATE_CORPUS=1 node --test src/say/corpus.test.ts` takes improvements into
  `corpus.baseline.json`.
- `node backend/scripts/corpus-report.ts [--list wrong|missed] [--lang kn] [--cat payment]` prints the rates by
  language, style and category.
- `node --env-file=.env backend/scripts/corpus-e2e.ts --sample 60 --pause 4000 --order groq,gemini` runs the whole app
  over a fresh in-memory database per sentence with the real model providers (never a DATABASE_URL). It prints only
  what the app answers, the mode (`model` or `rules`: a rate-limited provider falls back to the rules and says so), the
  time, and the verdict. Free-tier providers are rate limited: keep `--pause` at 3 to 4 seconds.

The corpus was written by Claude from facts (a job, an amount, a payment...) rendered into sentences, then read again
by a second reader who had not seen the expectation. It is typed text, not a recording: a speech recogniser writes
numbers, names and English words in its own ways, and that is not tested here.
