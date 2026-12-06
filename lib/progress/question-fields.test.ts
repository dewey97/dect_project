import { test } from "node:test";
import assert from "node:assert/strict";
import type { Checkpoint } from "@/lib/types";
import {
  buildSubmission,
  getQuestionFields,
  isComplete,
  parseCodes,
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

test("phone lookup sends one input per configured field", () => {
  const q = cp({
    kind: "phone_lookup",
    textMatchConfig: {
      inputs: [
        { id: "p1", label: "SĐT: 0988", placeholder: "" },
        { id: "p2", label: "SĐT: 0912", placeholder: "" },
      ],
    },
  } as Partial<Checkpoint>);
  assert.deepEqual(
    buildSubmission(q, "case_000", { p1: "Vũ", p2: "Hà" }).inputs,
    { p1: "Vũ", p2: "Hà" },
  );
});

test("interrogation becomes evidence-code fields for configured layers only", () => {
  const q = cp({
    kind: "suspect_interrogation",
    pickerConfig: { hasMotive: true, hasContradiction: false },
  } as Partial<Checkpoint>);
  assert.deepEqual(
    getQuestionFields(q).map((f) => f.id),
    ["motiveCodes"],
  );
  const sub = buildSubmission(q, "case_000", { motiveCodes: "b03, a12" });
  assert.deepEqual(sub.motiveCodes, ["B03", "A12"]);
  assert.equal(sub.contradictionCodes, undefined);
});

test("indictment sends suspect, motive and parsed codes", () => {
  const sub = buildSubmission(cp({ kind: "indictment" }), "case_000", {
    suspect: "Trần Thị Hà",
    motive: "Báo thù",
    selectedCodes: "D06 D05",
  });
  assert.equal(sub.suspect, "Trần Thị Hà");
  assert.deepEqual(sub.selectedCodes, ["D06", "D05"]);
});

test("parseCodes and isComplete", () => {
  assert.deepEqual(parseCodes(" d06,,d05;  a1 "), ["D06", "D05", "A1"]);
  const fields = getQuestionFields(cp({ kind: "code" }));
  assert.equal(isComplete(fields, { answer: "  " }), false);
  assert.equal(isComplete(fields, { answer: "x" }), true);
});

test("name_list, ai_text (with optional field) and name_evidence fields & payloads", () => {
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

  const nameEvCp = cp({ kind: "name_evidence" });
  assert.deepEqual(
    getQuestionFields(nameEvCp).map((f) => f.id),
    ["suspect", "selectedCodes"],
  );
  const sub = buildSubmission(nameEvCp, "case_000", {
    suspect: " Trần Thị Hà ",
    selectedCodes: "d04, c02",
  });
  assert.equal(sub.suspect, "Trần Thị Hà");
  assert.deepEqual(sub.selectedCodes, ["D04", "C02"]);
});
