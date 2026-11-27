# Bug log

Read this before starting any task. Add a row whenever something goes wrong that was not simply "not written yet": a wrong assumption, a test that passed for the wrong reason, a tool that behaved unexpectedly, a rule of the spec that was misread. The **Rule** column is binding on every later task.

How to add a row:

1. Write what happened and the root cause, not the symptom. "The test failed" is a symptom. "The parser split 1,500 at the comma" is a cause.
2. Name the test or check that now catches it. A bug with no check will come back.
3. Write the rule as one sentence that a person who has not seen the bug can follow.

| # | Date | Where | What went wrong | Root cause | Fix | Caught by | Rule |
|---|---|---|---|---|---|---|---|
| 1 | 27 Nov | Setup | A type-check's result could not be trusted: the exit code shown was not the compiler's | The command was piped into `head`, so the exit code was `head`'s. Run again with no pipe, the type-check passed, but a failure would have been hidden the same way | Re-ran the command with no pipe | The work contract, step 4 | Read a command's exit code from the command itself. Never judge pass or fail through a pipe |
| 2 | 27 Nov | Setup | `tsc` rejected every relative import ending in `.ts` (TS5097) | Node runs TypeScript directly and needs the `.ts` ending; the old tsconfig still assumed a compile step | `allowImportingTsExtensions` and `noEmit` in `tsconfig.base.json` | `npm run typecheck` | Relative imports end in `.ts`. `tsc` only checks types and never writes files |
| 3 | 27 Nov | Setup | The first choice of linter, typescript-eslint, could not be used | Its supported range is TypeScript below 6.1; the repo uses 7. It was ruled out from its stated range, before any install | Biome | `npm run lint` | Check a tool's supported versions before choosing it |
| 4 | 27 Nov | Setup | Lint failed as soon as documents were added under `docs/` | Biome 2.6 also formats Markdown and wanted to re-align every table | `!docs` in `biome.json` | `npm run lint` | Documents under `docs/` are not linted. Do not let a formatter rewrite them |
| 5 | 27 Nov | Setup | Commands typed as `docker` ran podman, so no check so far has used Docker itself | On Wilson's laptop `docker` is an alias for podman; Docker Desktop's own client is `/usr/local/bin/docker` and its daemon was off | The reports name podman; the judges' `docker compose up` is still to run | Each gate, which needs `docker compose` | Say which container tool ran. A podman run is not the judges' `docker compose up` |
| 6 | 27 Nov | Planning | Section 9 of the design was read in an older version than section 16 | The design file was being edited while it was read | The plan names commit `90ace66` as its spec | The plan's header | Work from a committed version of the spec and name the commit |
| 7 | 27 Nov | Setup | The local checks ran on Node 22 while the plan and the image need Node 24 | The shell's default Node is 22; `.nvmrc` says 24 but nothing had run `nvm use` | Re-ran every check after `nvm use`; the work contract now starts with `node -v` | The work contract, step 1 | Run `node -v` before trusting a local result. It must print v24 |
| 8 | 27 Nov | Planning (A3, A7) | The first draft of the plan put a foreign key on `request_log.session_id` and also had logout delete the session. Logout would have failed for anyone who had said a sentence | A foreign key was added without deciding what a delete of the parent row does | `ON DELETE CASCADE` on that key; a case in A3 and one in C7 | A3 "delete the session", C7 "a save, then logout" | For every foreign key, decide what happens when the parent row is deleted, and test that delete |
| 9 | 27 Nov | Planning (B5, C8) | A test expected "Reddy ji ki Baleno, oil badla" to be an update. By the parser's own table it is `unknown` | The expected value was written from what the product should do, not worked out from the rule's rows in order | The case now states `unknown`; the update case uses a sentence with a status word | B5, C6 | Work out an expected value from the spec's rule, row by row, before writing it into a test |
