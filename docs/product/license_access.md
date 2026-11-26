# 🔐 Hệ Thống License & Access Control

> **Trạng thái:** Draft — đang bàn luận, chưa implement  
> **Cập nhật lần cuối:** 2026-10-10  
> **Tài liệu kỹ thuật:** xem `08_license_technical_spec.md`

---

## 1. Tổng Quan Mô Hình

Hai hình thức chơi, phân biệt bởi **nơi tài liệu được lưu trữ**:

|                 | **Board Game**                                  | **Bản Online**                               |
| --------------- | ----------------------------------------------- | -------------------------------------------- |
| Tài liệu ở đâu? | Bản in trong bộ game, đọc bằng tay              | Hiển thị trên màn hình trong app             |
| App làm gì?     | Hỗ trợ gameplay (manh mối, bản đồ, timeline...) | Cung cấp cả gameplay lẫn toàn bộ tài liệu số |
| Kích hoạt       | Quét QR in trong bộ game                        | Mua license, đăng nhập                       |
| Cần account?    | ❌                                              | ✅                                           |

---

## 2. Boardgame

- Người chơi nhận **bộ Boardgame** gồm: tài liệu in, bằng chứng vật lý, QR kích hoạt
- Web app đóng vai trò **công cụ hỗ trợ điều tra** — không thay thế tài liệu in
- Không cần account, không cần mạng

| Vấn đề           | Quyết định                                                                                                                               |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Cần account?     | ❌ Không                                                                                                                                 |
| Cần mạng?        | ❌ Không (khi chơi solo) / Có (khi sync phòng nhóm)                                                                                      |
| Chống share QR?  | ❌ Không cần — share QR chỉ vào app công cụ, tài liệu trên giấy là ổ khóa chính. Share link đóng vai trò phễu bán hàng (upsell mua hộp). |
| Định dạng QR     | Static QR tĩnh in chung toàn bộ hộp (`dect.vn/play/case-000?mode=box`)                                                                   |
| Có expiry?       | ❌ Không hết hạn                                                                                                                         |
| Track lượt chơi? | ❌ Không track được — chấp nhận                                                                                                          |

---

## 3. Bản Online

- Người chơi mua trên web — **không có bộ Boardgame**
- Cung cấp **toàn bộ tài liệu số**: lời khai, hồ sơ, ảnh hiện trường, chứng cứ số
- Bắt buộc có account — 1 license = 1 game, gắn vào account

| Vấn đề                            | Quyết định                              |
| --------------------------------- | --------------------------------------- |
| Account bắt buộc?                 | ✅ Có                                   |
| Giới hạn thiết bị?                | Không áp dụng — xung đột với group play |
| Upgrade từ board game lên online? | Chưa quyết định                         |

---

## 4. So Sánh 2 Hình Thức

|                 | **Board Game**       | **Bản Online**              |
| --------------- | -------------------- | --------------------------- |
| Kích hoạt       | QR trong bộ game     | Mua license trên web        |
| Cần account     | ❌                   | ✅                          |
| Cần mạng        | ❌                   | ✅                          |
| Tài liệu        | Bản in trong bộ game | Tài liệu số trên màn hình   |
| Vai trò của App | Hỗ trợ gameplay      | Gameplay + toàn bộ tài liệu |
| Track lượt chơi | ❌                   | ✅                          |

---

## 5. Group Play — Chơi Theo Nhóm

> **1 license = quyền truy cập solo vĩnh viễn + N lượt tạo phòng nhóm**

```
Mua license case_000
├── Tự chơi: vô hạn lần, không tốn lượt
└── Chơi nhóm: mỗi lần tạo phòng tốn 1 lượt
```

**Flow chơi nhóm:**

```
Host tạo phòng (tốn 1 lượt) → nhận mã phòng → share cho nhóm
Mọi người join bất kỳ lúc, chỉ cần nickname
Bất kỳ ai submit đáp án → Case kết thúc → Phòng đóng
```

| Quy tắc                       | Quyết định                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------------- |
| Host phải online liên tục?    | ❌ Không. Host offline quá 60 giây thì quyền tự chuyển cho thành viên khác             |
| Ai nộp được kết luận?         | ✅ Bất kỳ ai trong phòng, có hộp xác nhận                                              |
| Phòng active cùng lúc/license | Tối đa 1 (bản online, chưa thiết kế lại)                                               |
| Số người tối đa/phòng         | Host đặt khi tạo phòng, không có giới hạn chung                                        |
| Thời gian tối đa 1 phòng      | Không giới hạn. Phòng được lưu lại; không hoạt động 7 ngày thì tạm ngủ và trả mã phòng |

