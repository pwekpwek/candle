# Build State — CandleLab Studio v0.1 to v0.3

The single place that says where the build is. **Each wave runs in its own chat** (owner's instruction, 2026-11-15). A chat reads this file, does its wave, updates this file, commits, and stops. The lead orchestrator chat then checks the commit and starts the next wave's chat.

## How a wave chat works

1. Read `docs/ARCHITECTURE.md`, this file, and your wave's rows in `docs/specs/6 Implementation Plan.md`. Read only the spec sections your tasks name.
2. You are that wave's orchestrator. Give each task to a subagent on the model the plan assigns (Haiku, Sonnet). Run tasks in parallel only when their files do not overlap (see the ownership table). Brief each subagent with: its task row, the files it owns, the spec sections to read, the contracts to code against, and its acceptance check.
3. Escalate only with a reason: Haiku to Sonnet after one failed attempt, Sonnet to the strongest model after two, or sooner when the failure exposes a gap in the spec. Record every escalation below.
4. Review each diff against the spec yourself. Then run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` and read the output.
5. Update the wave table and the log below. Commit on `feat/v0.1-gramguard` with a message starting with the wave and task numbers. Then push the branch as described under GitHub.
6. Stop. Report: tasks done, models used, escalations, commands with real results, the commit SHA, and anything the next wave must know. Do not start the next wave.

Never claim a check that was not run. If a task cannot meet its acceptance check, say so and leave it marked incomplete.

## Fixed facts

- Repository folder: `G:\Users\Jubert Cute\Downloads\jun\yalen\candle`. Branch `feat/v0.1-gramguard`. Pushed to `origin` (see GitHub below).
- **B-1 is cleared:** pushes go to `pwekpwek/candle` as the `pwekpwek` account (see GitHub below). Never push as `jubert-natura`.
- Node v24.14.1, npm 11.11.0. Next 16.4.6, React 19.3.0, TypeScript 5.9.3, Tailwind 4.3.3, Vitest 5.1.0, Playwright 1.65.1, Dexie 4.4.7, Zod 4.6.7.
- Playwright's Chromium **is installed** (wave 3, `npx playwright install chromium`). `npm run test:e2e` runs the shell spec.
- `npm run typecheck` runs `next typegen` first (the `pretypecheck` script). That is expected.
- D-1 to D-14 are accepted. D-15: light and dark tokens, follow the device setting, no toggle.

## Waves

| Wave | Tasks | Status | Commit |
| --- | --- | --- | --- |
| 1 | T01 scaffold | Done | `1192b4a` |
| 2 | T02 contracts, T02b design blueprint | Done | `25af9d0` |
| 3 | T03 shell, T04 Zod schemas, T05 messages, T06 fixtures, T08 engine core | Done | The commit titled "Wave 3 (T03, T04, T05, T06, T08)" (`git log --oneline`) |
| 4 | T07 engine tests, T09 engine validation, T10 Dexie repositories | Done | The commit titled "Wave 4 (T07, T09, T10)" (`git log --oneline`) |
| 5 | T11 version save, T12 backup export, T16 materials, T17 results panel | Done | The commit titled "Wave 5 (T11, T12, T16, T17)" (`git log --oneline`) |
| 6 | T13 bad backup fixtures, T14 restore checks and plan, T18 editor, T19 list, T20 formula page | Done | The commit titled "Wave 6 (T13, T14, T18, T19, T20)" (`git log --oneline`) |
| 7 | T15 restore apply, T21 revise and scale | Done | The commit titled "Wave 7 (T15, T21)" (`git log --oneline`) |
| 8 | T22 backup page | Done | The commit titled "Wave 8 (T22)" (`git log --oneline`) |
| 9 | T23, T24 end-to-end tests | Done | The commit titled "Wave 9 (T23, T24)" (`git log --oneline`) |
| 10 | T25 integration review, T26 final run, T27 handoff | Done | The commit titled "Wave 10 (T25)" is the tested candidate; T26 results and the T27 handoff note are in the vault (see the log) |

## v0.2 — BatchTrace first slice (2026-11-18)

Branch `feat/v0.2-batchtrace`, from the v0.1 candidate `8b0c32c`. Scope, plan and compatibility: `docs/v0.2-batchtrace.md`. Results and the commit SHA are in the vault handoff `Projects/apps/candle/Sessions/2026-11-18 - v0.2 BatchTrace - Development Handoff.md`.

Models: lead (Opus) wrote the batch record, schema 2, backup format 2 and their unit tests, reviewed every diff and ran the checks; Sonnet wrote the batch screens and their unit tests, and the browser tests. Two app issues found by the browser tests (a 1px overflow on the formula page at 375px, and a first click swallowed by a blur error) were fixed by the lead.

## v0.2 — CurePilot (2026-11-19)

Branch `feat/v0.2-curepilot`, stacked on `feat/v0.2-batchtrace` (its PR merges into that branch). Scope, data model, compatibility and delete rules: `docs/v0.2-curepilot.md`. Results and the commit SHA are in the vault handoff `Projects/apps/candle/Sessions/2026-11-19 - v0.2 CurePilot - Development Handoff.md`.

- **Storage:** IndexedDB schema 3 (IndexedDB version 30) adds `curePlans` (key = batch id) and `productionPlans`. Schema 1 and 2 databases upgrade in place (`tests/unit/db/upgrade.test.ts`, plus a real BatchTrace browser profile, see the handoff).
- **Backup format 3** adds both stores; formats 1 and 2 are read and migrated in memory. `tests/fixtures/backups/good-v2.json` is a real BatchTrace (format 2) export. `bad-03-newer-version.json` now uses format 4.
- **Pure schedule logic** in `src/lib/schedule` (contract in `contract.ts`): local-date arithmetic in UTC, item states, the nav attention count.
- **Data-layer changes other screens must know:** `batches.create` takes an optional `productionPlanId`; `batches.delete` also deletes the cure plan and reopens a linked planned entry; `formulas.deletePermanently` also deletes the formula's open planned entries; `formulas.deletionImpact` has `productionPlans`; `batches.deletionImpact` is new.

Models: lead (Opus) wrote the design note, types, schemas, schema 3, the repositories, backup format 3, the schedule contract and their unit tests, reviewed every diff and ran the checks. Sonnet wrote the schedule logic and its tests, the screens and their tests, and the browser tests.

## v0.2 — BurnMatrix (2026-11-19)

Branch `feat/v0.2-burnmatrix`, stacked on `feat/v0.2-curepilot` (its PR merges into that branch). Scope, data model, photo handling, the milestone link, compatibility and delete rules: `docs/v0.2-burnmatrix.md`. Results and the commit SHA are in the vault handoff `Projects/apps/candle/Sessions/2026-11-19 - v0.2 BurnMatrix - Development Handoff.md`.

- **Storage:** IndexedDB schema 4 (IndexedDB version 40) adds `burnSessions` and `burnPhotos`. Schema 1 to 3 databases upgrade in place (`tests/unit/db/upgrade.test.ts`, plus a real CurePilot browser profile, see the handoff).
- **Backup format 4** adds both stores. Photos are base64, each with its SHA-256 checked on restore. Formats 1 to 3 are read and migrated in memory. `tests/fixtures/backups/good-v3.json` is a real CurePilot (format 3) export. `bad-03-newer-version.json` now uses format 5. `MAX_BACKUP_BYTES` is 256 MiB, and `exportBackup` returns `sizeBytes`.
- **Pure logic** is in `src/lib/burnmatrix` (contract in `contract.ts`): weight loss, mg per hour (BigInt half-up), totals, the comparison model and the CSV. Photo preparation is in `src/lib/photos` (contract in `contract.ts`).
- **Data-layer changes other screens must know:**
  - `batches.delete` throws `in-use` while the batch has burn sessions, and `batches.deletionImpact` has `burnSessions`.
  - `curePlans.save` and `curePlans.delete` clear session links to milestones they remove.
  - A new `DataErrorCode` `storage-full`.

Models: lead (Opus) wrote the design note, types, schemas, schema 4, the repositories, backup format 4, the two contracts and their unit tests, reviewed every diff and ran the checks. Sonnet wrote the calculations, photo handling, the screens and their tests, and the browser tests.

## v0.2 — Integration QA (2026-11-21)

Branch `feat/v0.2-integration`, from `feat/v0.2-burnmatrix` (`359fa76`); its PR merges into that branch. Plan, how to rerun and the findings: `docs/v0.2-integration-qa.md`. Results, the commit SHA and the one-page v0.2 summary for Codex are in the vault handoff `Projects/apps/candle/Sessions/2026-11-21 - v0.2 Integration QA - Development Handoff.md`.

- **Workflow test:** `tests/e2e/integration.spec.ts` walks formula v1 → scale to v2 → batches from each → cure plan with a planned burn test → planned production turned into a batch → burn tests on two batches (one linked) → compare, print reports, CSV → backup → restore in a fresh context, at 1280px and 375px.
- **Upgrade chain:** `tests/upgrade-chain/` (not in `npm run test:e2e`) serves the four real builds in turn on port 3000 in one Chromium profile and diffs every IndexedDB store across each upgrade, then restores format 1, 3 and 4 backups into fresh profiles.
- **Data-layer rule added:** a burn test is never dated before its batch was made. `batches.update` refuses a production date later than the batch's earliest burn test, and `burnSessions.create`/`update` refuse a test date before the production date (`invalid`). The batch edit form shows a field error for it.
- **Focus ring:** Tailwind 4's `outline-none` (`outline-style: none`) on buttons, inputs, selects and textareas hid the one global `:focus-visible` outline. It is removed from focusable controls; `tests/e2e/focus.spec.ts` guards it.
- **Test infrastructure:** `playwright.config.ts` reads `E2E_PORT` (default 3000). The two flaky `shell.spec.ts` tests now target the header's "New formula" link and wait for hydration before using the keyboard.

Models: lead (Opus) wrote the QA plan, the upgrade chain, the cross-slice review and the data-layer fix with its unit tests, and ran the final checks. Sonnet wrote the workflow test, the wording and keyboard audit, the shell test fixes, the batch form error and the focus ring fix.

- **Medium findings fixed (second commit, owner's request):**
  - M-1 and M-2: stored dates and existing shared links are kept on edit, and the restore preview counts them.
  - M-3: the CSV column says "Maker's conclusion".
  - M-4: the Replace warning names every kind of record it removes.
  - M-5: the judgement-word scan covers `batches`, `schedule` and `backup`.
  - M-6: dialogs return focus to their opener.
  - M-7: focus moves to a neighbour after a row is removed.

v0.2 is complete pending Codex verification. Next: v0.3 (vault Tasks note).

## v0.3 — Lots, suppliers, batch search, filters and export (2026-11-24)

Branch `feat/v0.3-lots`, from `feat/v0.2-integration` (`c922234`); its PR merges into that branch. Scope, data model, snapshot rules, compatibility and the CSV columns: `docs/v0.3-lots.md`. Results, the commit SHA and the migration and backup evidence are in the vault handoff `Projects/apps/candle/Sessions/2026-11-24 - v0.3 Lots and Suppliers - Development Handoff.md`.

- **Storage:** IndexedDB schema 5 (IndexedDB version 50) adds `suppliers` and `materialLots`. Batches gain an optional `lots` array (lot id plus a snapshot of the code and supplier). Schema 1 to 4 databases upgrade in place (`tests/unit/db/upgrade.test.ts` from a real schema 4 database, plus a real v0.2 browser profile, see the handoff).
- **Backup format 5** adds both stores. Formats 1 to 4 are read and migrated in memory; their batches are checked without `lots`. `bad-03-newer-version.json` now uses format 6. Orphan checks: a lot's material and supplier, a batch's linked lot (`CheckFailure` orphans gains `materialLots` and `batchLots`).
- **Pure logic** in `src/lib/batchtrace` (contract in `contract.ts`): URL query parsing and writing, search and filters, the batch CSV.
- **Data-layer changes other screens must know:**
  - `batches.create` and `update` take an optional `lots: BatchLotInput[]`. On update, leaving it out keeps the stored links.
  - New repositories `suppliers`, `materialLots` and `batchTrace` (one read for the Batches list).
  - `APP_VERSION` is "0.3.0".

Models: lead (Opus) wrote the design note, types, schemas, schema 5, the repositories, backup format 5, the batchtrace contract and their unit tests, reviewed every diff and ran the checks. Sonnet wrote the search, filter and CSV logic, the format 5 updates to older tests, the library and batch screens with their tests, and the browser tests.

## v0.3 — Restore integrity fix (2026-11-28)

Branch `fix/v0.3-restore-integrity`, from `feat/v0.3-lots` (`35712da`); its PR merges into that branch. Fixes the High finding Codex confirmed on `35712da`: a checksum-valid but incomplete file whose parents were only on the device passed the check, "Replace everything" cleared those parents, and the restore reported success with unreadable records. Results, the commit SHA and the before/after reproduction are in the vault handoff `Projects/apps/candle/Sessions/2026-11-28 - v0.3 Restore Integrity Fix - Development Handoff.md`.

- **New:** `src/lib/backup/integrity.ts` (pure): `findBrokenLinks`, `restoreProblems`. `RestorePlan.problems` lists the required links a plan would break, judged on the data after the chosen mode. `applyRestore` recomputes them from the device it reads inside its transaction, before clearing or writing, and refuses with `RestoreResult` reason `"integrity"` (with `problems`). Nothing changes on refusal, meta included.
- **Required links:** version→formula; measurement, batch and planned entry→version of the same formula; batch→linked lots, each of a component the version has and of that component's material (LT-5); cure plan, burn test→batch; planned entry→batch of the same version; photo→burn test; lot→material and supplier. **Soft, not checked:** a version's parent version and input materials, a burn test's planned-test link and wick material, batch lot snapshots.
- **Unchanged:** `checkBackupText` (it still counts device ids, since it does not know the mode), backup formats 1 to 5, the stale check.
- **Screen:** the restore preview shows "This file can't be restored this way." with the first record and reason, and the Restore button is off, until the maker picks a mode that works or another file. New wording in `src/lib/messages.ts`, marked `WRITTEN HERE (restore integrity)`.
- Resolves LT-5 and the first two L-1 items; the v0.2 decision "the orphan check counts device ids on Replace everything" is superseded.

Models: lead (Opus) reproduced the bug as a failing test, designed and wrote the fix, the screen change and the wording, and ran the final checks; a Sonnet subagent wrote the regression matrix (`tests/unit/backup/integrity-matrix*.test.ts`).

## v0.3 — CandleFix (2026-11-28)

Branch `feat/v0.3-candlefix`, from `fix/v0.3-restore-integrity` (`db1730d`); its PR merges into that branch so the restore fix stays its own reviewable commit. Design and plan: `docs/v0.3-candlefix.md` (also in the vault as `Projects/apps/candle/Sessions/2026-11-28 - v0.3 CandleFix - Implementation Plan.md`). Results, the commit SHA and the migration, backup and photo evidence are in the vault handoff `Projects/apps/candle/Sessions/2026-11-28 - v0.3 CandleFix - Development Handoff.md`.

- **New:** investigations of a batch (observed issues from a fixed list, notes, up to 12 photos), built-in things to check (prompts, not a diagnosis; ticks keep the label they were ticked with), maker-written hypotheses with neutral statuses kept apart from observations, corrective experiments (a hypothesis → a follow-up batch and its burn tests), a before-and-after view and a timeline, and an all-investigations list reached from Batches.
- **Data:** schema 6 (IndexedDB 60) adds `investigations`, `investigationPhotos`, `correctiveExperiments`. Backup format 6 adds them; formats 1 to 5 are read. `integrity.ts` gains the new required links (see ARCHITECTURE "v0.3 CandleFix decisions").
- **Delete rules:** batch delete refused while it has an investigation or is a follow-up batch; burn test delete refused while an experiment lists it; hypothesis removal refused while an experiment follows it; investigation delete removes its photos and experiments after a counted confirmation.
- **Upgrade chain:** `tests/upgrade-chain/run-candlefix.sh` serves the restore-fix build and this build in one Chromium profile (phases `v03fix`, `candlefix`) and restores the format 5 and format 6 files into fresh profiles (`restore05fix`, `restore06`).

Models: lead (Opus) wrote the design, types, schemas, repositories, delete guards, backup and integrity changes and their tests, and ran the final checks; Sonnet subagents wrote the pure logic (`src/lib/candlefix`), updated the existing tests for format 6, built the two halves of the UI, and wrote the end-to-end tests.

## v0.3 — TrueCandle Cost (2026-11-29)

Branch `feat/v0.3-cost`, from `feat/v0.3-candlefix` (`ac75476`); its PR merges into that branch. Design and plan: `docs/v0.3-cost.md` (also in the vault as `Projects/apps/candle/Sessions/2026-11-29 - v0.3 TrueCandle Cost - Implementation Plan.md`). Results, the commit SHA, the worked-batch reconciliation and the migration and backup evidence are in the vault handoff `Projects/apps/candle/Sessions/2026-11-29 - v0.3 TrueCandle Cost - Development Handoff.md`.

- **New:** a default price on materials (per kg for wax and oils, each for wicks and vessels), a purchase on lots (amount paid for the quantity received), optional "Candles made" and "Sellable" on batches, a packaging and items list (`/materials/items`), and **cost sheets** (`/costs`) from a version (planned weights) or a batch (measured weights and its lots): materials, items per sellable candle or per batch, labour, overhead (fixed or a percentage of materials and labour), a testing allowance, failed candles spread over sellable ones, cost per sellable candle, and wholesale and retail scenarios by price or target margin, with a "Prices include 12% VAT" switch (off by default).
- **Money:** integer centavos, exact fractions in `@/lib/cost`, rounded half up only when shown. Worked batch WB-1 (`tests/fixtures/cost-worked-batch.ts`) is the test vector for the calculator, the data layer and e2e.
- **Data:** schema 7 (IndexedDB 70) adds `costItems` and `costSheets`; materials, lots and batches gain optional fields (no index, no record moves). Backup format 7 adds both stores; formats 1 to 6 are read, each with its own record shapes, so an older file carrying a price, purchase or candle count is refused as damaged. `integrity.ts` gains the cost sheet links (see ARCHITECTURE "v0.3 TrueCandle Cost decisions").
- **Delete rules:** batch delete and formula delete refused while a cost sheet is based on them. Lots, materials and packaging items never block: sheets hold snapshots.
- **Upgrade chain:** the schema 6 to 7 real-profile check reuses the `tests/upgrade-chain/` pattern (see the handoff for the run and its evidence).

Models: lead (Opus) wrote the design, types, schemas, repositories, delete guards, backup and integrity changes and their tests, the calculator contract, and ran the final checks; Sonnet subagents wrote the calculator (`src/lib/cost`), updated the existing tests for format 7, built the two halves of the UI, and wrote the end-to-end tests.

## v0.3 — Traceability QA (2026-11-29)

Branch `feat/v0.3-traceability`, from `feat/v0.3-cost` (`017598e`); its PR merges into that branch. Plan, results and findings: `docs/v0.3-traceability-qa.md`. SHAs, checks, the upgrade-chain and backup evidence and the one-page v0.3 summary for Codex are in the vault handoff `Projects/apps/candle/Sessions/2026-11-29 - v0.3 Traceability QA - Development Handoff.md`.

- **Acceptance:** batch records can be found and exported with their original formula version, ingredient lots, tests, defects and related costing records.
- **New:** the batch record read model (`batchRecord.read`, one read-only transaction), the batch record page and printable report (`/batches/[batchId]/record`, `/record/report`), "Batch record" links on the batch page and the Batches list, and three batches CSV columns (investigations, latest cost per sellable candle, whether that sheet is complete). Snapshots are shown as recorded; current values only as "Now reads as" hints. **No schema or backup format change** (schema 7, IndexedDB 70, format 7).
- **L-1** (its own commit): planned entries that share a batch are flagged on the Schedule page, the entry page and the restore preview; the maker chooses which entry keeps the batch (`productionPlans.releaseBatch`); nothing changes stored data automatically, and `batches.create` refuses an entry when another already names that batch id.
- **Fixed:** H-1, typing a date into the Batches date filters. Medium and Low findings are recorded for the owner in the QA doc.
- **Tests:** `tests/unit/db/batch-record.test.ts`, `tests/unit/db/shared-batches.test.ts`, `tests/unit/batch-record-ui/`, `tests/e2e/batch-record.spec.ts`, `tests/e2e/shared-batch.spec.ts`, the workflow test `tests/e2e/traceability.spec.ts`, and the one-profile upgrade chain `tests/upgrade-chain/run-trace.sh` (v0.1 to schema 7, then restores of formats 1 to 7).

Models: lead (Opus) wrote the plan and baseline, the read model, the L-1 data layer, the upgrade-chain phases and runs, the code review and the WB-1 recheck, and ran the final checks. Sonnet subagents built the record page, report and CSV columns, the L-1 screens, the workflow test, the wording and keyboard audit, and the H-1 fix.

## Wave 3 handover

Superseded. The wave 3 chat resumed and finished: all five tasks are reviewed and committed (see the log). The scratch file `tests/unit/_tmp/cross.test.ts` mentioned in the earlier snapshot was the orchestrator's own cross-check and has been deleted.

## v0.3.1 — Fix pass (2026-11-29)

Branch `fix/v0.3.1`, from `feat/v0.3-traceability` (`5d426893658fed78ca2f05ab502de1c3d76d1384`); its PR merges into that branch. Fix list, tests and what was left alone: `docs/v0.3.1.md`. The head SHA, the checks with their results and the skipped items are in the vault handoff `Projects/apps/candle/Sessions/2026-11-29 - v0.3.1 Fix Pass - Development Handoff.md`; the owner's wording review sheet is `Projects/apps/candle/Sessions/2026-11-29 - Wording Review Sheet.md`.

- **Scope:** Medium findings M-1 to M-6 and the approved Low items of the traceability QA. **No schema, backup format or stored-data change** (schema 7, IndexedDB 70, format 7). The four owner decisions stay as built.
- **M-1:** `probeStorage` waits through a slow cold first open (a new throwaway open every 5 s, three attempts, any success counts) and still answers "blocked" at once on a clear refusal.
- **M-2 and Low focus items:** side sheets return focus to their opener; after a row is archived out of view or deleted, focus goes to the page's Add button; Clear filters focuses the search box and resets a part-typed date; hypothesis removal keeps focus in the form (already so; now tested).
- **Wording (all in `messages.ts`, marked `WRITTEN HERE (v0.3.1, …)`):** "Your assessment" on hypothesis statuses; "Follow-up experiment" on screen (stored names unchanged); "Price scenarios", "Estimated profit", and an incomplete-sheet note that says the totals leave out the missing prices; one name for the cost editor's link back; ₱ on screen and PHP only in CSV headers; one separator; "Candles made"; CSV header "Latest cost sheet has all prices"; the report's own Print label.
- **Tests:** `tests/unit/db/probe.test.ts`, `tests/unit/lots-ui/focus.test.tsx`, additions to the messages, batches list, investigation editor and cost editor tests, and `tests/e2e/v031-focus.spec.ts`. The verdict-word scans now cover every section a v0.3.1 string sits in, `batchCsv` included.
- **Skipped:** the calendar-icon focus ring on date inputs. The audit's other Lows that were not on the approved list stay recorded.

Models: Sonnet did the work and the checks. A Haiku subagent built the wording review sheet from the source (read-only). The lead chat (Opus) verifies the final commit.

## GitHub

**B-1 is cleared (2026-11-15).** The GitHub CLI is signed in as `pwekpwek`, which is the active account and the one to push with. `jubert-natura` is still stored in the CLI but must not be used. `origin` is `https://github.com/pwekpwek/candle.git`. **The repository is public** (made public on 2026-11-15 at the owner’s request, after the owner was told it contains the spec pack, two skill notes and a local folder path). Never commit credentials, real customer data or anything else that must stay private. Branch `feat/v0.1-gramguard` was first pushed at commit `90d733c810f86fdc7193ef204fdc67a0928420b5` (waves 1 to 3) and tracks `origin/feat/v0.1-gramguard`. It is the only branch, so GitHub shows it as the default branch.

To push: check `gh auth status` shows `pwekpwek` as the active account, then `git -c credential.helper= -c credential.helper="!gh auth git-credential" push`. Each wave chat pushes after its commit. The `pwekpwek` token has no `workflow` scope, so a push that adds files under `.github/workflows/` will be refused.

Lead orchestrator check of `90d733c` on 2026-11-15: `npm run lint`, `npm run typecheck`, `npm test` (11 files, 281 tests), `npm run build` and `npm run test:e2e` (10 tests) all passed.

## T25 integration review (2026-11-18)

Done by the lead orchestrator. No Critical or High finding is open.

**Arithmetic.** `tests/unit/gramguard/reference-crosscheck.test.ts` rebuilds the reference script's algorithm (`tests/reference/worked-examples.mjs`) and compares the engine with it: all 16 cases the script prints, and 20 000 seeded random formulas across every sizing mode, both bases and all three precisions, including the "no wax" and "rounds to 0 g" refusals. All match.

**Version immutability.** Only `versions.save` adds a version and only `applyRestore` writes or clears versions and measurements; nothing else in `src/` writes to `formulaVersions`. Planned figures on the formula page and in the scale preview come from stored `targets`. Covered by TEST-12, TEST-13, TEST-17 and the formula-page tests.

**Restore integrity.** One transaction with stale, busy and count checks (wave 7 review), TEST-19 to TEST-26, TEST-32, and the end-to-end round trip in a clean browser.

**Wording.** No user-facing text says or implies safe or compliant (the messages test scans every string; "safe" appears only in the two spec-sourced exceptions and in code identifiers). Fixed in this review: the shell's hard-coded strings moved to `MESSAGES.app` and `MESSAGES.storage`; the autosave pill's texts come from `MESSAGES.formula`; a V-04 message no longer offers "0.0" as a choice.

**Interface (UX Playbook checklist).** Checked in the in-app browser in light and dark at 375px and 1280px (and the pane's ~750px tablet layout): saved formulas, editor (new and revise), formula page, materials, backup. No sideways scroll on any of them. Fixed in this review: the phone bottom bar showed "Backup and resto…"; it now shows "Backup" as the spec 3 phone wireframe does, while the link's accessible name stays "Backup and restore".

**Accepted and recorded (Low):**
- If a browser refuses a download after `exportBackup` succeeded, meta already counts that export as the last backup.
- "Replace everything" leaves drafts as they are, including a revise draft for a formula that no longer exists (the editor shows "Formula not found" for it).
- The backup page opens its own handle on the default database next to the data layer's.
- Message wording written during the build because the specs give none (listed under "Messages (T05)" and in each wave's notes) needs the owner's review before release.

**Not checked (recorded for the handoff):** a screen-reader pass, a full keyboard-only pass of create, save and restore (focus behaviour is covered by unit and end-to-end tests), the decimal keypad on a real phone (`inputmode` is set on every number field), and PRD-31's 100 ms budget with 10 oils (not measured).

## Notes for coming waves

- **Wave 3, T03:** installs the UI dependencies (shadcn/ui pieces, `lucide-react`, `dexie-react-hooks`). It is the only task in that wave allowed to run `npm install`. shadcn must not overwrite the tokens: `src/app/tokens.css` stays the only source of colour values, and no `.dark` class variant is added (D-15). `next.config.ts` has `cacheComponents: true`; route skeletons with dynamic segments must build under it (read the Next 16 docs in `node_modules/next/dist/docs/`).
- **Wave 3, T08** exports only the parsing, formatting and planning functions. The full `GramGuardEngine` check in `index.ts` is completed by T09 in wave 4.
- **Wave 3, T06 and wave 4, T07** must be written from the spec, not from the engine code, so the tests cannot mirror the implementation.
- **CALC-13** looks at the fragrance total only (see "Decisions made during the build" in `docs/ARCHITECTURE.md`). The Calculation Rules file itself still says "the fragrance total or any component"; the decision is recorded in the contract and the architecture note, not in the spec file.
- **Wave 4, `tsconfig.json` target is ES2017**, so BigInt literals (`1n`, `10n ** 3n`) fail with TS2737. T08 used `BigInt(1)` calls instead. T09 must do the same (or the owner raises the target to ES2020). `src/lib/gramguard/fixed.ts` exports `toSafeInt`, `toBig`, `divHalfUp` and `divHalfAwayFromZero` for T09 to reuse.
- **Wave 4, `computePlan` throws `RangeError`** for input `evaluateFormula` would reject first (non-integers, no waxes, scented with no oils, parts summing to 0, total-basis percentage of 100% or more). Call it only after validation. A `zero-component` result lists waxes first, then oils, in input order. `index.ts` ends with `_engineCoreCheck: Pick<GramGuardEngine, …16 names>`; T09 widens it to the full `GramGuardEngine`.
- **Wave 4, T07** can use `tests/fixtures/worked-examples.ts` (`ALL_WORKED_EXAMPLES`, `ALL_SCALE_EXAMPLES`, `ALL_MEASURED_EXAMPLES`, `WE_13`). Its plan and scale entries were cross-checked against `computePlan` in wave 3 (17 of 17 match). The WE-8 comparison, the partial case and the WE-13 rows are checked against the spec text only.
- **Schemas (T04)** are strict and add rules beyond the types: oils empty when `fragranceBp` is 0 and at least one when above 0; `totalMg = waxTotalMg + fragranceTotalMg`; component ids unique per version; vessel count × fill at most 1 000 000 g. Ids use `z.uuid()`, which checks the version and variant digits, so test data must use real v4 UUIDs (`crypto.randomUUID()`), not made-up ones such as `0000…0001`. `partsX100` is 1 to 999999 even for a single-row blend, so the editor (T18) must store 100 for a single row.
- **Messages (T05)** wording written because the specs have none (review before release): the CALC-17 note, the total-basis `basisExplanation`, singular forms in the restore messages, the orphan-measurement clause, `editor.saveFailed`, `storage.blockedWhatToTry`, the backup draft and replace texts, the add-wick and add-vessel rows. Restore failure reasons from `RestoreResult` (busy, stale, storage, mismatch, no-safety) have no wording yet: T22 needs them. The CALC-13 sentence follows the spec exactly ("can't hit 6%"), so it names no basis after the percentage. Two strings contain "safe" because spec 3 does ("somewhere safe", "safety backup"); the messages test lists them as explicit exceptions.
- **Shell (T03):** three nav destinations (Formulas, Materials, Backup and restore), as spec 3 and the blueprint say. "New formula" is a button in the Formulas page header. Shell strings still carry `TODO(T05)` and are not yet wired to `@/lib/messages`; the storage-blocked explanation text is written in the component. `--bottom-bar-height` is available for T18's fixed phone summary bar. Dynamic route skeletons use `use(params)` inside Suspense (Cache Components); a page that reads `useSearchParams` needs Suspense too. New dependencies: `shadcn`, `radix-ui`, `class-variance-authority`, `cn` (shadcn's own class-merge package), `tw-animate-css`, `lucide-react`, `dexie-react-hooks`. `globals.css` gained only two imports (`tw-animate-css`, `shadcn/tailwind.css`); the colour variables and `.dark` variant that shadcn injects were removed again.

- **Engine (T09), for T17, T18, T20, T21:** `@/lib/gramguard` now exports all 24 functions of `GramGuardEngine` (`_engineCheck` in `index.ts`).
  - `evaluateFormula` skips oil rows entirely while the fragrance field is invalid (no V-11 or oil parts errors on a fresh editor). Within a row, the material issue comes before the parts issue. The name limit counts code points. `input.changeNote` is trimmed like `input.notes`.
  - The CALC-17 note appears only when fragrance is 0 **and** at least one oil row has a material chosen (contract comment clarified this wave). The blank default oil row does not trigger it.
  - A V-04 issue's `lower` can be "0.0" (for example "0.05" at 0.1 g). The message then reads "Enter 0.0 or 0.1"; T25 should decide whether that wording needs a special case.
  - `fieldsFromVersion` returns `name: ""` because a version does not hold the formula name: the revise screen (T18, T21) must set the name from the formula. A version with no oils gives an empty `oils` array, and a single-row blend gets its stored parts as text ("1").
  - `evaluateScale` throws a plain `Error` on a method that does not fit the sizing mode, and reports the count and fill issues together when both are bad. A blank fill keeps the current fill. WE-9d's factor uses the rounded new amount (15002).
  - `compareMeasured`: with no oils, `fragrance` is null, and `total` and `actualBlend` appear once every wax is measured. `parseMeasured` treats whitespace-only text as "not measured".
  - `validate.ts` also exports `checkWeight`, `checkVesselCount`, `vesselsTooHeavy` and `FieldResult` (shared with `scale.ts`), so they are visible from `@/lib/gramguard`. Screens should not need them.
  - Correction to the wave 3 note on `computePlan`: a total-basis percentage of 100% or more throws only in wax mode. In total or vessels mode it returns `no-wax`. V-07 caps input at 50%, so no screen reaches either.
- **Engine tests (T07):** `tests/unit/gramguard/` holds the independent tests written from the spec (388 tests, TEST-01 to TEST-11). T08 and T09 keep their own development tests in `src/lib/gramguard/__tests__/`. `tests/unit/gramguard/helpers.ts` has an `EditorFields` builder and a material lookup that screen tests can copy.
- **Data layer (T10), for T11, T12, T16, T19:**
  - `@/lib/db` exports `openDatabase`, `createDataLayer`, `getDataLayer`, `probeStorage`, `DataError`, `bumpChangeCounter` and the contract types. `versions` and `measurements` are placeholders that reject with `Error("not implemented until T11")`: T11 swaps the two `TODO(T11)` lines and the two placeholder functions in `src/lib/db/index.ts`.
  - Change counter: call `bumpChangeCounter(db)` once per repository write call, inside the write's `db.transaction`, with `db.meta` in the transaction scope. `versions.save` bumps once (also when it creates the formula). `example.prepare` bumps once only if it created a material.
  - Errors: `src/lib/db/errors.ts` has `guard(fn)`, `toDataError`, `parseRecord(schema, value, what)` and `notFound(what, id)`. Wrap each repository method in `guard`; throw `DataError` inside the transaction and Dexie rolls back and rethrows it unchanged. Anything else becomes `DataError("storage")`.
  - Meta is one row per key (`META_KEYS` in `src/lib/db/meta.ts`, with `readMeta`). T12 writes `lastBackupAt`, `lastBackupCounts` and resets `changesSinceBackup` there.
  - Materials keep only the details of their own type; an empty details object is stored as an absent key. `update` rebuilds the editable fields, so a field the caller leaves out is removed: the edit form (T16) must send every field. `NameSchema` accepts untrimmed names, so repositories trim before validating.
  - `formulas.list` returns archived formulas too; the list screen (T19) filters. `setArchived` also sets `updatedAt`.
  - **Tests:** `import "fake-indexeddb/auto"` must be the first import in every data-layer test file, before `@/lib/db`, or Dexie reports "IndexedDB API missing". `tests/unit/db/harness.ts` has `setup()`, `makeClock`, `makeVersion`, `makeMeasurement` and `seedFormula` for T11 and T12 to reuse.
- **Version save (T11), for T18, T20, T21:**
  - Choose `versionId` (and `formulaId` for a new formula) once per Save attempt and reuse them on retry or double-tap: a repeated `versionId` returns `created: false` and writes nothing (PRD-19).
  - New formula: `target { kind: "new", formulaId }`, origin "initial", `parentVersionId` null, `scale` null. Revision: `target { kind: "existing", formulaId }`, origin "revision", `parentVersionId` = the version revised, `scale` null (`input.name` is ignored). Scaled: origin "scaled", `parentVersionId` = the source version, `scale { method, factorX10000 }`, `input` = the source's inputs with only the sizing changed. Any other combination is `DataError("invalid")`.
  - `ValidatedRow.rowId` is not stored; components get fresh ids on every save. To build `input` from a saved version (T21), any unique string works as `rowId`.
  - Errors to handle: "invalid" (bad request, or a material in neither the library nor the parent version), "calculation" (the plan failed), "not-found" (formula missing), "storage". On any failure nothing is written and the draft stays.
  - `draftKey: "new"` or the formula id deletes that draft in the same transaction; null keeps drafts.
  - `meta.requestPersistence()` is fired after a save that created something, not awaited.
  - `measurements.saveEntries(versionId, entries)` takes only the components that have a weight; `[]` clears every field. Unknown or repeated component ids are "invalid". `getForVersion` is undefined until the first save.
  - `tests/unit/db/harness.ts` gained `makeLibrary`, `we5Input`, `newFormulaRequest` and `revisionRequest`.
- **Backup export (T12), for T14, T15, T22:**
  - `@/lib/backup` exports `canonicalJson`, `sha256Hex`, `backupFileName`, `exportBackup` and the contract. T14 and T15 add check, plan and apply and widen the `Pick<BackupModule, …>` check in `src/lib/backup/index.ts`.
  - T14 recomputes the checksum as `sha256Hex(canonicalJson(envelope.data))` on the parsed data. `canonicalJson` throws `TypeError` on values JSON cannot hold; a parsed file cannot contain any.
  - `exportBackup` always sets `lastBackupAt` and `lastBackupCounts` and resets the change counter, including when T15 uses it for the safety backup before "Replace everything". That is intended: the safety backup is a real file the maker receives.
  - T22 turns `json` and `fileName` into a download (`Blob`, type `application/json`) and reads the last-backup line from meta after `exportBackup` resolves. Failures are `DataError("storage")`.
- **Material library and picker (T16), for T18:**
  - `@/components/materials` exports `MaterialPicker` (props: `type`, `value`, `onChange`, `label`, `id?`, `invalid?`, `describedBy?`, `allowNone?`, `excludeIds?`, `className?`), plus `MaterialsView`, `MaterialEditor`, `MaterialForm`. The picker is a native select with a name-only quick-add under it; with no material of that type the quick-add is open from the start. An archived current value still shows, marked "Archived".
  - Vessel capacity accepts whole millilitres only in the form (the schema allows fractions; a fractional value from a backup still displays).
  - **Validate-on-blur trap, applies to T18 and T22 too:** when a field shows its message on blur, the layout shifts and a click on the Save button below can land on nothing. The material form's Save button calls `preventDefault()` on `mousedown` so the field does not blur before the click. Do the same on every Save button that sits below fields validated on blur.
  - Material strings are in `MESSAGES.materials`; `typeName`, `typeTag`, `editTitle` and `addTitle` are objects keyed by material type.
- **Results panel (T17), for T18, T20, T21:**
  - `@/components/results` exports `ResultsPanel` (props: `plan`, `names`, `errors?`, `warnings?`, `compareTo?`, `heading?`, `className?`) and `PlanSummaryLine` (`plan`, `placeholder?`, `className?`). Non-empty `errors` beat everything; a null `plan` shows only the incomplete line; warnings show only with a plan.
  - `compareTo` (scale preview) matches rows by position and is dropped when the two plans have different numbers of waxes or oils.
  - The panel takes a `Plan`. A saved version has stored `targets` but no `Plan`; T20 must decide how the version view builds one (for example `computePlan(planInputFromVersion(v))` with the stored targets checked against it) without recalculating what is shown (DATA-03, F2).
  - It has no live region of its own. Result errors render as `role="alert"` notices, which may re-announce while typing: T18 should check this with the editor mounted.
  - Not yet seen on a real page (first mounted by T18). Checked by the orchestrator on a throwaway page at 300px and 375px.

- **Next.js keeps page state alive (found in wave 6, applies to every screen task):** with `cacheComponents: true`, a route is hidden with React `<Activity>` when the maker navigates away, not unmounted. Its `useState` values come back when the route is shown again (up to 3 routes are kept). Read `node_modules/next/dist/docs/01-app/02-guides/preserving-ui-state.md` before building a screen. What that means here:
  - A `useState` initialiser does NOT run again on a later visit. The editor came back with the previous formula still in it and its Save stuck, and the formula page never showed "Saved as version 2".
  - The editor pages and the formula and version pages now key their root component on `useRouter().bfcacheId`: a fresh instance on every push or replace navigation, state restored only on browser back/forward. A search-param-only `router.replace` keeps the same `bfcacheId`, so stripping `?saved=N` or `?example=1` does not reset the page.
  - The list and materials pages are not keyed: they re-read through `useLiveQuery` when shown again, and keeping the search text is wanted. T22 (backup page) must decide per piece of state; a restore result or an open "type REPLACE" dialog must not come back stale.
  - The browser tools also show the hidden route's controls: when a `find` returns two matches for one field, one is in a hidden route.
  - A render-time `Date.now()` (or `new Date()`, `Math.random()`, `crypto.randomUUID()`) in a component that renders during prerender is an error under Cache Components. Read the clock in the data query or an effect.
- **Restore checks and plan (T13, T14), for T15, T22, T24:**
  - `tests/fixtures/backups/good.json` is a real export (7 materials, 2 formulas, 3 versions, 1 measurement). The eleven `bad-*.json` files are each broken in one way; `README.md` there lists the refusal each must get, and `node tests/fixtures/backups/make-bad.mjs` regenerates them. T24's TEST-32 can upload them from disk.
  - `checkBackupText(text, sizeBytes, device)` never throws; every problem is a `CheckFailure` for `messageForCheckFailure`. It needs `DeviceIds` (the device's formula and version ids).
  - Versions are identical when they match after leaving out `number` and `originalNumber` (contract comment clarified this wave). Without that, restoring the same file again after a renumbering reported the renumbered version as a conflict.
  - Renumbering cascades: with 1, 2, 3 on the device and a different 3 and 4 in the file, the incoming versions become 4 and 5.
  - A `RestorePlan` can be passed straight to `restoreSummary`. `renumbered`, `versionConflictsKept` and `missingMaterialIds` are extra lines for the preview and result.
  - For T15's "stale" check: everything a plan writes is in `puts` (including device formulas whose `latestVersionNumber` was only raised). The plan does not keep the `DeviceData` it was built from; T15 keeps that snapshot itself or re-plans inside the transaction and compares.
- **Formula editor (T18), for T21, T23, T24:**
  - `@/components/editor` exports `FormulaEditor`: `{ mode: "new"; example?: boolean }` or `{ mode: "revise"; formulaId; fromVersionId: string | null }`. After a save it does `router.replace("/formulas/{id}?saved={n}")`.
  - Drafts: key "new" or the formula id; written 500 ms after a change and only when the fields differ from the starting state; a revise draft is restored only when its `baseVersionId` matches. `/formulas/new?example=1` prepares the example, stores it as the "new" draft and cleans the URL.
  - One Save button in the DOM. Below 1024px it sits in a fixed bar above the phone nav with the summary line; from 1024px it is inline after the notes.
  - On a failed Save attempt the first problem field is focused AND scrolled into view (`focus()` alone does nothing when that field already has focus, which the mousedown guard causes).
  - V-08 and V-09 show under the fragrance field; CALC-13 and CALC-17 in the results panel; V-14 and V-15 in the panel without waiting for a blur.
  - The optional wick and vessel pickers no longer open their quick-add form by themselves when the library has none (`MaterialPicker` with `allowNone`).
- **Saved formulas list (T19):** `@/components/formulas/list` exports `FormulaList`. Archive, unarchive and delete are on the formula page, not in the list. The results region is `aria-live="polite"`; T25 should check it is not noisy while searching.
- **Formula page (T20), for T21:**
  - `@/components/formulas/detail` exports `FormulaDetail({ formulaId, versionId? })`, `MeasuredSection`, `VersionHistory`, `versionHref`, `AUTOSAVE_DELAY_MS`.
  - **T21 adds the Scale button** in the `action` of the `PageHeader` inside `FormulaBody` (`formula-detail.tsx`), between Revise and the more-actions menu, at the comment `T21: the Scale button goes here`. `formula`, `versions` (highest first) and `version` are in scope; call `onChanged()` after saving and navigate with `versionHref`.
  - Planned figures come from the stored `targets` only; `computePlan` is not called on this screen, so it shows no planned oil shares.
  - `?saved=N` shows "Saved as version N" and is then removed from the URL with a search-param-only `router.replace`.
  - Measured weights autosave 600 ms after typing and on blur, one save at a time, never while a field is invalid.
  - `StatusPill` has its own texts; `MESSAGES.formula.pillSaving`, `pillSaved` and `pillError` are unused (T25 wording pass).

- **Restore apply (T15), for T22 and T24:**
  - `@/lib/backup` now provides the whole `BackupModule`: `readDeviceData`, `applyRestore`, and the helper `deviceIdsOf(device)`.
  - The order on the backup page: `readDeviceData(db)` → `checkBackupText(text, file.size, deviceIdsOf(device))` → `planRestore(envelope, device, { mode, policy, fileName })` → for replace, `exportBackup(db)` first and hand that file to the maker → `applyRestore(db, plan, { safetyBackup })`. Read the device again right before planning so the plan's basis is current. Pass the plan back whole; never copy or edit its `puts` or `expectedCounts`.
  - Every outcome is a `RestoreResult`; `applyRestore` does not throw. What T22 shows: `ok` → the summary (`restoreSummary(plan)` plus the renumbering lines); `busy` → a restore is already running; `stale` → the data changed since the preview, nothing was written, check the file again; `storage` → nothing was changed; `mismatch` → the restore committed but the counts differ: a serious warning pointing to the safety backup, never success wording; `no-safety` → a page defect (replace must not be reachable without the safety backup). `detail` is for logs, not for the maker. No wording exists yet for these reasons (see "Messages (T05)").
  - Stale check (contract, settled this wave): `RestorePlan.basis` holds the envelope and a copy of the device data. Merge re-plans inside the transaction and compares; replace compares the device with the safety backup's data.
  - `lastRestoreAt` is always set; the change counter goes up only when the restore wrote or cleared something.
  - A replace leaves drafts as they are, including a draft whose formula no longer exists. The editor already shows "Formula not found" for a revise draft of a missing formula; T25 should check the "new" draft and the list.
  - `tests/unit/backup/apply-harness.ts` builds two-device scenarios for T24.
- **Scale dialog (T21):** `@/components/scale` exports `ScaleDialog` (`open`, `onOpenChange`, `formula`, `source`, `nextNumber`, `onSaved`). The Scale button sits between Revise and the more-actions menu on the formula page and the version view. After a save on the formula page the page shows the new version with the same "Saved as version N" confirmation the editor gives; on an older version's view it navigates to `/formulas/{id}?saved=N`. The preview's "before" figures are the source version's stored targets.
- **Notice layout (fixed this wave):** `Notice` wraps, so on a narrow screen its action moves under the text. Before the fix the "Saved as version N" notice made the formula page 457px wide at 375px. T22 and T23 should still check every notice with an action at 375px.
- **Browser pane while it is hidden:** the in-app browser only advances a page (hydration of streamed parts, live queries) when it draws a frame. A page stuck on "Loading formula…" during an automated check is usually this, not an app bug: take a screenshot to make it draw. Playwright is not affected.

- **Backup page (T22), for T23, T24, T25:**
  - `@/components/backup` exports `BackupView`; `src/app/backup/page.tsx` keys it on `bfcacheId`, so a finished restore or an open confirmation does not come back on a later visit.
  - Downloads go through `downloadText(fileName, text)` in `src/components/backup/download.ts` (a Blob, an object URL and a temporary `<a download>`). Playwright should catch them with `page.waitForEvent("download")`. The restore file input is hidden behind the "Choose backup file" button: use `setInputFiles` on `input[type=file]`.
  - The page opens its own handle on the default database (`src/components/backup/database.ts`, lazy). The data layer keeps another handle on the same IndexedDB database; both see the same data.
  - Replace: the page exports and downloads the backup of current data first, re-plans from a device read taken after that export, then applies. If that first download fails, nothing is replaced.
  - Merge applies exactly the previewed plan. `stale` offers "Check the file again"; after `mismatch` the page re-plans so Restore can be pressed again.
  - All restore failure reasons now have wording in `MESSAGES.backup` (`failBusy`, `failStale`, `failStorage`, `failMismatch`, `failMismatchReplace`, `failNoSafety`) plus `safetyExportFailed`. `detail` goes to `console.error` only. `mismatch`, `busy` and `storage` have no unit tests on the page (they need injected library failures).
  - Counts in the preview and summaries are joined with commas and no "and" ("2 formulas, 3 versions, 7 materials, 1 measurement"), as `joinList` does everywhere.
  - The "Exported …" line shows the export time in the device's time zone ("Nov 14, 14:05"); the file name uses UTC (DATA file-name rule). The last-backup line uses the short relative form ("just now", "3d ago"), as the formulas list does.
  - Known: if the browser refuses a download after `exportBackup` succeeded, meta already counts that export as the last backup.
- **For T25 (found while checking wave 8):** at 375px the phone bottom bar truncates the current item's bold label "Backup and restore" to "Backup and resto…" (`src/components/shell/nav.tsx`, from wave 3).

- **End-to-end tests (T23, T24), for T25 and T26:** `tests/e2e/` now holds 36 tests: `shell.spec.ts` (10), `round-trip.spec.ts` (TEST-27), `phone.spec.ts` (TEST-28), `validation.spec.ts` (TEST-29), `double-save.spec.ts` (TEST-30), `empty-states.spec.ts` (TEST-31), `bad-restore.spec.ts` (TEST-32, one test per bad fixture). Helpers: `helpers-flow.ts` (WE-5 through the editor with quick-add, WE-8 entry, scale, phone layout checks) and `helpers-checks.ts`.
  - Locators use `locator("visible=true")` / `.filter({ visible: true })`: Next keeps the previous route mounted (hidden), so a label can match twice.
  - The picker's quick-add form opens only once the picker has loaded; wait for the select to be enabled first.
  - The round trip restores in a new browser context with empty storage and checks version 1's planned figures, measured weights and actual blend there.
  - Not covered end to end: scaling, export and restore at 375px (the phone test opens and cancels the scale dialog and checks the backup page's layout only); the conflict choice on the backup page.
  - Running the suite: `npm run test:e2e` starts `npm run dev` itself. If a dev server is already on port 3000 it is reused. On Windows, stopping the shell that ran `npm run dev` can leave the `next` node process listening on port 3000; stop that process before a clean run.
- **Measured weights autosave (fixed in wave 9):** the pill now says "Saving…" as soon as a typed value is waiting for its pause, and only "Saved" when nothing is waiting. A waiting value is also saved on `pagehide` (reload or tab close), not only on unmount.

## Log

- **2026-11-15, wave 1.** T01 on Sonnet. `npm ci`, lint, typecheck, test (1 test), build and test:e2e (1 trivial test) all passed. `@types/node` raised to 24 for Vitest 5. `pretypecheck` added. Vitest config is `vitest.config.mts`.
- **2026-11-15, wave 2.** T02 and T02b by the lead orchestrator. Spec pack copied to `docs/specs/`, UX Playbook and Premium Dashboard Design skills to `docs/design/`, reference script extracted to `tests/reference/worked-examples.mjs` and run: every figure matches section 9 of the Calculation Rules. Contracts: `src/lib/types.ts`, `src/lib/gramguard/contract.ts`, `src/lib/db/contract.ts`, `src/lib/backup/contract.ts`. Tokens: `src/app/tokens.css`, mapped in `src/app/globals.css`, with measured AA contrast in `docs/design/blueprint.md`. One spec gap found and resolved (CALC-13 scope).
- **2026-11-15, wave 3.** Run in its own chat. T08 engine core (Sonnet), T03 shadcn and shell (Sonnet), T04 schemas (Haiku), T06 fixtures (Haiku), T05 messages (Haiku, after T08). No escalations: every Haiku output passed review. A usage-limit error stopped T03 and T05 part-way; both were resumed with their work intact. One review fix by the orchestrator: the WE-9d fixture's `input` carried the source amount (333.3 g) instead of the scaled 500.0 g; after the fix all 17 plan and scale fixtures matched `computePlan`. Commands on the final tree: `npm run lint` clean; `npm run typecheck` clean; `npm test` 11 files, 281 tests passed; `npm run build` passed (4 static routes, 3 partial-prerender dynamic routes); `npm run test:e2e` 10 passed (Chromium installed this wave).
- **2026-11-15, wave 4.** Run in its own chat. T07 engine tests (Sonnet), T09 engine validation, measured comparison and scaling (Sonnet), T10 Dexie schema and repositories (Sonnet), all three in parallel. No escalations. Contract change by the orchestrator before the tasks started: the CALC-17 note needs an oil row with a material chosen (comment on `EvaluateFormula` only, no type change). One review fix by the orchestrator: `parseMeasured` accepted three decimals ("1.234"); V-16 allows at most two. Fixed in `measure.ts`; T07's independent tests ("26.155", "1.001") cover it. T07 found no other disagreement between the engine and the spec. Commands on the final tree: `npm run lint` clean; `npm run typecheck` clean; `npm test` 32 files, 750 tests passed; `npm run build` passed (4 static routes plus `/_not-found`, 3 partial-prerender dynamic routes); `npm run test:e2e` 10 passed.
- **2026-11-15, wave 5.** Run in the wave 4 chat at the owner's instruction ("continue wave 5 here"). T11 version save and measurements, T12 backup export, T16 material library and picker, T17 results panel, all on Sonnet in parallel. No escalations. T16 was stopped part-way by a usage-limit error and resumed with its work intact. Two review fixes by the orchestrator, both found in the browser: (1) in the material form, the first click on Save was lost when the blurred field's message moved the button; Save now keeps the field focused on `mousedown`. (2) In the results panel a long unbroken material name pushed the weights out of a 300px column and caused sideways page scroll at 375px; name cells now use `wrap-anywhere`. Browser check by the orchestrator (in-app browser, dark theme, 1024px and 375px): materials empty state, add, validation and focus on the first problem, edit, archive, show archived, card layout and bottom sheet, no sideways scroll, 44px row target, 16px inputs; results panel on a throwaway page (deleted) at 300px and 375px. Not checked: light theme, a screen reader, a real phone. Commands on the final tree: `npm run lint` clean; `npm run typecheck` clean; `npm test` 40 files, 842 tests passed; `npm run build` passed (4 static routes plus `/_not-found`, 3 partial-prerender dynamic routes); `npm run test:e2e` 10 passed.
- **2026-11-15 and 16, wave 6.** Run in the same chat at the owner's instruction ("Wave 6 here"). T13 malformed backup fixtures (Haiku), T14 restore checks and plan, T18 formula editor, T19 saved formulas list, T20 formula page and version view (all Sonnet), in parallel. No escalations: the Haiku output passed review. Prepared by the orchestrator first: `tests/fixtures/backups/good.json`, exported by the app's own `exportBackup` from a seeded database. Review fixes by the orchestrator: (1) restore plan: a version renumbered by an earlier restore was reported as a conflict when the same file was restored again; versions now compare without `number` and `originalNumber` (contract comment, `plan.ts`, two tests). (2) The saved formulas list read `Date.now()` during render, an error under Cache Components; the clock is now read with the data. (3) Editor and formula pages kept their state across navigations (React Activity): a second "New formula" would show the previous formula with Save stuck, and "Saved as version 2" never appeared after a revise; the four pages are keyed on `bfcacheId`. (4) Editor and material form: on a failed Save the first problem field is now scrolled into view. (5) Optional wick and vessel pickers no longer open a quick-add form unasked. Browser walk-through by the orchestrator (in-app browser, dark theme, 1024px and 375px): first-run list, start from the example (WE-5 figures), V-04 on a bad fill weight with one click, draft restored after reload, save, "Saved as version 1", the WE-8 weights (every figure of the WE-8 table, actual blend 8.01% and 7.42%, shares 50.25 / 32.46 / 17.29), measured weights kept after reload, the more-actions menu, revise to version 2 with the V-08 warning and "Saved as version 2", an unscented formula (WE-11), a clean editor on the next "New formula", list cards at 375px, measured-weight cards at 375px, and the editor's fixed bar above the phone nav. Not checked in the browser: the rename, archive and delete dialogs (unit tests only), light theme, a screen reader, a real phone. Commands on the final tree: `npm run lint` clean; `npm run typecheck` clean; `npm test` 45 files, 992 tests passed; `npm run build` passed (4 static routes plus `/_not-found`, 3 partial-prerender dynamic routes); `npm run test:e2e` 10 passed.
- **2026-11-18, wave 7.** Run in the same chat at the owner's instruction ("Wave 7 here"), with the lead chat on Opus 5.5 from this wave. T15 restore apply and T21 scale dialog, both on Sonnet, in parallel. No escalations. Contract change by the orchestrator before the tasks started: `RestorePlan.basis` (what the plan was built from) and the settled stale rule for `applyRestore`; `plan.ts` fills `basis`. Review and browser fixes by the orchestrator: (1) after scaling on the formula page, both "Saved as version 2" and the earlier "Saved as version 1" showed; the confirmation now shows only for the version on screen, and a scale gets the same confirmation (with "Enter measured weights") as an editor save. (2) `Notice` did not wrap its action: the "Saved as version N" notice made the formula page 457px wide at 375px. T15 passed review unchanged. Browser walk-through by the orchestrator (in-app browser, dark theme, 1024px and 375px): example saved, Scale to 10 vessels with the WE-9a preview (1000.0 → 1666.7 g, 40.0 → 66.7, 26.7 → 44.4, 13.3 → 22.2, 1080.0 → 1800.0 g) and version 2 saved, version 2 scaled to 3 vessels (500.0 g wax, 20.0 / 13.3 / 6.7 g) as version 3, scaling from the version-1 view to 12 vessels landing on version 4 with its confirmation, version 1 unchanged at 1080.0 g, the dialog as a bottom sheet at 375px with the V-05 message and focus on the bad field, no sideways scroll. Not checked in the browser: the multiplier and new-amount modes (unit tests only), the restore flow (no page until T22), light theme, a screen reader, a real phone. Commands on the final tree: `npm run lint` clean; `npm run typecheck` clean; `npm test` 48 files, 1033 tests passed; `npm run build` passed (4 static routes plus `/_not-found`, 3 partial-prerender dynamic routes); `npm run test:e2e` 10 passed.
- **2026-11-18, wave 8.** Run in the same chat at the owner's instruction ("Wave 8 here"), lead chat on Opus 5.5. T22 backup and restore page on Sonnet. No escalations. Review fix by the orchestrator: the replace confirmation said twice that a backup downloads first; the second sentence now only asks the maker to keep that file. Browser walk-through by the orchestrator (in-app browser, dark theme, 1024px and 375px), with downloads captured inside the page so no file was saved to disk and the fixtures served from a temporary copy in `public/` (removed): the empty state "No backup yet."; `bad-08-checksum-mismatch.json` refused with "This backup is damaged or was edited." and "Nothing on this device was changed."; `good.json` into an empty device (preview "Will add 2 formulas, 3 versions, 7 materials, 1 measurement", the Data Model summary sentence, "Open saved formulas"); the same file again ("Nothing new to add.", "Already here: …"); Export (a `candlelab-backup-YYYYMMDD-HHmmss.json` with 64-character checksum, "Last backup: just now · 0 changes since", the exported line); Replace everything after adding a material (the dialog names the 8 materials it removes, refuses without REPLACE, downloads the backup of current data with the new material in it first, then leaves exactly the file's 7 materials); a refused file at 375px with no sideways scroll. Not checked in the browser: the conflict choice and renumbering lines (unit tests), the stale and mismatch messages, light theme, a screen reader, a real phone. Commands on the final tree: `npm run lint` clean; `npm run typecheck` clean; `npm test` 49 files, 1063 tests passed; `npm run build` passed (4 static routes plus `/_not-found`, 3 partial-prerender dynamic routes); `npm run test:e2e` 10 passed.
- **2026-11-18, wave 9.** Run in the same chat at the owner's instruction ("Wave 9 here"), lead chat on Opus 5.5. T23 round trip and 375px pass, T24 validation, double save, empty states and bad restore, both on Sonnet in parallel against one dev server the orchestrator started for them. No escalations. Neither agent changed app code; both reported no app defect. Review fix by the orchestrator, from T23's report of a timing workaround: on the formula page the autosave pill could show "Saved" while the last typed weight was still waiting for its pause, and a reload in that moment lost the value. The pill now shows "Saving…" while anything waits, and a waiting value is saved on `pagehide` (two unit tests). Commands on the final tree: `npm run lint` clean; `npm run typecheck` clean; `npm test` 49 files, 1065 tests passed; `npm run build` passed (4 static routes plus `/_not-found`, 3 partial-prerender dynamic routes); `npm run test:e2e` 36 passed with Playwright starting its own server (also 36 of 36 twice on the shared server before that; T24 reported 96 of 96 on a four-times repeat of its files).
- **2026-11-18, wave 10 (T25).** Integration review by the lead orchestrator (Opus 5.5, as the strongest model in use). Results under "T25 integration review" above. Code changes: the reference cross-check test, the shell and pill strings moved into messages, the phone bar's short "Backup" label, the V-04 wording without "0.0". The CALC-13 decision is written back into `docs/specs/2 Calculation Rules.md` (and into the vault spec at T27). T26 (`npm ci`, lint, typecheck, unit, end-to-end, build on the exact commit) and the T27 handoff note are recorded in the vault handoff note `Projects/apps/candle/Sessions/2026-11-18 - v0.1 GramGuard - Development Handoff.md`, so this file does not change after the tested commit.
- **2026-11-21, v0.2 integration QA.** Lead on Opus 5.5, Sonnet subagents for the workflow test, the audit, the shell test fixes and the two screen fixes. No escalations. Two High findings fixed (H-1 burn test dates vs production date, H-2 invisible focus ring); 7 Medium and 12 Low recorded in `docs/v0.2-integration-qa.md`. Results in the vault handoff.
- **2026-11-21, v0.2 integration QA, Medium fixes.** At the owner's request ("Fix Medium findings"), M-1 to M-7 fixed on the same branch: data layer and restore plan by the lead; wording, scan, focus return and the screen side by Sonnet (three agents, no file overlap). Low findings stay recorded.
- **2026-11-29, v0.3 traceability QA.** Lead on Opus 5.5; Sonnet subagents for the record page, report and CSV columns, the L-1 screens, the workflow test, the wording and keyboard audit and the H-1 fix. One Sonnet run stopped on a usage limit and was resumed after it reset; no escalations. No Critical findings; H-1 fixed; Medium and Low recorded in `docs/v0.3-traceability-qa.md`.
