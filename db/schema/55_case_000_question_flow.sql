-- ⚠️ LỖI THỜI (2026-12-10): KHÔNG chạy file này. Flow 7 câu hỏi dùng 57_case_000_seven_questions.sql.
-- 55. CASE_000: QUESTION-DRIVEN FLOW
-- Đồ thị câu hỏi của case_000 theo docs/cases/case_000/01_design/gameplay_design.md mục I.
-- Runtime mở một câu khi mọi tiền đề `depends_on` đã giải (lib/progress/question-flow.ts).
--
--   cp-000-0 ─► cp-000-1a ─► cp-000-1a-followup ─┐
--            └► cp-000-1b ─► cp-000-1b-followup ─┴► cp-000-1c ─► cp-000-1c-followup ─► cp-000-2b ─► epilogue
--
-- Bộ hồ sơ mở ở câu làm lộ tài liệu, trước câu cần dùng tài liệu đó:
--   cp-000-1a (thẩm tra Vũ)  mở Bộ B (sổ thu chi Quán Bia 88, cần cho câu mốc giờ 21:15)
--   cp-000-1c (thẩm tra Hà)  mở Bộ C (khám xét nhà Hà D02-D06, cần cho câu mật khẩu hộp thiếc)
--
-- Áp dụng SAU KHI bản code flow câu hỏi đã deploy: bản cũ không chặn câu theo
-- depends_on, nên bỏ ẩn cp-000-2b trên bản cũ sẽ cho mở cáo trạng quá sớm.

-- 1. Sao lưu
DROP TABLE IF EXISTS public.case_checkpoints_backup_question_flow;
CREATE TABLE public.case_checkpoints_backup_question_flow AS
SELECT * FROM public.case_checkpoints WHERE case_id = 'case_000';

-- 2. Tiền đề
UPDATE public.case_checkpoints SET depends_on = ARRAY['cp-000-0']
WHERE case_id = 'case_000' AND checkpoint_id = 'cp-000-1a';

UPDATE public.case_checkpoints SET depends_on = ARRAY['cp-000-1a-followup', 'cp-000-1b-followup']
WHERE case_id = 'case_000' AND checkpoint_id = 'cp-000-1c';

-- 3. Bộ hồ sơ: chuyển từ câu phụ lên câu thẩm tra
UPDATE public.case_checkpoints
SET answer_config = answer_config || '{"unlocksDossier": "Bộ B"}'::jsonb
WHERE case_id = 'case_000' AND checkpoint_id = 'cp-000-1a';

UPDATE public.case_checkpoints
SET answer_config = answer_config || '{"unlocksDossier": "Bộ C"}'::jsonb
WHERE case_id = 'case_000' AND checkpoint_id = 'cp-000-1c';

UPDATE public.case_checkpoints
SET answer_config = answer_config - 'unlocksDossier'
WHERE case_id = 'case_000' AND checkpoint_id IN ('cp-000-1a-followup', 'cp-000-1c-followup');

-- 4. Cáo trạng lên bảng (mở khi giải xong cp-000-1c-followup)
UPDATE public.case_checkpoints
SET board_config = COALESCE(board_config, '{}'::jsonb) || '{"hidden": false}'::jsonb
WHERE case_id = 'case_000' AND checkpoint_id = 'cp-000-2b';

-- Rollback:
-- UPDATE public.case_checkpoints c
-- SET depends_on = b.depends_on, answer_config = b.answer_config, board_config = b.board_config
-- FROM public.case_checkpoints_backup_question_flow b
-- WHERE c.id = b.id;
