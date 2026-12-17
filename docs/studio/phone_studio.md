# 20. Phone Studio & Dynamic Phone Engine Architecture

> **Phạm vi:** Module quản trị `/studio/phone` cho phép biên tập thiết bị tang vật điện thoại (chassis iPhone/Android, lock screen, status bar, wallpaper), launcher 15 ứng dụng và toàn bộ chứng cứ số (tin nhắn, cuộc gọi ghi âm, danh bạ, ảnh thư viện, ghi chú, sao kê ngân hàng, lịch sử duyệt web) lưu trữ trực tiếp trên Supabase.
>
> **Trạng thái:** Runtime đọc 100% từ Supabase qua `/api/phone-data/*`. Fallback Google Sheets đã gỡ.

---

## 1. Bối cảnh & Lý do thay thế Google Sheets

Trước đây, toàn bộ dữ liệu ứng dụng điện thoại được quản lý qua Google Sheets tab `phone`:

- Dữ liệu bị giới hạn bởi bảng tính 2 chiều, khó quản lý media (ảnh, audio ghi âm, file đính kèm).
- Cấu hình thiết bị (chassis iPhone 6s Plus, hình nền, màn hình khóa, passcode) bị hardcode trong mã nguồn TypeScript (`components/phone-engine/chassis/*`).
- 15 ứng dụng trên màn hình chính (`home-screen.tsx`) bị cố định, không thể tùy biến layout hay thêm/bớt app theo từng vụ án.
- Không thể nhân bản điện thoại khi clone vụ án mới.

**Phone Studio** giải quyết triệt để:

- Lưu trữ toàn bộ dữ liệu trong các bảng Supabase chuyên biệt theo `case_slug`.
- Cấu hình thiết bị linh hoạt qua JSONB `case_characters.device` của nạn nhân.
- Giao diện WYSIWYG 3 cột trực quan: sửa form bên trái, xem mô phỏng iPhone live bên phải.
- Nhân bản tự động 1-click qua `duplicateCase()`.

---

## 2. Nguồn dữ liệu Runtime (Dual-Source Architecture)

Hệ thống áp dụng cơ chế chuyển dịch an toàn, không làm gián đoạn Case #000:

```
[Phone Component / App]
       │
       ▼
usePhoneData(tab, caseId)
       │
       └─► Gọi /api/phone-data/[tab]?caseId=[caseId] (Supabase) ──► runtime render
```

### Các Endpoint API:

- `GET /api/phone-data/apps?caseId=<slug>`: Danh sách app launcher sắp xếp theo `is_dock`, `slot_index`.
- `GET /api/phone-data/[tab]?caseId=<slug>`: Trả dữ liệu `contacts | calls | messages | photos | notes | bank | browser`.
- Header: `cache: no-store`, `dynamic = 'force-dynamic'`.

---

## 3. Cấu trúc Database Supabase

### 3.1. Danh mục bảng:

1. `case_phone_apps`: Cấu hình 15 ứng dụng launcher (tên, icon, dock, locked, checkpoint_id).
2. `phone_contacts`: Danh bạ điện thoại, avatar, phân loại, cờ nghi vấn (`is_suspicious`).
3. `phone_calls`: Lịch sử cuộc gọi (đến/đi/nhỡ), file audio ghi âm thoại (`audio_url`).
4. `phone_messages`: Tin nhắn SMS / Chat iMessage theo thread (`thread_key`), file đính kèm ảnh/âm thanh.
5. `phone_photos`: Album ảnh thư viện, EXIF JSON (tọa độ, thiết bị), cờ bằng chứng (`is_evidence`).
6. `phone_notes`: Ứng dụng ghi chú, cờ ghim (`is_pinned`), nội dung (`body`).
7. `phone_bank_transactions`: Sao kê ngân hàng, loại giao dịch (`in`/`out`), số tiền, đối tác.
8. `phone_browser_history`: Lịch sử duyệt web Safari, URL, thời gian truy cập.

Các cột manh mối (`is_clue`, `is_key_clue`, `clue_title`, `clue_analysis`) đã bỏ khỏi Studio và ứng dụng điện thoại; migration `db/schema/58_drop_phone_clue_columns.sql` xóa chúng khỏi DB.

### 3.2. Cấu hình thiết bị trong `case_characters.device`:

