-- ==============================================================================
-- 56. CHECKPOINT NEW KINDS — bổ sung 3 kiểu câu hỏi mới cho flow 7 câu
-- ==============================================================================
-- Thêm 3 giá trị `kind` mới vào constraint `case_checkpoints_kind_check`:
--   name_list      Danh sách tên (bắt buộc đủ + chấp nhận thêm + chặn tên ngoài)
--   ai_text        Viết tự do nhiều ô (AI chấm từng ô theo ý chính + dự phòng từ khóa)
--   name_evidence  Gộp tên nhân vật + mã chứng cứ (chặn mã ngoài)
--
-- Chạy migration này trên Supabase trước khi lưu các kiểu câu mới trong Studio.
-- ==============================================================================

ALTER TABLE public.case_checkpoints
  DROP CONSTRAINT IF EXISTS case_checkpoints_kind_check;

ALTER TABLE public.case_checkpoints
  ADD CONSTRAINT case_checkpoints_kind_check
  CHECK (kind IN (
    'phone_lookup',
    'suspect_interrogation',
    'followup',
    'indictment',
    'epilogue',
    'choice',
    'code',
    'time',
    'text',
    'name_list',
    'ai_text',
    'name_evidence'
  ));
