-- Migration: 61_case_dossiers_layout_config.sql
-- Lưu vị trí (x, y) của từng tài liệu/vật chứng trên mặt bàn 2D theo từng bộ hồ sơ
-- để đồng bộ bố cục hiển thị giữa Dossier Studio và Gameplay Online.

ALTER TABLE public.case_dossiers
ADD COLUMN IF NOT EXISTS layout_config JSONB NOT NULL DEFAULT '{}'::jsonb;
