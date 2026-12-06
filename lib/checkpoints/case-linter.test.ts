// Unit test linter Checkpoint Studio. Chạy: `pnpm test:unit`.
import { test } from "node:test";
import assert from "node:assert/strict";

import type { DbCaseCheckpoint } from "../types/database";
import { lintCase } from "./case-linter.ts";

const cp = (
  checkpoint_id: string,
  kind: string,
  answer_config: Record<string, unknown>,
): DbCaseCheckpoint =>
  ({
    checkpoint_id,
    kind,
    type: kind,
    depends_on: [],
    answer_config,
  }) as unknown as DbCaseCheckpoint;

const errorsOf = (checkpoints: DbCaseCheckpoint[], codes: string[] = []) =>
  lintCase({ checkpoints, availableEvidenceCodes: codes }).issues.filter(
    (issue) => issue.level === "error",
  );

test("kết luận chưa có hung thủ hoặc vật chứng bắt buộc là lỗi chặn xuất bản", () => {
  const errors = errorsOf([cp("cp-end", "indictment", {})]);
  assert.equal(errors.length, 2);
});

test("ô tra cứu không có đáp án là lỗi", () => {
  const errors = errorsOf([
    cp("cp-phone", "phone_lookup", {
      textMatchInputs: [
        { id: "p1", label: "0988", validAnswers: ["Lê Quang Vũ"] },
        { id: "p2", label: "0912", validAnswers: ["  "] },
      ],
    }),
  ]);
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /0912/);
});

test("kết luận không có tiền đề bị cảnh báo mở từ đầu game", () => {
  const result = lintCase({ checkpoints: [cp("cp-end", "indictment", {})] });
  const early = result.issues.filter((i) => i.rule === "opens_at_start");
  assert.equal(early.length, 1);
  assert.equal(early[0].level, "warning");
});

test("mã vật chứng tùy chọn không tồn tại bị cảnh báo", () => {
  const result = lintCase({
    checkpoints: [
      cp("cp-end", "indictment", {
        validSuspects: ["Hà"],
        requiredEvidenceIds: ["D04"],
        optionalEvidenceIds: ["Z99"],
      }),
    ],
    availableEvidenceCodes: ["D04"],
  });
  assert.equal(result.errorCount, 0);
  const unknown = result.issues.filter(
    (i) => i.rule === "unknown_evidence_code",
  );
  assert.equal(unknown.length, 1);
  assert.equal(unknown[0].level, "warning");
  assert.match(unknown[0].message, /Z99/);
});

test("name_list, ai_text và name_evidence thiếu cấu hình bị báo lỗi", () => {
  const nameListErr = errorsOf([cp("cp-nl", "name_list", {})]);
  assert.equal(nameListErr.length, 1);

  const aiEmptyErr = errorsOf([cp("cp-ai", "ai_text", {})]);
  assert.equal(aiEmptyErr.length, 1);

  const aiNoKeyPointsErr = errorsOf([
    cp("cp-ai2", "ai_text", {
      aiInputs: [{ id: "tung", label: "Tùng", keyPoints: [] }],
    }),
  ]);
  assert.equal(aiNoKeyPointsErr.length, 1);
  assert.match(aiNoKeyPointsErr[0].message, /Tùng/);

  const nameEvErr = errorsOf([cp("cp-ne", "name_evidence", {})]);
  assert.equal(nameEvErr.length, 2);

  const codeCheck = lintCase({
    checkpoints: [
      cp("cp-ne-ok", "name_evidence", {
        validNames: ["Hà"],
        requiredEvidenceIds: ["D04"],
        optionalEvidenceIds: ["X99"],
      }),
    ],
    availableEvidenceCodes: ["D04"],
  });
  assert.equal(codeCheck.errorCount, 0);
  assert.equal(
    codeCheck.issues.filter((i) => i.rule === "unknown_evidence_code").length,
    1,
  );
});

test("nhiều câu hiển thị mở cùng lúc từ đầu game bị cảnh báo multiple_starts", () => {
  const res = lintCase({
    checkpoints: [
      cp("cp-1", "text", { correctAnswer: "A" }),
      cp("cp-2", "text", { correctAnswer: "B" }),
      cp("cp-3", "text", { correctAnswer: "C" }),
    ],
  });
  const multi = res.issues.filter((i) => i.rule === "multiple_starts");
  assert.equal(multi.length, 2);
  assert.equal(multi[0].level, "warning");
});
