-- ==============================================================================
-- 60. GỘP "TÊN + MÃ CHỨNG CỨ" VÀ "TRA CỨU" VÀO CÂU "NHIỀU Ô" (kind = multi)
-- ==============================================================================
-- Chủ dự án duyệt ngày 2026-12-16 ("Làm đợt 2"). Chạy sau migration 59.
--
-- name_evidence → multi, 2 ô:
--   suspect       (name)     ← validNames, nhãn = nameLabel
--   selectedCodes (evidence) ← requiredEvidenceIds + optionalEvidenceIds, nhãn = evidenceLabel
-- phone_lookup  → multi, mỗi ô textMatchInputs thành một ô "Một tên" (giữ id),
--   bật unlocksPhone (giải xong mở khóa điện thoại, ghim Tra cứu trên bảng vẫn mở được).
-- Giữ nguyên unlocksDossier, depends_on, narrative, hints.
-- Khôi phục: xem mục 4 cuối file.
-- ==============================================================================

BEGIN;

-- 1. Sao lưu
DROP TABLE IF EXISTS public.case_checkpoints_backup_q60;
CREATE TABLE public.case_checkpoints_backup_q60 AS
SELECT * FROM public.case_checkpoints
WHERE kind IN ('name_evidence', 'phone_lookup');

-- 2. Tên + Mã chứng cứ
UPDATE public.case_checkpoints AS cp
SET
  kind = 'multi',
  type = 'text',
  question_type = 'multi',
  answer_config = jsonb_strip_nulls(jsonb_build_object(
    'endsCase', false,
    'unlocksDossier', cp.answer_config -> 'unlocksDossier',
    'fields', jsonb_build_array(
      jsonb_build_object(
        'id', 'suspect',
        'label', COALESCE(NULLIF(cp.answer_config ->> 'nameLabel', ''), 'Tên đối tượng'),
        'type', 'name',
        'answers', COALESCE(
          cp.answer_config -> 'validNames',
          cp.answer_config -> 'valid_names',
          cp.answer_config -> 'validSuspects',
          '[]'::jsonb
        )
      ),
      jsonb_build_object(
        'id', 'selectedCodes',
        'label', COALESCE(NULLIF(cp.answer_config ->> 'evidenceLabel', ''), 'Mã chứng cứ'),
        'type', 'evidence',
        'answers', COALESCE(
          cp.answer_config -> 'requiredEvidenceIds',
          cp.answer_config -> 'required_evidence_ids',
          '[]'::jsonb
        ),
        'optional', COALESCE(
          cp.answer_config -> 'optionalEvidenceIds',
          cp.answer_config -> 'optional_evidence_ids',
          '[]'::jsonb
        )
      )
    )
  ))
WHERE cp.kind = 'name_evidence';

-- 3. Tra cứu (mở khóa điện thoại)
UPDATE public.case_checkpoints AS cp
SET
  kind = 'multi',
  type = 'text',
  question_type = 'multi',
  answer_config = jsonb_strip_nulls(jsonb_build_object(
    'endsCase', false,
    'unlocksPhone', true,
    'unlocksDossier', cp.answer_config -> 'unlocksDossier',
    'fields', COALESCE((
      SELECT jsonb_agg(
        jsonb_strip_nulls(jsonb_build_object(
          'id', inp ->> 'id',
          'label', COALESCE(NULLIF(inp ->> 'label', ''), inp ->> 'id'),
          'type', 'name',
          'placeholder', NULLIF(inp ->> 'placeholder', ''),
          'answers', COALESCE(inp -> 'validAnswers', '[]'::jsonb)
        ))
        ORDER BY ord
      )
      FROM jsonb_array_elements(
        COALESCE(cp.answer_config -> 'textMatchInputs', '[]'::jsonb)
      ) WITH ORDINALITY AS t(inp, ord)
      WHERE COALESCE(inp ->> 'id', '') <> ''
    ), '[]'::jsonb)
  ))
WHERE cp.kind = 'phone_lookup';

-- Kiểm tra
SELECT case_id, checkpoint_id, answer_config ->> 'unlocksPhone' AS unlocks_phone,
       jsonb_array_length(answer_config -> 'fields') AS field_count
FROM public.case_checkpoints
WHERE checkpoint_id IN (SELECT checkpoint_id FROM public.case_checkpoints_backup_q60);

COMMIT;

-- 4. Khôi phục (chạy tay nếu cần):
-- BEGIN;
-- UPDATE public.case_checkpoints AS cp
-- SET kind = b.kind, type = b.type, question_type = b.question_type,
--     answer_config = b.answer_config
-- FROM public.case_checkpoints_backup_q60 AS b
-- WHERE cp.id = b.id;
-- COMMIT;
