# Định hướng sản phẩm: game phá án chơi hoàn toàn online

> **Trạng thái:** Định hướng, chưa chốt. Các mục ghi "giả thuyết" cần dữ liệu của mình để xác nhận.
> **Cập nhật:** 2026-11-25
> **Liên quan:** [`online_market_research.md`](online_market_research.md) (đối thủ, rào cản, kế hoạch kiểm chứng), [`license_access.md`](license_access.md), [`business_model.md`](business_model.md), [`../architecture/group_play_realtime.md`](../architecture/group_play_realtime.md), [`../ops/analytics_tracking.md`](../ops/analytics_tracking.md), [`../ROADMAP.md`](../ROADMAP.md)

---

## 1. Sản phẩm là gì

Một vụ án chơi trọn vẹn trên trình duyệt, không cần hộp giấy. Người chơi đọc hồ sơ số, lục điện thoại nạn nhân, khám xét hiện trường 360°, ghim manh mối lên bảng điều tra, trả lời các checkpoint để mở hồ sơ mới, rồi đưa ra kết luận. Chơi một mình, hoặc chơi nhóm trong một phòng đồng bộ realtime khi mọi người không ngồi cùng chỗ.

**Khác bản hộp giấy ở 3 điểm:**

|           | Hộp giấy                               | Bản online                                                                 |
| --------- | -------------------------------------- | -------------------------------------------------------------------------- |
| Tài liệu  | In trong hộp, web chỉ hỗ trợ           | Toàn bộ trên màn hình                                                      |
| Kích hoạt | Quét QR trong hộp, không cần tài khoản | Mua license, bắt buộc tài khoản ([`license_access.md`](license_access.md)) |
| Chơi nhóm | Ngồi chung một bàn                     | Phòng realtime, mỗi người một thiết bị                                     |

---

## 2. Căn cứ

Chỉ liệt kê điều có số liệu. Chi tiết và nguồn ở [`online_market_research.md`](online_market_research.md).

- **Thể loại có người mua tại Việt Nam:** Trace bán ~5.500 bộ, doanh thu ước tính ~1,8 tỷ trên TikTok Shop trong 12 tháng (Kalodata, 25/10/2025–24/10/2026). Đây là số của hộp giấy.
- **Online trong nước gần như chưa ai làm:** Trace không có sản phẩm thuần online. UCVN cho chơi miễn phí phần đầu, mở phần còn lại 125.000đ.
- **Ở nước ngoài có người bán case online:**
  - DetectiveOS: case lẻ $7,99, trọn bộ 8 case $35,99, case đầu miễn phí, mỗi case 1,5–2,5 giờ, tự công bố hơn 3.300 người chơi.
  - Forgotten Mystery: thuê bao $6,40/tháng hoặc $42/năm.
- **Điều chưa biết:** người Việt có trả tiền cho bản số không. Dữ liệu gián tiếp duy nhất là chỉ 7–10% người chơi game mobile Việt Nam trả tiền.

---

## 3. Khách hàng

Toàn bộ mục này là **giả thuyết**. Chưa có dữ liệu người chơi online của mình.

### 3.1. Nhóm ưu tiên

|                    | Nhóm bạn ở xa                                                  | Người chơi một mình                         |
| ------------------ | -------------------------------------------------------------- | ------------------------------------------- |
| Là ai              | Bạn bè ở khác thành phố, du học sinh, nhóm không gặp được nhau | Fan trinh thám, true crime                  |
| Tình huống chơi    | Hẹn một buổi tối, gọi Zalo/Discord, mỗi người một máy          | Buổi tối, chơi từ từ, có thể chia nhiều lần |
| Vì sao chọn online | Hộp giấy không chơi chung được khi ở xa                        | Chơi ngay, không chờ ship                   |
| Người trả tiền     | Người tạo phòng (host)                                         | Chính người chơi                            |
| Cần kiểm chứng     | Tỉ lệ license có tạo phòng, số người mỗi phòng                 | Tỉ lệ chơi hết case khi chơi một mình       |

### 3.2. Chưa nhắm tới

