# Plan: Question-driven game flow (replace per-suspect interrogation flow)

> Status: IMPLEMENTED in code 2026-11-27. Remaining: apply `db/schema/55_case_000_question_flow.sql` after deploy, then run `e2e/case-000.spec.ts`. Final decisions in section 7.
> Scope: runtime gameplay for every case, including migrating case_000.

## 1. Goal

The player no longer opens suspects one by one. The board shows **questions**. Solving a question:

- opens its child questions (one or many),
- can unlock a dossier (`unlocksDossier`),
- shows its narrative.

Pattern used by physical mystery boxes (one objective solved opens the next envelope) and escape-room puzzle DAGs. Data model is a DAG already stored in `case_checkpoints.depends_on`.

## 2. Current state (2026-11-27)

| Layer            | State                                                                                                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| DB `depends_on`  | Exists, edited in Studio Flow view, cycle-checked (`lib/checkpoints/graph.ts`).                                                                                                                                    |
| Generic progress | `checkpoints-context.tsx` keeps `completedCheckpointIds`; room state already has `completedCheckpoints` with merge + tests (`lib/rooms/merge.ts`). Storage key `completed_checkpoints` is **not case-scoped**.     |
| Runtime unlock   | Hard-coded per kind: `phone_solved`, `investigated_suspects[culprit]`, `solved_followups[culprit]`, `indictment_solved` (`use-investigation-state.ts`). `depends_on` read only for indictment and phone narrative. |
| Board pins       | `pin-builder.ts` builds suspect pins from suspects the player typed in, followup pins matched by suspect key/name strings.                                                                                         |
| Click dispatch   | `main-investigation-canvas.tsx` switch on `nodeKind` (`suspect`, `followup`, `phone_lookup`, `indictment`).                                                                                                        |

### case_000 live data (read 2026-11-27)

| checkpoint_id      | kind                         | depends_on    | unlocks |
| ------------------ | ---------------------------- | ------------- | ------- |
| cp-000-0           | phone_lookup                 | []            | Bộ A    |
| cp-000-1a          | suspect_interrogation (vu)   | []            |         |
| cp-000-1a-followup | code                         | [1a]          | Bộ B    |
| cp-000-1b          | suspect_interrogation (tung) | [cp-000-0]    |         |
| cp-000-1b-followup | followup                     | [1b]          |         |
| cp-000-1c          | suspect_interrogation (ha)   | []            |         |
| cp-000-1c-followup | followup                     | [1c]          | Bộ C    |
| cp-000-2b          | indictment (hidden)          | [1c-followup] |         |
| cp-000-epilogue    | epilogue                     | [2b]          |         |

## 3. Design

### 3.1 Progress model (single source of truth)

- `solvedCheckpoints: string[]` per case, storage key `caseStorageKey(caseId, "solved_checkpoints")`.
- Room: reuse existing `RoomInvestigationState.completedCheckpoints` (merge logic and tests already exist).
- Derived flags only: `phoneSolved = solved has phone_lookup cp`, `indictmentSolved = solved has indictment cp`. Old fields stay read-only for one release for back-compat.
- **Legacy progress migration** (pure function, unit-tested), runs once on load:
  - `phone_solved` -> phone_lookup checkpoint id
  - `investigated_suspects[k]` -> suspect_interrogation cp with `subject_key = k`
  - `solved_followups[k]` -> answer-kind cp with `subject_key = k` or `followup_of` match
  - `indictment_solved` -> indictment cp
  - Same mapping for room state fields `investigatedSuspects`, `solvedFollowups`, `phoneSolved`, `indictmentSolved`.

### 3.2 Unlock rule

```ts
isCheckpointOpen(cp, solved) = cp.dependsOn.every((id) => solved.has(id));
```

- AND-gate only. A question with many children opens all of them.
- Roots (`depends_on = []`) are open at start.
- Out of scope (YAGNI): OR-gate, branching by answer value, `unlocksDossier` array.

### 3.3 Board

- New pin builder branch: one pin per **open** checkpoint (except `epilogue`), `nodeKind: "question"`, label = `board_config.pin_title || title`, solved state stamp.
- Remove suspect-by-name pins and string matching (`-vu`, `followup-`, title word match) from `pin-builder.ts`.
- System nodes (victim, victim_phone, reinvestigate, evidence) unchanged. Reinvestigation stays open from start (USP).
- `board_config.hidden` keeps working.

### 3.4 Click dispatch: one entry by checkpoint id

All question kinds stay: the author picks the answer method per question in Studio. Interrogation (name the person + motive/contradiction evidence) is one question kind among others, no longer a separate suspects hub flow.

`openCheckpoint(cpId)` picks the modal by `kind`; every modal takes `checkpointId` instead of a culprit key:

