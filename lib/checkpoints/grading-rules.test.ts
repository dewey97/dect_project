// Unit test chấm điểm cho name_list & name_evidence. Chạy: `pnpm test:unit`.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  gradeMulti,
  gradeNameEvidence,
  gradeNameList,
  matchChoice,
  parseNameListAnswer,
} from "./grading-rules.ts";

const exactCodeMatch = (sel: string, targets: string[]) =>
  targets.some(
    (t) =>
      sel.trim().toUpperCase().replace(/[^A-Z0-9]/g, "") ===
      t.trim().toUpperCase().replace(/[^A-Z0-9]/g, ""),
  );

test("parseNameListAnswer tách dấu phẩy, chấm phẩy, xuống dòng và từ nối", () => {
  assert.deepEqual(
    parseNameListAnswer("Tùng, Huy và Khang"),
    ["Tùng", "Huy", "Khang"],
  );
  assert.deepEqual(
    parseNameListAnswer("Lê Thanh Tùng; Trần Gia Huy\nHoàng Khang"),
    ["Lê Thanh Tùng", "Trần Gia Huy", "Hoàng Khang"],
  );
  // Không tách nhầm chữ "Văn" chứa "va"
  assert.deepEqual(parseNameListAnswer("Nguyễn Văn An, Huy"), [
    "Nguyễn Văn An",
    "Huy",
  ]);
});

test("name_list: đủ bắt buộc, thêm tùy chọn vẫn đúng, ngoài danh sách là sai", () => {
  const cfg = {
    requiredNames: ["Lê Thanh Tùng", "Trần Gia Huy", "Hoàng Khang"],
    optionalNames: ["Nguyễn Ngọc Mai|Cô Mai"],
  };

  assert.equal(gradeNameList("Tùng, Huy, Khang", cfg).correct, true);
  assert.equal(
    gradeNameList("le thanh tung, gia huy và khang, co mai", cfg).correct,
    true,
  );
  assert.equal(gradeNameList("Khang, Tùng, Huy, Mai", cfg).correct, true);

  // Thiếu một người bắt buộc
  assert.equal(gradeNameList("Tùng, Huy", cfg).correct, false);
  // Có người ngoài danh sách
  assert.equal(gradeNameList("Tùng, Huy, Khang, Hà", cfg).correct, false);
  // Không cấu hình đáp án -> chặn
  assert.equal(
    gradeNameList("Tùng", { requiredNames: [], optionalNames: [] }).correct,
    false,
  );
});

test("name_evidence: đúng tên + đủ mã (kèm mã bổ trợ) thì đạt, sai tên hoặc dư mã lạ thì trượt", () => {
  const base = {
    validNames: ["Trần Thị Hà", "Hà", "ha"],
    requiredEvidenceIds: ["D04", "C02"],
    optionalEvidenceIds: ["D01"],
  };

  assert.equal(
    gradeNameEvidence(
      { ...base, name: "Trần Thị Hà", selectedCodes: ["d04", "C-02"] },
      exactCodeMatch,
    ).correct,
    true,
  );
  assert.equal(
    gradeNameEvidence(
      { ...base, name: "ha", selectedCodes: ["D04", "C02", "D01"] },
      exactCodeMatch,
    ).correct,
    true,
  );

  // Sai tên
  assert.equal(
    gradeNameEvidence(
      { ...base, name: "Lê Quang Vũ", selectedCodes: ["D04", "C02"] },
      exactCodeMatch,
    ).correct,
    false,
  );
  // Thiếu mã bắt buộc
  assert.equal(
    gradeNameEvidence(
      { ...base, name: "Hà", selectedCodes: ["D04"] },
      exactCodeMatch,
    ).correct,
    false,
  );
  // Dư mã ngoài danh sách
  assert.equal(
    gradeNameEvidence(
      { ...base, name: "Hà", selectedCodes: ["D04", "C02", "Z99"] },
      exactCodeMatch,
    ).correct,
    false,
  );
  // Chưa cấu hình -> chặn
  assert.equal(
    gradeNameEvidence(
      {
        validNames: [],
        requiredEvidenceIds: ["D04"],
        name: "Hà",
        selectedCodes: ["D04"],
      },
      exactCodeMatch,
    ).correct,
    false,
  );
});