- **Cặp đôi ngồi cùng nhà:** hộp giấy hợp hơn (đây là định vị chính của Trace).
- **Doanh nghiệp làm team building:** cần người điều phối và bán theo kiểu B2B. Để sau.
- **Dưới 16 tuổi:** nội dung án mạng; UCVN cũng ghi 16+.

### 3.3. Thiết bị

Chưa có số liệu tỉ lệ điện thoại / máy tính của người chơi mình. DetectiveOS khuyến nghị màn hình lớn. **Việc đầu tiên khi mở bán là đo tỉ lệ thiết bị** (GA4 đã thu `page_view` theo thiết bị). Kết quả quyết định có ưu tiên tối ưu điện thoại hay không.

---

## 4. Vòng chơi cốt lõi

```
Vào case → đọc hồ sơ đang mở → tìm manh mối (hồ sơ, điện thoại, hiện trường 360°, bản đồ)
→ ghim và ghi chú trên bảng điều tra → trả lời checkpoint (server chấm)
→ đúng: mở bộ hồ sơ mới / sai: thử lại hoặc mở gợi ý
→ lặp lại → kết luận vụ án → hậu truyện
```

Luồng cụ thể của case #000: [`gameplay_design.md`](../cases/case_000/01_design/gameplay_design.md). Thứ tự mở hồ sơ cấu hình bằng `unlocksDossier` của checkpoint trong Studio.

---

## 5. Tính năng

Trạng thái lấy từ code và [`ROADMAP.md`](../ROADMAP.md) ngày 2026-11-25. Cột "Cho bản online" là mức cần có khi mở bán.

### 5.1. Chơi

