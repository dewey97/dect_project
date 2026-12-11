-- ==============================================================================
-- 57. CASE_000: FLOW 7 CÂU HỎI (thay flow thẩm tra theo từng nghi phạm)
-- ==============================================================================
-- Chủ dự án duyệt ngày 2026-12-10 ("đổi cho tôi luôn đi").
-- Thay thế migration 55 (đã lỗi thời, KHÔNG chạy 55).
--
-- Chuỗi câu hỏi (mỗi câu một dot, mở lần lượt theo depends_on):
--   Câu 1  cp-000-q1   text           Ai đang nói dối về thời gian gặp Khang?
--   Câu 2  (giữ nguyên) phone_lookup   Danh tính các SĐT (giữ cấu hình + Bộ A)
--   Câu 3  cp-000-q3   name_list      Bức thư vô danh: những nhân vật liên quan
--   Câu 4  cp-000-q4   ai_text        Mỗi nhân vật liên quan gì đến sự cố
--   Câu 5  cp-000-q5   name_evidence  Ai có mặt tại hiện trường lúc tử vong (mở Bộ C)
--   Câu 6  cp-000-q6   code           Mật mã két sắt
--   Câu 7  (giữ nguyên) indictment     Kết luận, rồi Hậu án (epilogue)
--
-- Chỉ dựng khung: đáp án, ý chính AI, mã chứng cứ, gợi ý, bộ hồ sơ của Câu 4
-- do GM điền trong Checkpoint Studio. Thẩm tra / Nghi vấn cũ bị xóa (có backup).
-- Tự chứa constraint kind của migration 56 nên chạy được dù 56 chưa chạy.
-- Khôi phục: xem mục 6 cuối file.
-- ==============================================================================

BEGIN;

-- 1. Sao lưu toàn bộ checkpoint case_000
DROP TABLE IF EXISTS public.case_checkpoints_backup_q7;
CREATE TABLE public.case_checkpoints_backup_q7 AS
SELECT * FROM public.case_checkpoints WHERE case_id = 'case_000';

-- 2. Cho phép 3 kind mới (giống migration 56)
ALTER TABLE public.case_checkpoints
  DROP CONSTRAINT IF EXISTS case_checkpoints_kind_check;
ALTER TABLE public.case_checkpoints
  ADD CONSTRAINT case_checkpoints_kind_check
  CHECK (kind IN (
    'phone_lookup', 'suspect_interrogation', 'followup', 'indictment',
    'epilogue', 'choice', 'code', 'time', 'text',
    'name_list', 'ai_text', 'name_evidence'
  ));

-- 3. Xóa mọi câu cũ trừ Tra cứu SĐT, Kết luận, Hậu án
DELETE FROM public.case_checkpoints
WHERE case_id = 'case_000'
  AND COALESCE(kind, type) NOT IN ('phone_lookup', 'indictment', 'epilogue');

-- 4. Thêm 5 câu mới (khung trống, GM điền trong Studio)
INSERT INTO public.case_checkpoints
  (case_id, checkpoint_id, title, question, kind, type, question_type, depends_on, answer_config)
VALUES
  ('case_000', 'cp-000-q1', 'Ai nói dối giờ gặp Khang',
   'Ai đang nói dối về thời gian gặp Khang? (Hồ sơ GD0)',
   'text', 'text', 'text', '{}', '{}'::jsonb),
  ('case_000', 'cp-000-q3', 'Bức thư vô danh',
   'Bức thư vô danh tại hiện trường: những nhân vật nào liên quan đến nội dung bức thư?',
   'name_list', 'text', 'name_list', '{}', '{}'::jsonb),
  ('case_000', 'cp-000-q4', 'Liên quan đến sự cố',
   'Mỗi nhân vật có liên quan gì đến sự cố?',
   'ai_text', 'text', 'ai_text', '{}', '{}'::jsonb),
  ('case_000', 'cp-000-q5', 'Có mặt tại hiện trường',
   'Trong khung giờ nạn nhân tử vong, ai có mặt tại hiện trường vụ án?',
   'name_evidence', 'evidence_picker', 'name_evidence', '{}',
   '{"unlocksDossier": "Bộ C"}'::jsonb),
  ('case_000', 'cp-000-q6', 'Mật mã két sắt',
   'Mật mã két sắt là gì?',
   'code', 'code', 'code', '{}', '{}'::jsonb)
ON CONFLICT (case_id, checkpoint_id) DO NOTHING;

-- 5. Nối chuỗi thẳng: Câu 1 → SĐT → 3 → 4 → 5 → 6 → Kết luận → Hậu án
UPDATE public.case_checkpoints SET depends_on = '{}'
WHERE case_id = 'case_000' AND checkpoint_id = 'cp-000-q1';

UPDATE public.case_checkpoints SET depends_on = ARRAY['cp-000-q1']
WHERE case_id = 'case_000' AND COALESCE(kind, type) = 'phone_lookup';

UPDATE public.case_checkpoints SET depends_on = ARRAY(
  SELECT checkpoint_id FROM public.case_checkpoints
  WHERE case_id = 'case_000' AND COALESCE(kind, type) = 'phone_lookup'
)
WHERE case_id = 'case_000' AND checkpoint_id = 'cp-000-q3';

UPDATE public.case_checkpoints SET depends_on = ARRAY['cp-000-q3']
WHERE case_id = 'case_000' AND checkpoint_id = 'cp-000-q4';
UPDATE public.case_checkpoints SET depends_on = ARRAY['cp-000-q4']
WHERE case_id = 'case_000' AND checkpoint_id = 'cp-000-q5';
UPDATE public.case_checkpoints SET depends_on = ARRAY['cp-000-q5']
WHERE case_id = 'case_000' AND checkpoint_id = 'cp-000-q6';
UPDATE public.case_checkpoints SET depends_on = ARRAY['cp-000-q6']
WHERE case_id = 'case_000' AND COALESCE(kind, type) = 'indictment';

UPDATE public.case_checkpoints SET depends_on = ARRAY(
  SELECT checkpoint_id FROM public.case_checkpoints
  WHERE case_id = 'case_000' AND COALESCE(kind, type) = 'indictment'
)
WHERE case_id = 'case_000' AND COALESCE(kind, type) = 'epilogue';

-- Bỏ vị trí sơ đồ cũ để Studio tự xếp lại; hiện mọi câu trên màn chơi
UPDATE public.case_checkpoints
SET flow_position = NULL,
    board_config = board_config - 'hidden'
WHERE case_id = 'case_000';

COMMIT;

-- 6. Khôi phục (chỉ chạy khi cần quay lại flow cũ):
-- BEGIN;
-- DELETE FROM public.case_checkpoints WHERE case_id = 'case_000';
-- INSERT INTO public.case_checkpoints SELECT * FROM public.case_checkpoints_backup_q7;
-- COMMIT;
