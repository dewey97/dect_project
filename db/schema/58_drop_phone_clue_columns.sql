-- 58: Drop the phone "clue" columns.
--
-- Phone Studio no longer edits these fields and the phone apps no longer read
-- them (the "Manh mối điều tra" inspector in Messages was removed). Deploy the
-- code that stops writing them BEFORE running this file, or saves will fail
-- with "column ... does not exist".
--
-- Note: 37_reseed_from_sheets.sql still inserts these columns; it cannot be
-- re-run after this migration without removing them from its column lists.

BEGIN;

ALTER TABLE public.phone_calls
  DROP COLUMN IF EXISTS is_key_clue,
  DROP COLUMN IF EXISTS clue_title,
  DROP COLUMN IF EXISTS clue_analysis;

ALTER TABLE public.phone_messages
  DROP COLUMN IF EXISTS is_clue,
  DROP COLUMN IF EXISTS clue_title,
  DROP COLUMN IF EXISTS clue_analysis;

ALTER TABLE public.phone_notes
  DROP COLUMN IF EXISTS is_clue,
  DROP COLUMN IF EXISTS clue_title,
  DROP COLUMN IF EXISTS clue_analysis;

ALTER TABLE public.phone_bank_transactions
  DROP COLUMN IF EXISTS is_clue,
  DROP COLUMN IF EXISTS clue_title,
  DROP COLUMN IF EXISTS clue_analysis;

ALTER TABLE public.phone_browser_history
  DROP COLUMN IF EXISTS is_clue,
  DROP COLUMN IF EXISTS clue_title,
  DROP COLUMN IF EXISTS clue_analysis;

NOTIFY pgrst, 'reload schema';

COMMIT;