| Tính năng                                | Trạng thái | Cho bản online | Ghi chú                                                                                                                 |
| ---------------------------------------- | ---------- | -------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Đọc hồ sơ số (Dossier Studio, khung đọc) | Có         | Bắt buộc       | Bản online không có giấy: **mọi tài liệu của case phải có bản số**. Cần rà case #000                                    |
| Tìm từ khóa trong hồ sơ                  | Có         | Bắt buộc       | `dossier-canvas/toolbar.tsx`                                                                                            |
| Bảng điều tra (canvas), ghim manh mối    | Có         | Bắt buộc       | Desktop đã gộp về canvas workspace. Chưa kiểm trên điện thoại thật                                                      |
| Sổ tay ghi chú                           | Có         | Bắt buộc       | Nút sổ tay trên toolbar canvas                                                                                          |
| Điện thoại nạn nhân giả lập              | Có         | Bắt buộc       | [`phone_engine.md`](../architecture/phone_engine.md)                                                                    |
| Khám xét hiện trường 360°                | Có         | Nên có         | Hotspot đặt ở `/studio/scene-360`                                                                                       |
| Bản đồ                                   | Một phần   | Để sau         | Bản đồ thế giới chưa nạp vào `map_vectors` (ROADMAP #9)                                                                 |
| Checkpoint chấm ở server                 | Có         | Bắt buộc       | API không gửi đáp án về client                                                                                          |
| Gợi ý 3 cấp                              | Có         | Bắt buộc       | `checkpoint-hint-section.tsx`, đo bằng `hint_tier`                                                                      |
| Hướng dẫn cách chơi                      | Có         | Bắt buộc       | `gameplay-guide-modal.tsx`. Cần kiểm người mới có hiểu không                                                            |
| Lưu tiến độ chơi một mình                | Một phần   | Bắt buộc       | Lưu ở `localStorage` (~25 key). Đổi máy hoặc xóa trình duyệt là mất. Bản online có tài khoản nên cần lưu theo tài khoản |
| Điểm thám tử, bảng xếp hạng              | Chưa       | Để sau         | Đặc tả ở [`rating_leaderboard.md`](rating_leaderboard.md), chờ chốt (ROADMAP #15)                                       |

### 5.2. Chơi nhóm

| Tính năng                                             | Trạng thái            | Cho bản online | Ghi chú                                                  |
| ----------------------------------------------------- | --------------------- | -------------- | -------------------------------------------------------- |
| Phòng nhóm v3: mã phòng, phòng chờ, phase, quyền Host | Có, đã lên production | Bắt buộc       | Chưa thử 2 điện thoại thật trên production (ROADMAP #14) |
| Live cursor                                           | Chờ                   | Để sau         | ROADMAP #12                                              |
| Gọi thoại trong game                                  | Không làm             | —              | Người chơi dùng Zalo/Discord. Ghi rõ trong hướng dẫn     |

### 5.3. Mua và quyền chơi

| Tính năng                                      | Trạng thái                                 | Cho bản online | Ghi chú                                                                                      |
| ---------------------------------------------- | ------------------------------------------ | -------------- | -------------------------------------------------------------------------------------------- |
| Trang vụ án, thanh toán PayOS                  | Có code                                    | Bắt buộc       | Chưa chạy migration 53, chưa có biến PayOS trên server, chưa có giao dịch thật (ROADMAP #17) |
| Chặn `/play` theo license, trừ lượt phòng nhóm | Có code, cờ `PLAY_GATING_ENABLED` đang tắt | Bắt buộc       | Bật cờ sau khi thử giao dịch thật                                                            |
| Tài khoản                                      | Có                                         | Bắt buộc       |                                                                                              |
| Chơi thử miễn phí phần đầu                     | Có (Giai đoạn 0)                           | Bắt buộc       | Đối thủ trong và ngoài nước đều cho chơi thử phần đầu                                        |

### 5.4. Vận hành

| Tính năng                               | Trạng thái               | Cho bản online | Ghi chú                                                                                                                                                  |
| --------------------------------------- | ------------------------ | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đo hành vi (GA4)                        | Có                       | Bắt buộc       | Đọc hồ sơ, điện thoại, 360°, thử sai, gợi ý ([`analytics_tracking.md`](../ops/analytics_tracking.md)). Cần thêm sự kiện mua hàng và chơi hết Giai đoạn 0 |
| Kênh hỗ trợ khi kẹt hoặc lỗi thanh toán | Chưa                     | Bắt buộc       | Một kênh Zalo hoặc Messenger là đủ                                                                                                                       |
| Tên miền `xplore.vn`                    | Đã đăng ký, chưa trỏ DNS | Bắt buộc       | ROADMAP #11                                                                                                                                              |

---

## 6. Yêu cầu riêng của bản online

Những việc hộp giấy không cần nhưng bản online cần:

1. **Đủ tài liệu số.** Thiếu một tờ thì người chơi online kẹt case, vì không có bản giấy để tra.
2. **Không có phong bì đáp án.** Mọi kết luận do server chấm. Đã có.
3. **Chống lộ đáp án.** Đáp án chỉ ở server (đã có). Còn rủi ro chia sẻ tài khoản; theo [`license_access.md`](license_access.md), chưa giới hạn thiết bị vì xung đột với chơi nhóm.
4. **Tiến độ theo tài khoản.** Người trả tiền mà đổi máy mất tiến độ sẽ phàn nàn. Đây là khoảng trống lớn nhất về tính năng (mục 5.1).
5. **Đọc được trên điện thoại.** Mức ưu tiên phụ thuộc số liệu thiết bị ở mục 3.3.

---

## 7. Mô hình bán

**Đã chốt** ([`license_access.md`](license_access.md)):

- Bán theo case, trả một lần.
- Một license = chơi một mình không giới hạn + N lượt tạo phòng nhóm.

**Chưa chốt:**

| Quyết định            | Phương án                                         | Căn cứ                                          |
| --------------------- | ------------------------------------------------- | ----------------------------------------------- |
| Giá gói chơi một mình | 69–89k ([`business_model.md`](business_model.md)) | UCVN online 125k; DetectiveOS $7,99             |
| Gói cho cả nhóm       | Bán theo phòng, ví dụ 99–129k cho host            | Người trả tiền thực tế là host. Chưa có số liệu |
| Giá ra mắt            | Thấp hơn, có hạn ngày rõ ràng                     | Tránh khách quen với giá thấp                   |
| Số lượt phòng N       | Chưa có                                           | Cần số liệu số phòng mỗi license                |
| Combo nhiều case      | Khi có từ 2 case                                  | DetectiveOS bán trọn bộ 8 case giảm ~44%        |

---

## 8. Nội dung

- **Thời lượng mục tiêu:** cần đo thời gian chơi case #000. Tham chiếu duy nhất có số là DetectiveOS, 1,5–2,5 giờ mỗi case.
- **Tốc độ ra case:** bản online chỉ có lãi khi có kho case. Hiện có 1 case. Trace ra 4 case trong 12 tháng. Cần đo thời gian thật để làm một case bằng Studio.
- **Tone:** "li kì, nhức đầu, cãi nhau vui", không kinh dị nặng.

---

## 9. Chỉ số

| Chỉ số                                         | Nguồn                                  | Hiện trạng                |
| ---------------------------------------------- | -------------------------------------- | ------------------------- |
| Tỉ lệ thiết bị (điện thoại / máy tính)         | GA4                                    | Đã thu được               |
| Bắt đầu và chơi hết Giai đoạn 0                | GA4                                    | Cần thêm sự kiện          |
| Từ chơi hết Giai đoạn 0 sang mua               | GA4 + đơn PayOS                        | Cần thêm sự kiện mua      |
| Tỉ lệ license có tạo phòng, số người mỗi phòng | Bảng `game_rooms`, `room_participants` | Có dữ liệu sau khi bán    |
| Tỉ lệ chơi hết case                            | GA4, phase của phòng                   | Cần định nghĩa "chơi hết" |
| Checkpoint kẹt lâu nhất, số gợi ý đã dùng      | GA4 (`hint_tier`, thử sai)             | Đã thu được               |

Ngưỡng đánh giá và tiêu chí dừng: mục 9 của [`online_market_research.md`](online_market_research.md).

---

## 10. Rủi ro

Chỉ ghi rủi ro có bằng chứng hoặc đã thấy trong code.

| Rủi ro                             | Bằng chứng                                                          | Hướng xử lý                                                                  |
| ---------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Kẹt và bỏ game                     | Review game trinh thám phàn nàn gợi ý vô dụng, manh mối không logic | Gợi ý 3 cấp; đo checkpoint kẹt lâu nhất                                      |
| Web/QR lỗi hoặc không biết bắt đầu | 2% review hộp giấy                                                  | Hướng dẫn chơi; kênh hỗ trợ; thử trên máy thật                               |
| Ảnh AI nhìn "giả"                  | 5–6% review, DesignDAO 14%                                          | Rà ảnh case trước khi bán                                                    |
| Lỗi chính tả, dữ liệu không khớp   | 2–5% review                                                         | Chạy Linter Studio; dữ liệu `cp-000-0`, `cp-000-2b` đang lệch (TECHDEBT #20) |
| Mất tiến độ khi đổi máy            | Tiến độ chơi một mình lưu ở `localStorage`                          | Lưu theo tài khoản (mục 6)                                                   |

---

## 11. Thứ tự làm

1. **Sẵn sàng bán:**
   - Chạy migration 53, cấu hình PayOS, thử 1 giao dịch thật, bật `PLAY_GATING_ENABLED`.
   - Rà đủ tài liệu số của case #000.
   - Sửa dữ liệu `cp-000-0`, `cp-000-2b`.
   - Thử trọn case trên điện thoại thật, cả chơi một mình và phòng nhóm.
   - Trỏ DNS `xplore.vn`.
   - Mở kênh hỗ trợ.
   - Thêm sự kiện đo Giai đoạn 0 và mua hàng.
2. **Mở bán có giới hạn** theo kế hoạch ở mục 10 của [`online_market_research.md`](online_market_research.md).
3. **Lưu tiến độ theo tài khoản**, nếu số liệu cho thấy người chơi chơi nhiều lần hoặc trên nhiều máy.
4. **Case thứ hai** và gói combo, nếu bài kiểm chứng đạt tiêu chí.

---

## 12. Quyết định cần chủ dự án chốt

1. Giá gói chơi một mình, gói nhóm, giá ra mắt (mục 7).
2. Số lượt phòng N mỗi license.
3. Có làm lưu tiến độ theo tài khoản trước khi mở bán không.
4. Ngưỡng tiêu chí dừng (mục 9 của [`online_market_research.md`](online_market_research.md)).
