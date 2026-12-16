import { test } from "node:test";
import assert from "node:assert/strict";
import type { Checkpoint } from "@/lib/types";
import {
  buildSubmission,
  getQuestionFields,
  isComplete,
} from "./question-fields.ts";

const cp = (over: Partial<Checkpoint>): Checkpoint =>
  ({
    id: "cp-x",
    caseId: "case_000",
    title: "",
    question: "",
    hint: "",
    status: "locked",
    ...over,
  }) as Checkpoint;

test("text question has one answer field and sends answer", () => {
  const q = cp({ kind: "text" });
  assert.deepEqual(
    getQuestionFields(q).map((f) => f.id),
    ["answer"],
  );
  assert.deepEqual(buildSubmission(q, "case_000", { answer: " Mai " }), {
    caseId: "case_000",
    checkpointId: "cp-x",
    answer: "Mai",
  });
});

test("multi question shows one field per configured field and sends inputs", () => {
  const q = cp({
    kind: "multi",
    multiFields: [
      { id: "p1", label: "SĐT: 0988", type: "name" },
      { id: "motive", label: "Động cơ", type: "text", options: ["Báo thù", "Tự vệ"] },
      { id: "codes", label: "Mã", type: "evidence" },
    ],
  });
  const fields = getQuestionFields(q);
  assert.deepEqual(fields.map((f) => f.id), ["p1", "motive", "codes"]);
  assert.deepEqual(fields[1].options, ["Báo thù", "Tự vệ"]);
  assert.deepEqual(
    buildSubmission(q, "case_000", { p1: " Vũ ", motive: "Tự vệ", codes: "d04, c02" }).inputs,
    { p1: "Vũ", motive: "Tự vệ", codes: "d04, c02" },
  );
});

test("isComplete", () => {
  const fields = getQuestionFields(cp({ kind: "code" }));
  assert.equal(isComplete(fields, { answer: "  " }), false);
  assert.equal(isComplete(fields, { answer: "x" }), true);
});

test("name_list and ai_text (with optional field) fields & payloads", () => {
  const listCp = cp({ kind: "name_list" });
  assert.deepEqual(
    getQuestionFields(listCp).map((f) => f.id),
    ["answer"],
  );
  assert.deepEqual(
    buildSubmission(listCp, "case_000", { answer: " Tùng, Huy, Khang " }),
    { caseId: "case_000", checkpointId: "cp-x", answer: "Tùng, Huy, Khang" },
  );

  const aiCp = cp({
    kind: "ai_text",
    aiInputsConfig: {
      inputs: [
        { id: "tung", label: "Tùng", placeholder: "", required: true },
        { id: "mai", label: "Mai", placeholder: "", required: false },
      ],
    },
  });
  const aiFields = getQuestionFields(aiCp);
  assert.equal(aiFields.length, 2);
  assert.equal(aiFields[0].multiline, true);
  assert.equal(isComplete(aiFields, { tung: "" }), false);
  assert.equal(isComplete(aiFields, { tung: "Có mâu thuẫn" }), true);
  assert.deepEqual(
    buildSubmission(aiCp, "case_000", { tung: " Cãi nhau ", mai: "" }).inputs,
    { tung: "Cãi nhau", mai: "" },
  );

});