> Cập nhật 2026-11-05: luồng chơi nhóm của **bản hộp** đã chốt trong [`group_play_realtime.md`](../architecture/group_play_realtime.md) (tạo phòng miễn phí, không trừ lượt). Luồng chơi nhóm của **bản online** (trừ `group_credits` hay không) để sau. Thuật ngữ: bước cuối gọi là "kết luận".

> **Đề xuất thay thế (2026-11-26), chưa đổi code:** bỏ hai gói Solo/Party và việc tính lượt. Một license duy nhất cho mỗi vụ án: chơi một mình không giới hạn, tạo phòng nhóm không giới hạn, tối đa ~6 người/phòng. Giá đề xuất 149k, giá ra mắt 99k, người đã mua hộp ~75k. Lý do và rủi ro: mục 9 của [`online_product_direction.md`](online_product_direction.md). Khi chốt cần đổi: bảng `offers` (ẩn `solo`, `party`, `party-upgrade`, thêm 1 gói), bỏ trừ `group_credits` khi tạo phòng, đặt trần `maxPlayers` (code đang cho 1–99), cập nhật trang vụ án. Bảng gói bên dưới là spec code đang chạy.

**Gói bán online (chốt 2026-11-09: chỉ 2 gói, bỏ gói Duo/Nhóm):**

| Gói | SKU | Nội dung | Ai mua được |
| --- | --- | --- | --- |
| **Solo** | `solo` | Tự chơi vĩnh viễn, 0 lượt nhóm | Mọi người |
| **Party** | `party` | Tự chơi vĩnh viễn + 3 lượt mở phòng nhóm | Mọi người |
| **Nâng cấp Party** | `party-upgrade` | Giá chênh lệch Party − Solo, +3 lượt nhóm | Chỉ người đã sở hữu vụ (online hoặc bộ hộp) |

- Quy ước: SKU kết thúc bằng `-upgrade` là gói nâng cấp. `POST /api/checkout` trả `403 upgrade_requires_license` nếu người mua chưa có `licenses.online_at` hoặc `box_activated_at` (`lib/payments/offers.ts`).
- Trang vụ án: người chưa sở hữu thấy 2 thẻ Solo / Party, mỗi thẻ một nút mua; người đã sở hữu thấy "Vào chơi ngay" và thẻ nâng cấp.
- Gói nâng cấp không giới hạn số lần mua: người đã có Party mua thêm vẫn được +3 lượt (đóng vai gói mua thêm lượt).
- Gói "Nhóm" cũ chỉ ẩn (`active = false`), đơn hàng và quyền chơi đã cấp giữ nguyên. Migration: `db/schema/54_offers_solo_party.sql` (chạy sau khi deploy code).

---

## 6. Rủi Ro Vận Hành

> Rủi ro kỹ thuật xem tại `08_license_technical_spec.md`

#### [VUL-01] Chia Sẻ Tài Khoản

```
Ai đó tạo email rác → mua 1 license → share thông tin đăng nhập
→ Nhiều người dùng chung 1 tài khoản, không tốn lượt nhóm
```

- **Rào cản tự nhiên:** Email cá nhân → share = mất quyền kiểm soát tài khoản
- **Quyết định:** Chấp nhận — theo dõi qua đo lường, xử lý thủ công nếu phát hiện bất thường

#### [VUL-02] Bẻ Khóa Ứng Dụng

```
Can thiệp vào app → bỏ qua kiểm tra QR → vào game không cần mua Boardgame
```

- **Tác động:** Thấp — vì không có tài liệu số trong app
- **Quyết định:** Chấp nhận

---

## 7. Chính Sách Hoàn Tiền

**Không hoàn tiền** sau khi đã truy cập nội dung vụ án — thay bằng **bản chơi thử miễn phí** phần đầu để người dùng trải nghiệm trước khi mua.

---

## 8. Quyết Định Còn Mở

- [x] **Hết hạn QR:** Không hết hạn. In 1 mã QR tĩnh vĩnh viễn cho toàn bộ hộp, tài liệu in là ổ khóa bảo vệ thực tế.
- [ ] **Số người tối đa/phòng:** Dự kiến 2 – 6 người.
- [ ] **Thời gian tối đa 1 phòng:** 24 giờ kể từ khi tạo phòng.
- [ ] **Nâng cấp từ Boardgame lên Bản Online:** Người mua Boardgame có được giảm giá khi mua Bản Online không?
- [ ] **Gói mua nhiều vụ án:** 1 license có bao gồm nhiều vụ án cùng lúc không?
