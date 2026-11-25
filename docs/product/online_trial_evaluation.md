# Đánh giá giai đoạn bán thử bản online

> **Trạng thái:** Khung đánh giá. Ngưỡng để trống, chủ dự án điền **trước** khi mở bán thử.
> **Cập nhật:** 2026-11-25
> **Liên quan:** [`online_product_direction.md`](online_product_direction.md) (lộ trình, giai đoạn 2), [`online_market_research.md`](online_market_research.md), [`../ops/analytics_tracking.md`](../ops/analytics_tracking.md)

---

## 1. Mục đích

Giai đoạn bán thử trả lời một câu hỏi: **người chơi có trả tiền cho bản online không**. Kết quả quyết định có đầu tư tiếp vào online (giai đoạn 3–4 của lộ trình) hay giữ online làm quà kèm hộp giấy.

Ngưỡng phải viết ra trước khi có số liệu. Nếu đặt ngưỡng sau khi đã thấy kết quả, rất dễ chỉnh ngưỡng cho vừa với kết quả.

---

## 2. Thời gian và quy mô

- **Thời gian:** tối thiểu 2 tuần, hoặc đến khi đủ cỡ mẫu bên dưới, tùy cái nào đến sau.
- **Cỡ mẫu tối thiểu trước khi kết luận:** ___ người chơi hết phần miễn phí.
  - Lý do cần cỡ mẫu: với 20 người, chỉ 1 người mua thêm hay bớt đã làm tỉ lệ đổi 5 điểm phần trăm. Gợi ý: không dưới 100 người chơi hết phần miễn phí.
- **Kênh đưa người vào:** ghi lại từng kênh, để tách kết quả theo nguồn.

---

## 3. Chỉ số và ngưỡng

| #   | Câu hỏi                               | Chỉ số                                                  | Ngưỡng đạt           | Cách đo                                                        | Hiện trạng đo                                      |
| --- | ------------------------------------- | ------------------------------------------------------- | -------------------- | -------------------------------------------------------------- | -------------------------------------------------- |
| 1   | Phần miễn phí có cuốn không?          | Người chơi hết phần miễn phí / người bắt đầu            | ≥ ___%               | GA4                                                            | Cần thêm sự kiện bắt đầu và chơi hết phần miễn phí |
| 2   | **Có trả tiền không?** (chỉ số chính) | Người mua / người chơi hết phần miễn phí                | ≥ ___%               | GA4 + đơn PayOS                                                | Cần thêm sự kiện mua hàng                          |
| 3   | Số đơn tuyệt đối                      | Số license bán được trong giai đoạn                     | ≥ ___                | Đơn PayOS                                                      | Có sau khi bật thanh toán                          |
| 4   | Có kéo khách khỏi hộp giấy không?     | Khách định mua hộp chuyển sang online / tổng đơn online | ≤ ___%               | Hỏi khi chốt đơn hộp; câu hỏi "vì sao chọn online" sau khi mua | Làm thủ công                                       |
| 5   | Trải nghiệm có trọn vẹn không?        | Người chơi hết vụ án / người đã mua                     | ≥ ___%               | Phase của phòng, GA4                                           | Cần định nghĩa "chơi hết"                          |
| 6   | Có mốc nào làm người chơi kẹt không?  | Tỉ lệ người chơi kẹt quá 15 phút tại một mốc            | Không mốc nào > ___% | GA4 (thử sai, gợi ý)                                           | Đã thu được                                        |

**Chỉ số theo dõi, không có ngưỡng** (dùng để hiểu khách, không dùng để quyết định):

- Thiết bị: điện thoại / máy tính.
- Tỉ lệ license có tạo phòng nhóm, số người mỗi phòng.
- Số phòng mỗi license (đặc biệt nếu cho tạo phòng không giới hạn).
- Số gợi ý đã dùng mỗi vụ án.

---

## 4. Quyết định sau bán thử

| Kết quả                                  | Quyết định                                                                                                                          |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Đạt chỉ số 2 và 3, chỉ số 4 trong ngưỡng | Sang giai đoạn 3: hoàn thiện (lưu tiến độ theo tài khoản, sửa các mốc hay kẹt), rồi công bố rộng                                    |
| Đạt chỉ số 1 nhưng không đạt 2           | Người chơi thích nhưng không trả tiền. Thử lại một lần với mức giá hoặc cách đóng gói khác, cùng cỡ mẫu. Không đạt lần hai thì dừng |
| Không đạt chỉ số 1                       | Vấn đề nằm ở phần đầu vụ án hoặc cách vào game, không phải giá. Sửa trải nghiệm trước khi bán thử lại                               |
| Chỉ số 4 vượt ngưỡng                     | Bản online đang lấy khách của hộp giấy. Xem lại giá hoặc định vị trước khi công bố rộng                                             |
| Không đạt sau lần thử thứ hai            | Online giữ vai trò quà kèm hộp giấy, không đầu tư thêm vụ án riêng cho online                                                       |

Chỉ số 5 và 6 không quyết định đi tiếp hay dừng, nhưng phải xử lý trước khi công bố rộng.

---

## 5. Việc cần làm trước khi mở bán thử

1. Điền các ngưỡng ___ ở mục 2 và mục 3.
2. Thêm sự kiện đo: bắt đầu phần miễn phí, chơi hết phần miễn phí, mua hàng.
3. Định nghĩa "chơi hết vụ án" (ví dụ: đã nộp kết luận).
4. Chuẩn bị câu hỏi "vì sao chọn online" gửi sau khi mua.
5. Ghi ngày bắt đầu và ngày kết thúc dự kiến vào tài liệu này.

---

## 6. Kết quả

_Điền sau khi kết thúc bán thử: số liệu từng chỉ số, đạt hay không, quyết định đã chọn._