```json
{
  "chassis": "iphone_classic",
  "wallpaper_url": "<URL ảnh tải lên Supabase Storage, folder wallpapers>",
  "status_bar": {
    "time": "21:30",
    "battery": 15,
    "service_text": "Không có Dịch vụ"
  },
  "lock_screen": {
    "time": "21:30",
    "date": "Thứ Bảy, 23 tháng 7"
  },
  "settings_info": {
    "owner": "Nguyễn Văn Khang",
    "model": "iPhone 6s Plus (64GB)",
    "imei": "356984110294812",
    "battery": "18%"
  }
}
```

### 3.3. Quy chuẩn Khung máy (7 Presets) & Giới hạn Viewport Display

- **7 Presets iPhone chuẩn hóa**: `iphone_se` (375×667), `iphone_8_plus` (414×736), `iphone_classic` (415×768), `iphone_12_mini` (375×812), `iphone_13` (390×844), `iphone_15` (393×852), `iphone_15_pro_max` (430×932). Preset `android_vintage` tạm ẩn do chưa có renderer native.
- **Giới hạn Viewport Logic**:
  - Toàn bộ app bên trong màn hình chạy trên khung logic 375×600 để đảm bảo 15 ứng dụng không bị vỡ layout.
  - Khi hiển thị trên các màn hình dài (812px – 932px), khung viền và background mở rộng tràn màn hình (`h-full`); Status Bar neo đỉnh và Home Indicator / Touch ID neo đáy, nội dung bên trong tự co giãn theo tỷ lệ tương ứng.
  - Khung máy sử dụng `ResizeObserver` để tự động clamp scale theo kích thước container (hỗ trợ split-pane responsive).

---

## 4. Kiến trúc Studio WYSIWYG (`/studio/phone`)

Giao diện quản trị 3 cột tại `app/(admin)/studio/phone/`:

1. **Cột 1 — Case Picker & Stats Bar**:
   - Chọn vụ án cần biên soạn.
   - Hiển thị thống kê tổng số chứng cứ số, tin nhắn, cuộc gọi, ảnh.

2. **Cột 2 — Editor Tabs chuyên biệt**:
   - **Thiết bị**: các phần có tiêu đề và đường ngăn mảnh (Máy & hình nền, Thanh trạng thái & màn khóa, Thông tin trong Cài đặt, Ứng dụng): chọn mẫu máy (tên ngắn), nút hình nền (tải lên / bỏ, không có ảnh mặc định), giờ, pin, nhà mạng, ngày màn khóa, các dòng thông tin trong Cài đặt. Không còn ô Label/Description. Không có mã mở khóa: màn khóa mở bằng chạm, không lưu passcode (migration 50).
   - **Ứng dụng** (nằm trong tab Thiết bị, dưới phần máy): hai cột Màn hình chính / Dock. Mỗi dòng: icon (bấm để tải icon mới), tên. Studio không còn chỉnh khóa app (`is_locked`, `unlock_checkpoint_id`); app đã khóa từ trước vẫn giữ trạng thái trong DB. Rê chuột hiện nút lên/xuống, chuyển Dock, gỡ app. Thêm app bằng ô "Thêm app…" (chỉ liệt kê loại chưa có). Không còn nút tạo 15 app mặc định.
   - **Tin nhắn**: Danh sách hội thoại tự xếp theo tin mới nhất (giống điện thoại, `lib/phone/message-time.ts`) và hiện giờ tin cuối. Mỗi dòng: giờ, Gửi/Nhận, nội dung, loại Chữ/Ảnh/Âm thanh (ảnh/âm thanh: tải lên hoặc dán URL). Kéo tay nắm để đổi thứ tự, nút + giữa hai dòng để chèn, Ctrl+Z / Ctrl+Y để hoàn tác. Tên người gửi tự lấy theo vai trò và tên hội thoại. Bấm hội thoại thì điện thoại mở đúng hội thoại đó; bản nháp chưa lưu hiện ngay trên điện thoại (`PhoneDataOverrideContext`).
     - **Giờ để trống** = cùng giờ tin phía trên. Trên điện thoại, giờ chung của cả cụm chỉ hiện một lần, dưới tin cuối cụm (cụm kết thúc ở tin ngay trước tin có giờ mới). Ô trống hiện mờ giờ thừa hưởng (`↳ 14:30`); dòng không có giờ nào phía trên báo "Thiếu giờ". Giờ đọc được: `20:15`, `22/07 21:17`, `22/07/2016 20:30` (bỏ qua năm khi sắp xếp).
     - Xóa hội thoại là xóa hẳn các dòng trong `phone_messages`, không có thùng rác.
   - **Cuộc gọi**: Form thêm ở trên cùng: tên, số, loại Nhỡ/Đến/Đi, giờ, thời lượng (ẩn khi gọi nhỡ), ghi âm (tùy chọn). Không còn trường manh mối. `call_type` lưu `INCOMING` / `OUTGOING` / `INCOMING_MISSED`; đọc qua `normalizeCallType` (`lib/phone/call-type.ts`).
   - **Ảnh**: chỉ thêm bằng nút "Nhập ảnh vào điện thoại" (tải file lên Supabase Storage, chọn được nhiều ảnh). Không còn ô dán URL. Sửa ảnh: đổi tiêu đề, mô tả, ngày, địa điểm, hoặc "Đổi ảnh" (tải file mới).
   - **Sửa mục đã có**: Cuộc gọi, Danh bạ, Ảnh, Ghi chú, Ngân hàng, Safari đều có nút bút chì: nạp mục lên form, bấm "Lưu" để ghi đè, "Hủy sửa" để quay về thêm mới.
   - **Danh bạ**: Form thêm ở trên cùng: họ tên, tên lưu trên máy, số, nhóm, ghi chú. Liên hệ có tên luôn là đã lưu (`is_saved = true`); không còn avatar, cờ nghi vấn, điền nhanh từ hồ sơ.
   - **Thư viện Ảnh**: Upload hàng loạt ảnh vào bucket `phone-assets`, gắn cờ chứng cứ phá án.
   - **Notes / LRPBANK / Safari**: mỗi mục một tab riêng trên sidebar. LRPBANK (tên ngân hàng trong ứng dụng `banking`): thêm, sửa (bút chì ở từng giao dịch), xóa giao dịch.