test("matchChoice: một đáp án đúng, chấp nhận chỉ số và không phân biệt dấu", () => {
  const options = ["Tùng", "Huy", "Khang"];
  assert.equal(matchChoice(["Huy"], ["Huy"], options), true);
  assert.equal(matchChoice(["1"], ["Huy"], options), true);
  assert.equal(matchChoice(["tung"], ["Tùng"], options), true);
  assert.equal(matchChoice(["Khang"], ["Huy"], options), false);
});

test("matchChoice: chưa có đáp án thì không cho qua", () => {
  assert.equal(matchChoice(["Huy"], [], ["Huy", "Khang"]), false);
  assert.equal(matchChoice(["Huy"], ["  "], ["Huy", "Khang"]), false);
});

test("matchChoice: nhiều đáp án đúng phải chọn đủ và không thừa", () => {
  const options = ["Tùng", "Huy", "Khang", "Mai"];
  const correct = ["Tùng", "Khang"];
  assert.equal(matchChoice(["Khang", "Tùng"], correct, options), true);
  assert.equal(matchChoice(["Tùng"], correct, options), false);
  assert.equal(matchChoice(["Tùng", "Khang", "Mai"], correct, options), false);
  assert.equal(matchChoice([], correct, options), false);
});

const MULTI_FIELDS = [
  { id: "suspect", label: "Bị can", type: "name" as const, answers: ["Lê Thanh Tùng|Tùng"], isCulprit: true },
  { id: "motive", label: "Động cơ", type: "text" as const, answers: ["tài chính"], matchMode: "contains" as const },
  { id: "selectedCodes", label: "Mã", type: "evidence" as const, answers: ["D06"], optional: ["D05"] },
];

test("multi: mọi ô đúng thì đúng, trả hung thủ từ ô isCulprit", () => {
  const r = gradeMulti(
    MULTI_FIELDS,
    { suspect: "tung", motive: "Mâu thuẫn tài chính (lợi ích)", selectedCodes: "d06, D05" },
    exactCodeMatch,
  );
  assert.equal(r.correct, true);
  assert.equal(r.culprit, "Lê Thanh Tùng|Tùng");
  assert.deepEqual(r.wrongFieldIds, []);
});

test("multi: báo đúng ô sai; mã thừa là sai", () => {
  const r = gradeMulti(
    MULTI_FIELDS,
    { suspect: "Huy", motive: "tài chính", selectedCodes: "D06 A01" },
    exactCodeMatch,
  );
  assert.equal(r.correct, false);
  assert.deepEqual(r.wrongFieldIds, ["suspect", "selectedCodes"]);
});

test("multi: ô chưa có đáp án hoặc không có ô nào thì chặn (fail-closed)", () => {
  assert.equal(gradeMulti([], {}, exactCodeMatch).correct, false);
  assert.equal(
    gradeMulti([{ id: "a", label: "A", type: "text", answers: [] }], { a: "x" }, exactCodeMatch).correct,
    false,
  );
});

test("multi: names, choice nhiều đáp án và text so khớp nguyên câu", () => {
  const fields = [
    { id: "who", label: "Ai", type: "names" as const, answers: ["Tùng", "Huy"], optional: ["Mai"] },
    { id: "pick", label: "Chọn", type: "choice" as const, answers: ["A", "C"], options: ["A", "B", "C"] },
    { id: "code", label: "Mã", type: "text" as const, answers: ["1234|một hai ba bốn"] },
  ];
  assert.equal(
    gradeMulti(fields, { who: "Huy, Tùng, Mai", pick: "C\nA", code: "1234" }, exactCodeMatch).correct,
    true,
  );
  assert.equal(
    gradeMulti(fields, { who: "Huy", pick: "A", code: "12345" }, exactCodeMatch).wrongFieldIds.length,
    3,
  );
});
