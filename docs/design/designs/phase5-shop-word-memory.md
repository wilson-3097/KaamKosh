# Phase 5: a memory of each shop's words (v2, after review)

Status: built (28 Nov), after review by three fresh reviewers (design critic, implementation readiness, zoom-out). This version
replaces the first draft's separate pair table. Code: `backend/src/say/{names,parser,checks,model,apply,pipeline}.ts`,
`backend/src/routes/{say,jobs}.ts`, `backend/src/shopdb.ts`, `backend/src/schema.sql`.

## Why

Speech-to-text hears a shop's names badly, and the same way each time ("Sharma ji" as "Sharman ji", "Swift" as
"Sweet"). A speaker who fixes it today fixes it again tomorrow. Goal: a name misheard and fixed once comes out right the
next time, with no batch job and no change to the words as heard.

## Goals, non-goals, anti-goals

Goals: learn "heard as" spellings from fixes the user already makes; use them on every sentence; let the owner see and delete them.

Non-goals: no audio kept; no numbers, amounts, phones, plates or dates; no learning across shops; no shared seed word
list (cut: content work with no way to verify it in the time left); no prompt hint lines beyond a short per-entry field;
no pair-count cap beyond five per entry.

Anti-goals: a wrong rupee or customer saved because of a learned spelling; "Sharma" learned as "Gupta"; a silent
resolution when two customers could be meant.

## Design: aliases live on the entity

`customer.aliases text[] NOT NULL DEFAULT '{}'` and `machine.aliases text[] NOT NULL DEFAULT '{}'` (the spellings the
speech service gave for this customer or vehicle). Because they sit on the row, a customer or vehicle that goes takes its
aliases with it, and `mergeCustomers` unions them (no dangling `c12`/`v7` refs, no new table, RLS already on).

### Learning (inside the transaction of the fix)

An alias is added when all of these hold:
1. The fix renames an existing customer or vehicle (typed `PATCH /api/jobs/:id` name edit), or "nahi, Verma ji" moves a
   save and the first sentence's `customer_said` is set.
2. The old (heard) name and the new (meant) name sound alike: `sameLoose` is true, they are not equal, and both
   `nameKey`s are at least four letters. "Sharma" to "Gupta" fails, so it is never stored.
3. Neither side has a digit (checked on the final `nameKey`).
4. The heard name is not the exact name of another entry of the shop.
Five aliases per entity at most; the oldest goes first. A typo fixed by hand also stores its misspelling, which is
harmless: it can only match a word that really looks like the name.
Undo of the fix does not remove the alias (it is a spelling, not data). The owner can delete it from the list below.

### Use

- Matching: `sameStrict`'s stored argument gains `aliases`, and a window of words equal (by `nameKey`) to an alias
  matches that entry. One shared lookup is used at every call site: `windowMatch` in `parser.ts` (the rules path),
  `mention` and the solo match in `checks.ts`, and the members lookups. If an alias also equals another entry's exact
  name, both entries match and the existing "Which job?" question is asked: nothing is resolved silently.
- Model path: an entry whose alias appears in the transcript counts as said in `checkModelOutput`'s `saidName`, so the
  model naming the canonical customer is not nulled; each entry in the model prompt carries `heard_as` when it has
  aliases, with one line in the system prompt saying what it is.
- Speech key terms: in `keyTerms`, the names of entries that have aliases come first, then members, then the rest,
  deduplicated before the slice (an entry with several vehicles is no longer repeated).
- The transcript and the saved work text stay exactly as heard.

### Seeing and deleting

`GET /api/words` (manager or solo owner): `[{ entity, id, name, alias }]`. `DELETE /api/words?entity=&id=&alias=`
removes one. A technician gets 403 on both.

## Approaches considered

1. Aliases on the entity (chosen): smallest, dies with the row, no refs, easy to list and delete.
2. A separate `shop_word(shop_id, heard_key, meant_ref)` table (first draft): refs go stale (a customer becomes a vehicle
   entry when it gains a machine), merges and deletes dangle, and it needs its own cache and eviction.
3. Key terms only, no aliases: helps hearing but never corrects what the service already misspelled.

## Answers to the open questions

Two confirmations before use: not needed, because a learned alias can only choose among the shop's own entries and a
collision asks. Technician fixes: allowed, since "nahi, X" is strong evidence of a mishearing and the owner can delete.
Shared spoken names: two matching entries ask "Which job?".

## Done when

On a real server a name misheard and fixed once is matched correctly the next time, the transcript is unchanged, a
Sharma to Gupta edit stores nothing, a collision asks, and the owner can list and delete aliases.
