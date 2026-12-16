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
  /** Câu kết thúc vụ (Kết luận): câu Nhiều ô bật `endsCase`. */
  endsCase?: boolean | null;
  /** Câu mở khóa điện thoại (Tra cứu): câu Nhiều ô bật `unlocksPhone`. */
  unlocksPhone?: boolean | null;
}

/** Câu Tra cứu mở khóa điện thoại: `kind = phone_lookup` (cũ) hoặc câu bật `unlocksPhone`. */
export function isPhoneLookup(cp: FlowCheckpoint): boolean {
  return Boolean(cp.unlocksPhone) || norm(cp.kind) === "phone_lookup";
}

/** Câu Kết luận: `kind = indictment` (cũ) hoặc câu bật "Câu kết thúc vụ". */
export function isConclusion(cp: FlowCheckpoint): boolean {
  return Boolean(cp.endsCase) || norm(cp.kind) === "indictment";
}

/** Kind câu hỏi một đáp án (đồng bộ với `ANSWER_KINDS` trong lib/checkpoints/kinds.ts). */
const ANSWER_KINDS = new Set([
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
 * để người chơi không bị kẹt vĩnh viễn.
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

  if (legacy.phoneSolved) add(checkpoints.find(isPhoneLookup));
  if (legacy.indictmentSolved) add(checkpoints.find(isConclusion));

  return Array.from(ids);
}

/**
 * Số thứ tự hiển thị của từng câu hỏi ("1", "2", "2.1", "2.2"...).
 *
 * Bậc của một câu = 1 + bậc lớn nhất trong các tiền đề (câu không tiền đề là bậc 1).
 * Bậc chỉ có một câu hiện "N"; nhiều câu cùng bậc (mở song song, phải giải hết
 * mới sang bậc sau) hiện "N.1", "N.2" theo thứ tự trong danh sách.
 * Hậu án không đánh số. Câu nằm trong vòng lặp tiền đề không có số.
 * Số không lưu trong DB: nối lại tiền đề trong Studio thì số tự đổi.
 */
export function getQuestionNumbers(
  checkpoints: FlowCheckpoint[],
): Map<string, string> {
  const questions = checkpoints.filter(
    (cp) => !NON_QUESTION_KINDS.has(norm(cp.kind)),
  );
  const byId = new Map(questions.map((cp) => [cp.id, cp]));
  const levels = new Map<string, number | null>();
  const visiting = new Set<string>();

  const levelOf = (id: string): number | null => {
    if (levels.has(id)) return levels.get(id)!;
    if (visiting.has(id)) return null;
    visiting.add(id);
    let level = 1;
    for (const dep of byId.get(id)?.dependsOn || []) {
      if (!byId.has(dep)) continue;
      const depLevel = levelOf(dep);
      if (depLevel === null) {
        level = 0;
        break;
      }
      level = Math.max(level, depLevel + 1);
    }
    visiting.delete(id);
    const result = level === 0 ? null : level;
    levels.set(id, result);
    return result;
  };

  const groups = new Map<number, string[]>();
  for (const cp of questions) {
    const level = levelOf(cp.id);
    if (level === null) continue;
    groups.set(level, [...(groups.get(level) || []), cp.id]);
  }

  const numbers = new Map<string, string>();
  for (const [level, ids] of groups) {
    ids.forEach((id, i) =>
      numbers.set(id, ids.length === 1 ? `${level}` : `${level}.${i + 1}`),
    );
  }
  return numbers;
}

/** Nhãn "Câu hỏi 2.1" cho một câu; câu không có số trả về "Câu hỏi". */
export function questionLabel(
  numbers: ReadonlyMap<string, string>,
  id: string,
): string {
  const n = numbers.get(id);
  return n ? `Câu hỏi ${n}` : "Câu hỏi";
}

/**
 * Nối lại `depends_on` thành một đường thẳng theo thứ tự câu hỏi mới
 * (Studio kéo thả). Câu đầu không có tiền đề, mỗi câu sau mở sau câu liền
 * trước; Kết luận mở sau câu cuối, Hậu án mở sau Kết luận (hoặc câu cuối nếu
 * không có Kết luận). Chỉ trả về câu có `depends_on` thay đổi.
 */
export function chainDependencies(
  orderedIds: string[],
  current: FlowCheckpoint[],
): Map<string, string[]> {
  const indictment = current.find(isConclusion)?.id;
  const epilogues = current
    .filter((cp) => cp.kind === "epilogue")
    .map((cp) => cp.id);
  const chain = orderedIds.filter(
    (id) => id !== indictment && !epilogues.includes(id),
  );
  const target = new Map<string, string[]>();
  chain.forEach((id, i) => target.set(id, i === 0 ? [] : [chain[i - 1]]));
  const last = chain[chain.length - 1];
  if (indictment) target.set(indictment, last ? [last] : []);
  const beforeEpilogue = indictment || last;
  for (const id of epilogues) {
    target.set(id, beforeEpilogue ? [beforeEpilogue] : []);
  }

  const changed = new Map<string, string[]>();
  for (const [id, deps] of target) {
    const before = current.find((cp) => cp.id === id)?.dependsOn || [];
    const same =
      before.length === deps.length && before.every((d, i) => d === deps[i]);
    if (!same) changed.set(id, deps);
  }
  return changed;
}
