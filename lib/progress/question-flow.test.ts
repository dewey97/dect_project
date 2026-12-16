// Unit test cho flow câu hỏi. Chạy: `pnpm test:unit`.
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  isPhoneLookup,
  getNewlyOpenedCheckpoints,
  getOpenCheckpointIds,
  getQuestionNumbers,
  questionLabel,
  migrateLegacyProgress,
  type FlowCheckpoint,
  chainDependencies,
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

test("legacy progress keeps phone and indictment only", () => {
  assert.deepEqual(
    migrateLegacyProgress(CASE_000, {
      phoneSolved: true,
      investigatedSuspects: ["vu"],
      solvedFollowups: ["vu"],
    }),
    ["cp-000-0"],
  );
});

test("chainDependencies: câu Nhiều ô bật endsCase đứng cuối như Kết luận", () => {
  const changed = chainDependencies(["b", "a", "end"], [
    { id: "a", dependsOn: [] },
    { id: "b", dependsOn: ["a"] },
    { id: "end", kind: "multi", endsCase: true, dependsOn: ["b"] },
    { id: "epi", kind: "epilogue", dependsOn: ["end"] },
  ]);
  assert.deepEqual(changed.get("b"), []);
  assert.deepEqual(changed.get("a"), ["b"]);
  assert.deepEqual(changed.get("end"), ["a"]);
  assert.equal(changed.has("epi"), false);
});

test("getQuestionNumbers: chuỗi thẳng đánh 1, 2, 3; hậu án không có số", () => {
  const n = getQuestionNumbers([
    { id: "a", dependsOn: [] },
    { id: "b", dependsOn: ["a"] },
    { id: "c", dependsOn: ["b"] },
    { id: "end", kind: "epilogue", dependsOn: ["c"] },
  ]);
  assert.deepEqual(Object.fromEntries(n), { a: "1", b: "2", c: "3" });
  assert.equal(questionLabel(n, "b"), "Câu hỏi 2");
  assert.equal(questionLabel(n, "end"), "Câu hỏi");
});

test("getQuestionNumbers: câu song song đánh N.1, N.2; câu gộp lấy bậc lớn nhất", () => {
  const n = getQuestionNumbers([
    { id: "a", dependsOn: [] },
    { id: "b1", dependsOn: ["a"] },
    { id: "b2", dependsOn: ["a"] },
    { id: "c", dependsOn: ["b1", "b2"] },
    { id: "d", dependsOn: ["a", "c"] },
  ]);
  assert.deepEqual(Object.fromEntries(n), {
    a: "1",
    b1: "2.1",
    b2: "2.2",
    c: "3",
    d: "4",
  });
});

test("getQuestionNumbers: nhiều câu mở đầu thành 1.1, 1.2; vòng lặp không có số", () => {
  const n = getQuestionNumbers([
    { id: "x", dependsOn: [] },
    { id: "y", dependsOn: ["missing"] },
    { id: "p", dependsOn: ["q"] },
    { id: "q", dependsOn: ["p"] },
  ]);
  assert.deepEqual(Object.fromEntries(n), { x: "1.1", y: "1.2" });
});

test("chainDependencies: kéo câu 3 lên đầu nối lại thành đường thẳng", () => {
  const current = [
    { id: "a", kind: "text", dependsOn: [] },
    { id: "b", kind: "text", dependsOn: ["a"] },
    { id: "c", kind: "code", dependsOn: ["b"] },
    { id: "end", kind: "indictment", dependsOn: ["c"] },
    { id: "epi", kind: "epilogue", dependsOn: ["end"] },
  ];
  const changed = chainDependencies(["c", "a", "b", "end"], current);
  assert.deepEqual(Object.fromEntries(changed), {
    c: [],
    a: ["c"],
    end: ["b"],
  });
});

test("chainDependencies: gộp nhánh song song thành tuần tự, Hậu án theo Kết luận", () => {
  const current = [
    { id: "a", kind: "text", dependsOn: [] },
    { id: "b", kind: "text", dependsOn: [] },
    { id: "epi", kind: "epilogue", dependsOn: [] },
  ];
  const changed = chainDependencies(["a", "b"], current);
  assert.deepEqual(Object.fromEntries(changed), { b: ["a"], epi: ["b"] });
});

test("isPhoneLookup: kind phone_lookup cũ hoặc câu Nhiều ô bật unlocksPhone", () => {
  assert.equal(isPhoneLookup({ id: "a", kind: "phone_lookup" }), true);
  assert.equal(isPhoneLookup({ id: "b", kind: "multi", unlocksPhone: true }), true);
  assert.equal(isPhoneLookup({ id: "c", kind: "multi" }), false);
});

test("migrateLegacyProgress: phoneSolved đánh dấu câu Nhiều ô mở khóa điện thoại", () => {
  const ids = migrateLegacyProgress(
    [
      { id: "q1", kind: "text" },
      { id: "q0", kind: "multi", unlocksPhone: true },
    ],
    { phoneSolved: true },
  );
  assert.deepEqual(ids, ["q0"]);
});
