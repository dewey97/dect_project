-- Restore deleted thread 'Hà' (thread_h_) for case_000 from db/schema/37_reseed_from_sheets.sql
-- Runs only if the thread has no rows.
INSERT INTO public.phone_messages (case_slug, thread_key, thread_name, thread_phone, sender, role, body, timestamp, code, is_clue, clue_title, clue_analysis, attachment_type, attachment_url, attachment_duration, slot_index)
SELECT * FROM (VALUES
  ('case_000', 'thread_h_', 'Hà', '0984.112.568', 'Hà', 'received', 'Anh vẫn đang ở quán nhậu ạ? Sao anh nhậu lâu vậy, từ lúc 5h chiều tới giờ.
10 giờ mà anh chưa về em sẽ ra quán chở anh về nhé.', '17/07 21:49', NULL, false, NULL, NULL, NULL, NULL, NULL, 19),
  ('case_000', 'thread_h_', 'Hà', '0984.112.568', 'Nạn nhân', 'sent', 'Cô điên à? Tôi đi với bạn bè đàng hoàng chứ có phải làm gì khuất tất đâu
> Tôi tự biết đường về', '17/07 21:50', NULL, false, NULL, NULL, NULL, NULL, NULL, 20),
  ('case_000', 'thread_h_', 'Hà', '0984.112.568', 'Hà', 'received', 'Thế đúng 10h em gọi video nhé. Anh mà chưa về là em ra tận quán đưa anh về đấy.', '17/07 21:51', NULL, false, NULL, NULL, NULL, NULL, NULL, 21),
  ('case_000', 'thread_h_', 'Hà', '0984.112.568', 'Hà', 'received', 'Sáng em có ghé nhà anh dọn dẹp với nấu sẵn cho anh vài món, em để trong tủ lạnh, anh nhớ ăn nhé.
Mà sao em không thấy cái áo sơ mi trắng trong tủ anh đâu.
Thường dịp đặc biệt anh mới mặc nó thôi mà.
Nay anh đi gặp ai đặc biệt lắm ạ?

> Cô rảnh à mà hỏi lắm thế.
> Tôi đi đâu kệ tôi', '18/07 10:12', NULL, false, NULL, NULL, NULL, NULL, NULL, 22),
  ('case_000', 'thread_h_', 'Hà', '0984.112.568', 'Nạn nhân', 'sent', 'Mà bớt cái kiểu cứ đùng đùng qua nhà tôi thế đi.', '18/07 10:15', NULL, false, NULL, NULL, NULL, NULL, NULL, 23),
  ('case_000', 'thread_h_', 'Hà', '0984.112.568', 'Hà', 'received', 'Tối nay anh đi đâu hả?', '21/07 19:03', NULL, false, NULL, NULL, NULL, NULL, NULL, 24),
  ('case_000', 'thread_h_', 'Hà', '0984.112.568', 'Hà', 'received', 'Em qua dọn nhà cho anh nè. Mà không thấy anh đâu.
Hay là anh lại đi chơi bida với mấy thằng lông bông kia rồi.
Em đã bảo anh đừng chơi vs lũ đấy nữa mà, có tốt đẹp j đâu.
[VIDEO: https://drive.google.com/file/d/1X0Qq-_NgfpQ0Mfnz9cmMU2FDH4d6LWzA/view?usp=sharing]
Anh xem chúng mình đẹp đôi chưa nè', '21/07 19:03', NULL, false, NULL, NULL, NULL, NULL, NULL, 25),
  ('case_000', 'thread_h_', 'Hà', '0984.112.568', 'Hà', 'received', 'Hnay em nấu canh cua rau đay, anh thích món đó mà. 
Để em mang sag cho anh nhé? Em biết anh hay quên ăn tối...', '22/07 21:17', NULL, false, NULL, NULL, NULL, NULL, NULL, 26),
  ('case_000', 'thread_h_', 'Hà', '0984.112.568', 'Hà', 'received', 'Sao anh ko trả lời em?
Em để phần anh trong hộp cơm ở trước cửa nhé. Anh nhớ lấy vào ăn kẻo nguội.', '22/07 22:03', NULL, false, NULL, NULL, NULL, NULL, NULL, 27),
  ('case_000', 'thread_h_', 'Hà', '0984.112.568', 'Hà', 'received', 'Em thấy hộp cơm hôm qua anh đã lấy vào rồi 🥰
Vậy là anh có ăn pk? Chiều nay em nghỉ sớm, hay để em ghé qua dọn nhà cho anh nha?', '23/07 12:44', NULL, false, NULL, NULL, NULL, NULL, NULL, 28),
  ('case_000', 'thread_h_', 'Hà', '0984.112.568', 'Nạn nhân', 'sent', 'Đừng có sang. Bận.', '23/07 14:51', NULL, false, NULL, NULL, NULL, NULL, NULL, 29),
  ('case_000', 'thread_h_', 'Hà', '0984.112.568', 'Hà', 'received', 'Anh ơi, em vừa sao xong mẻ trà hoa cúc mới, thơm lắm anh. Lát anh có ở nhà ko, em mang qua nhé?', '24/07 19:00', NULL, false, NULL, NULL, NULL, NULL, NULL, 30),
  ('case_000', 'thread_h_', 'Hà', '0984.112.568', 'Hà', 'received', '[AUDIO: https://drive.google.com/file/d/1xFjEvvM5uE7zkXD93OIVY_NQNNH-tpvz/view?usp=drive_link]', '24/07 20:32', NULL, false, NULL, NULL, NULL, NULL, NULL, 31)
) AS v(case_slug, thread_key, thread_name, thread_phone, sender, role, body, timestamp, code, is_clue, clue_title, clue_analysis, attachment_type, attachment_url, attachment_duration, slot_index)
WHERE NOT EXISTS (SELECT 1 FROM public.phone_messages WHERE case_slug = 'case_000' AND thread_key = 'thread_h_');

SELECT count(*) AS restored FROM public.phone_messages WHERE case_slug = 'case_000' AND thread_key = 'thread_h_';