3. **Cột 3 — PhoneSimulator Live Preview**:
   - Khung điện thoại tương tác 100% thời gian thực.
   - Thử nghiệm mở app, đọc tin nhắn, duyệt ảnh ngay trong trình duyệt admin.

---

## 5. Quy trình Nhân bản Vụ án (Deep Clone)

Hàm `duplicatePhoneData(sourceSlug, targetSlug)` trong `lib/actions/phone-actions.ts` được tích hợp trực tiếp vào `duplicateCase()`:

- Sao chép toàn bộ danh mục ứng dụng `case_phone_apps`.
- Sao chép toàn bộ tin nhắn, cuộc gọi, danh bạ, ảnh, ghi chú, giao dịch và lịch sử duyệt web.
- Tự động cấp ID mới cho mọi bản ghi, gán khóa ngoại `case_slug = targetSlug`.

---

## 6. Storage Bucket & Quản lý Asset

- Bucket: `phone-assets` (public read, authenticated/admin write).
- Phân thư mục theo vụ án: `phone-assets/<case_slug>/<folder>/<filename>`.
- Client upload trực tiếp qua Server Action `uploadPhoneAsset(formData)` với kiểm tra MIME type và kích thước an toàn.

---

## 7. Kiểm thử Tự động E2E & Xác thực Admin

- **Playwright Setup Project (`auth.setup.ts`)**: Lưu `storageState` admin vào `e2e/.auth/admin.json` trước khi chạy các spec admin. Nếu thiếu biến môi trường `E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD`, ghi storageState rỗng và dùng `test.skip` để không làm fail test suite.
- **P28 — Runtime Case #000 (`e2e/phone-runtime.spec.ts`)**: Mở điện thoại nạn nhân, xác minh 15 ứng dụng hiển thị đầy đủ và ứng dụng Tin nhắn hiển thị ít nhất 1 thread hội thoại.
- **P29 — Deep Clone & Custom App (`e2e/phone-case-create.spec.ts`)**: Kiểm tra khả năng tạo vụ án mới, thêm ứng dụng launcher tùy biến và hiển thị tức thì trên Phone Simulator preview.
