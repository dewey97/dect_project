/**
 * Question-driven game flow.
 *
 * Tiến trình vụ án là một DAG checkpoint (`case_checkpoints.depends_on`).
 * Một câu hỏi mở khi MỌI tiền đề đã giải (cổng AND). Câu không có tiền đề
 * mở ngay từ đầu. Giải một câu có thể mở nhiều câu con cùng lúc.
 *
 * Module thuần (không React, không storage) để test bằng `pnpm test:unit`.
 */

export interface FlowCheckpoint {
  id: string;
  kind?: string | null;
  dependsOn?: string[] | null;
  subjectKey?: string | null;
  followupOf?: string | null;
}

/** Kind câu hỏi một đáp án (đồng bộ với `ANSWER_KINDS` trong lib/checkpoints/kinds.ts). */
const ANSWER_KINDS = new Set([
  "followup",
  "choice",
  "code",
  "time",
  "text",
  "name_list",
  "ai_text",
  "name_evidence",
]);

/** Kind không hiển thị thành câu hỏi trên bảng. */
const NON_QUESTION_KINDS = new Set(["epilogue"]);

function norm(value?: string | null): string {
  return (value || "").trim().toLowerCase();
}

/**
 * Câu hỏi đã mở chưa. Tiền đề trỏ tới checkpoint không tồn tại được bỏ qua
 * (Studio linter cảnh báo) để người chơi không bị kẹt vĩnh viễn.
 */
export function isCheckpointOpen(
  checkpoint: FlowCheckpoint,
  solved: ReadonlySet<string>,
  knownIds: ReadonlySet<string>,
): boolean {
  return (checkpoint.dependsOn || []).every(
    (dep) => !knownIds.has(dep) || solved.has(dep),
  );
}

/** Tập id câu hỏi đang mở (gồm cả câu đã giải). */
export function getOpenCheckpointIds(
  checkpoints: FlowCheckpoint[],
  solvedIds: Iterable<string>,
): Set<string> {
  const solved = new Set(solvedIds);
  const known = new Set(checkpoints.map((cp) => cp.id));
  return new Set(
    checkpoints
      .filter((cp) => isCheckpointOpen(cp, solved, known))
      .map((cp) => cp.id),
  );
}

/**
 * Câu hỏi vừa mở thêm khi tập đã giải đổi từ `before` sang `after`.
 * Bỏ qua câu đã giải và kind không phải câu hỏi (hậu án).
 */
export function getNewlyOpenedCheckpoints(
  checkpoints: FlowCheckpoint[],
  before: Iterable<string>,
  after: Iterable<string>,
): FlowCheckpoint[] {
  const solvedAfter = new Set(after);
  const openBefore = getOpenCheckpointIds(checkpoints, before);
  const openAfter = getOpenCheckpointIds(checkpoints, solvedAfter);
  return checkpoints.filter(
    (cp) =>
      openAfter.has(cp.id) &&
      !openBefore.has(cp.id) &&
      !solvedAfter.has(cp.id) &&
      !NON_QUESTION_KINDS.has(norm(cp.kind)),
  );
}

export function findCheckpointByKind(
  checkpoints: FlowCheckpoint[],
  kind: string,
): FlowCheckpoint | undefined {
  return checkpoints.find((cp) => norm(cp.kind) === kind);
}

/** Checkpoint thẩm tra của một đối tượng (`subject_key`). */
export function findInterrogationCheckpoint(
  checkpoints: FlowCheckpoint[],
  subjectKey: string,
): FlowCheckpoint | undefined {
  const key = norm(subjectKey);
  if (!key) return undefined;
  return checkpoints.find(
    (cp) =>
      norm(cp.kind) === "suspect_interrogation" && norm(cp.subjectKey) === key,
  );
}

/** Câu hỏi một đáp án gắn với một đối tượng (`subject_key` hoặc `followup_of`). */
export function findAnswerCheckpoint(
  checkpoints: FlowCheckpoint[],
  subjectKey: string,
): FlowCheckpoint | undefined {
  const key = norm(subjectKey);
  if (!key) return undefined;
  return checkpoints.find(
    (cp) =>
      ANSWER_KINDS.has(norm(cp.kind)) &&
      (norm(cp.subjectKey) === key || norm(cp.followupOf) === key),
  );
}

/** Tiến độ lưu theo kiểu cũ (trước flow câu hỏi, 2026-11-27). */
export interface LegacyProgress {
  phoneSolved?: boolean;
  investigatedSuspects?: string[];
  solvedFollowups?: string[];
  indictmentSolved?: boolean;
}

/** Đổi tiến độ kiểu cũ (theo nghi phạm) sang danh sách checkpoint đã giải. */
export function migrateLegacyProgress(
  checkpoints: FlowCheckpoint[],
  legacy: LegacyProgress,
): string[] {
  const ids = new Set<string>();
  const add = (cp?: FlowCheckpoint) => {
    if (cp) ids.add(cp.id);
  };

  if (legacy.phoneSolved)
    add(findCheckpointByKind(checkpoints, "phone_lookup"));
  for (const key of legacy.investigatedSuspects || []) {
    add(findInterrogationCheckpoint(checkpoints, key));
  }
  for (const key of legacy.solvedFollowups || []) {
    add(findAnswerCheckpoint(checkpoints, key));
  }
  if (legacy.indictmentSolved)
    add(findCheckpointByKind(checkpoints, "indictment"));

  return Array.from(ids);
}

/** Khóa đối tượng của các checkpoint đã giải thuộc nhóm kind cho trước. */
export function solvedSubjectKeys(
  checkpoints: FlowCheckpoint[],
  solvedIds: Iterable<string>,
  match: (kind: string) => boolean,
): string[] {
  const solved = new Set(solvedIds);
  const keys = new Set<string>();
  for (const cp of checkpoints) {
    if (!solved.has(cp.id) || !match(norm(cp.kind))) continue;
    const key = norm(cp.subjectKey) || norm(cp.followupOf);
    if (key) keys.add(key);
  }
  return Array.from(keys);
}

export function isAnswerFlowKind(kind?: string | null): boolean {
  return ANSWER_KINDS.has(norm(kind));
}
