-- ==============================================================================
-- 59. KẾT LUẬN THÀNH CÂU "NHIỀU Ô" (kind = multi, answer_config.endsCase = true)
-- ==============================================================================
-- Chủ dự án duyệt ngày 2026-12-12 ("oke" phương án Nhiều ô, đợt 1).
--
-- Kết luận không còn là loại riêng: là câu "Nhiều ô" bật "Câu kết thúc vụ".
-- Mọi câu kind = 'indictment' (mọi vụ) được đổi sang:
--   fields = [
--     suspect       (name, isCulprit)  ← validSuspects
--     motive        (text, contains, có phương án động cơ) ← validMotives (bỏ qua nếu rỗng)
--     selectedCodes (evidence)         ← requiredEvidenceIds + optionalEvidenceIds
--   ]
-- Id ô giữ suspect/motive/selectedCodes để bảng cũ (IndictmentModal) vẫn chấm được.
-- Giữ nguyên unlocksDossier, depends_on, narrative, hints.
-- Khôi phục: xem mục 4 cuối file.
-- ==============================================================================

BEGIN;

-- 1. Sao lưu các câu Kết luận
DROP TABLE IF EXISTS public.case_checkpoints_backup_q59;
CREATE TABLE public.case_checkpoints_backup_q59 AS
SELECT * FROM public.case_checkpoints WHERE kind = 'indictment';

-- 2. Cho phép kind 'multi'
ALTER TABLE public.case_checkpoints
  DROP CONSTRAINT IF EXISTS case_checkpoints_kind_check;
ALTER TABLE public.case_checkpoints
  ADD CONSTRAINT case_checkpoints_kind_check
  CHECK (kind IN (
    'phone_lookup', 'suspect_interrogation', 'followup', 'indictment',
    'epilogue', 'choice', 'code', 'time', 'text',
    'name_list', 'ai_text', 'name_evidence', 'multi'
  ));

-- 3. Đổi Kết luận sang Nhiều ô
UPDATE public.case_checkpoints AS cp
SET
  kind = 'multi',
  type = 'text',
  question_type = 'multi',
  answer_config =
    jsonb_strip_nulls(jsonb_build_object(
      'endsCase', true,
      'unlocksDossier', cp.answer_config -> 'unlocksDossier',
      'fields',
        jsonb_build_array(
          jsonb_build_object(
            'id', 'suspect',
            'label', 'Bị can bị đề nghị truy tố',
            'type', 'name',
            'isCulprit', true,
            'answers', COALESCE(cp.answer_config -> 'validSuspects', '[]'::jsonb)
          )
        )
        || CASE
             WHEN jsonb_array_length(COALESCE(cp.answer_config -> 'validMotives', '[]'::jsonb)) > 0
             THEN jsonb_build_array(jsonb_build_object(
               'id', 'motive',
               'label', 'Động cơ gây án chính',
               'type', 'text',
               'matchMode', 'contains',
               'options', jsonb_build_array(
                 'Mâu thuẫn tài chính (ra tay do lợi ích kinh tế)',
                 'Mâu thuẫn tình cảm (thuần túy do cảm xúc)',
                 'Báo thù (ra tay do một mâu thuẫn từ quá khứ)',
                 'Diệt khẩu (ra tay do bí mật bị nắm giữ)',
                 'Tự vệ (xuất phát từ sự sợ hãi & phản kháng)',
                 'Tâm thần (xuất phát từ vấn đề tâm lý của hung thủ)'
               ),
               'answers', cp.answer_config -> 'validMotives'
             ))
             ELSE '[]'::jsonb
           END
        || jsonb_build_array(
          jsonb_build_object(
            'id', 'selectedCodes',
            'label', 'Căn cứ chứng minh bị can để lại hoặc mang theo dấu vết vụ án',
            'type', 'evidence',
            'answers', COALESCE(cp.answer_config -> 'requiredEvidenceIds', '[]'::jsonb),
            'optional', COALESCE(cp.answer_config -> 'optionalEvidenceIds', '[]'::jsonb)
          )
        )
    ))
WHERE cp.kind = 'indictment';

-- Kiểm tra: mỗi vụ một câu kết thúc vụ
SELECT case_id, checkpoint_id, kind, answer_config -> 'endsCase' AS ends_case
FROM public.case_checkpoints
WHERE answer_config ->> 'endsCase' = 'true';

COMMIT;

-- 4. Khôi phục (chạy tay nếu cần):
-- BEGIN;
-- UPDATE public.case_checkpoints AS cp
-- SET kind = b.kind, type = b.type, question_type = b.question_type,
--     answer_config = b.answer_config
-- FROM public.case_checkpoints_backup_q59 AS b
-- WHERE cp.id = b.id;
-- COMMIT;