| kind                                   | Modal (reused)                                                                               |
| -------------------------------------- | -------------------------------------------------------------------------------------------- |
| phone_lookup                           | `PhoneLookupModal`                                                                           |
| suspect_interrogation                  | `AddSuspectModal` body (motive + contradiction tiles, `validateEvidenceSelection` unchanged) |
| followup / choice / code / time / text | `FollowupQuestionModal`                                                                      |
| indictment                             | `IndictmentModal`                                                                            |

On success: `markSolved(cpId)` -> narrative -> `unlockDossiers(cp.unlocksDossier)` -> toast "New questions opened: N".

Server grading (`/api/checkpoints/verify`) is already keyed by checkpoint id: no change expected.

### 3.5 Studio

- Linter: warn on unreachable checkpoint (dependency missing or cycle), more than one root without intent, indictment not reachable.
- No DB migration. `depends_on` is already the schema.

## 4. case_000 data migration (needs owner decision)

Proposed graph (follows `gameplay_design.md` section I):

```
cp-000-0 ──► cp-000-1a ──► cp-000-1a-followup ──┐
         └─► cp-000-1b ──► cp-000-1b-followup ──┴─► cp-000-1c ──► cp-000-1c-followup ──► cp-000-2b ──► epilogue
```

Changes vs live data:

1. `cp-000-1a.depends_on`: [] -> [cp-000-0]
2. `cp-000-1c.depends_on`: [] -> [cp-000-1a-followup, cp-000-1b-followup] (convergence node)
3. `cp-000-2b.board_config.hidden`: true -> false
4. Titles that leak the answer ("Thẩm Tra: Lê Quang Vũ") -> neutral question titles, for example "Ai là con nợ 300 triệu?"

Inconsistencies found, need owner decision:

- `cp-000-1b` (Tùng) is in Bộ B but opens after cp-000-0; Bộ B unlocks only after `cp-000-1a-followup`. Tùng questions may open before their documents.
- `cp-000-1c-followup` unlocks Bộ C, but `cp-000-1c` (Hà) needs Bộ C documents to be answered.
- TECHDEBT #20: `cp-000-0` and `cp-000-2b` already differ from the script.

Apply method: edit in Studio (preferred), or one migration with backup of the 9 rows. No manual SQL without approval (AGENTS.md section 2).

## 5. Work steps (TDD)

1. `lib/progress/question-flow.ts`: `isCheckpointOpen`, `getOpenCheckpoints`, `migrateLegacyProgress` + unit tests.
2. Case-scoped `solved_checkpoints` in `checkpoints-context.tsx`; room uses `completedCheckpoints`.
3. `use-investigation-state.ts`: drop per-suspect state, derive flags, run legacy migration.
4. `pin-builder.ts`: question pins, remove suspect/followup matching.
5. `main-investigation-canvas.tsx` + `canvas-modals.tsx`: `openCheckpoint(cpId)`; modals take `checkpointId`.
6. Studio linter rules.
7. case_000 data update (after decision in section 4).
8. Rewrite `e2e/case-000.spec.ts` for the question flow; keep `case-v2-from-studio.spec.ts` green.
9. Docs: `gameplay_design.md` (runtime section), `checkpoint_studio.md`, `group_play_realtime.md`, AGENTS.md section 13 wording, CHANGELOG.

## 6. Risks

- `pin-builder.ts` (1095 lines) and `main-investigation-canvas.tsx` (984 lines) carry many legacy aliases; removal can break Studio board preview. Studio Board tab must be checked by hand.
- Players mid-game on case_000: covered by legacy migration; untested old storage shapes may still lose progress.
- Group rooms with mixed client versions during deploy: old clients write `solvedFollowups`, new clients read `completedCheckpoints`. Migration on read covers it for one release.
- Estimate: 2 to 3 days including E2E and data.

## 7. Final decisions (2026-11-27)

- One engine only. Per-suspect interrogation is a data pattern (`suspect_interrogation` question with `subject_key`, photo pin). Old code kept under git tag `legacy-suspect-flow`.
- Name typing was already removed from the UI; no change needed there.
- `unlocksDossier` stays a single value. case_000 needed no array: Bộ B moves to `cp-000-1a`, Bộ C moves to `cp-000-1c` (evidence codes checked: Quán Bia 88 ledger B03 is needed by `cp-000-1a-followup`; D04-D06 by `cp-000-1c-followup`; `cp-000-1c` uses C01/A23 from scene/Bộ A).
- Titles unchanged: interrogation pins show the suspect photo, so the name is visible anyway.
- Legacy storage keys are not deleted: phone lookup modal, indictment modal, Photos app and Studio playtest still read or write them. Migration is a one-way merge into `solved_checkpoints`.
- Out of scope, noted: phone app lock by `unlock_checkpoint_id` is not wired to any progress source (`home-screen.tsx` never receives `completedCheckpoints`); `CheckpointsContext` keeps its own unscoped `completed_checkpoints` key and is unused by the board.
