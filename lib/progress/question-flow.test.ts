// Unit test cho flow câu hỏi. Chạy: `pnpm test:unit`.
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  getNewlyOpenedCheckpoints,
  getOpenCheckpointIds,
  migrateLegacyProgress,
  solvedSubjectKeys,
  isAnswerFlowKind,
  type FlowCheckpoint,
} from "./question-flow.ts";

// Đồ thị case_000 sau migration 54.
const CASE_000: FlowCheckpoint[] = [
  { id: "cp-000-0", kind: "phone_lookup", dependsOn: [] },
  {
    id: "cp-000-1a",
    kind: "suspect_interrogation",
    subjectKey: "vu",
    dependsOn: ["cp-000-0"],
  },
  {
    id: "cp-000-1a-followup",
    kind: "code",
    subjectKey: "vu",
    followupOf: "cp-000-1a",
    dependsOn: ["cp-000-1a"],
  },
  {
    id: "cp-000-1b",
    kind: "suspect_interrogation",
    subjectKey: "tung",
    dependsOn: ["cp-000-0"],
  },
  {
    id: "cp-000-1b-followup",
    kind: "followup",
    subjectKey: "tung",
    dependsOn: ["cp-000-1b"],
  },
  {
    id: "cp-000-1c",
    kind: "suspect_interrogation",
    subjectKey: "ha",
    dependsOn: ["cp-000-1a-followup", "cp-000-1b-followup"],
  },
  {
    id: "cp-000-1c-followup",
    kind: "followup",
    subjectKey: "ha",
    followupOf: "ha",
    dependsOn: ["cp-000-1c"],
  },
  { id: "cp-000-2b", kind: "indictment", dependsOn: ["cp-000-1c-followup"] },
  { id: "cp-000-epilogue", kind: "epilogue", dependsOn: ["cp-000-2b"] },
];

test("only roots are open at start", () => {
  assert.deepEqual([...getOpenCheckpointIds(CASE_000, [])], ["cp-000-0"]);
});

test("one answer opens many questions", () => {
  const opened = getNewlyOpenedCheckpoints(CASE_000, [], ["cp-000-0"]).map(
    (cp) => cp.id,
  );
  assert.deepEqual(opened, ["cp-000-1a", "cp-000-1b"]);
});

test("AND gate: convergence opens only after every prerequisite", () => {
  const partial = ["cp-000-0", "cp-000-1a", "cp-000-1a-followup", "cp-000-1b"];
  assert.equal(getOpenCheckpointIds(CASE_000, partial).has("cp-000-1c"), false);
  const opened = getNewlyOpenedCheckpoints(CASE_000, partial, [
    ...partial,
    "cp-000-1b-followup",
  ]);
  assert.deepEqual(
    opened.map((cp) => cp.id),
    ["cp-000-1c"],
  );
});

test("epilogue is never reported as a newly opened question", () => {
  const before = CASE_000.slice(0, 7).map((cp) => cp.id);
  const opened = getNewlyOpenedCheckpoints(CASE_000, before, [
    ...before,
    "cp-000-2b",
  ]);
  assert.deepEqual(opened, []);
});

test("unknown prerequisite does not block forever", () => {
  const cps: FlowCheckpoint[] = [{ id: "a", dependsOn: ["deleted"] }];
  assert.equal(getOpenCheckpointIds(cps, []).has("a"), true);
});

test("legacy per-suspect progress maps to checkpoint ids", () => {
  const ids = migrateLegacyProgress(CASE_000, {
    phoneSolved: true,
    investigatedSuspects: ["vu", "TUNG"],
    solvedFollowups: ["vu", "ha"],
    indictmentSolved: false,
  });
  assert.deepEqual(ids.sort(), [
    "cp-000-0",
    "cp-000-1a",
    "cp-000-1a-followup",
    "cp-000-1b",
    "cp-000-1c-followup",
  ]);
});

test("legacy migration ignores unknown suspects", () => {
  assert.deepEqual(
    migrateLegacyProgress(CASE_000, { investigatedSuspects: ["dat"] }),
    [],
  );
});

test("solvedSubjectKeys derives legacy lists from solved ids", () => {
  const solved = ["cp-000-1a", "cp-000-1b-followup"];
  assert.deepEqual(
    solvedSubjectKeys(CASE_000, solved, (k) => k === "suspect_interrogation"),
    ["vu"],
  );
  assert.deepEqual(solvedSubjectKeys(CASE_000, solved, isAnswerFlowKind), [
    "tung",
  ]);
});
