# 🖼️ DANH MỤC QUY HOẠCH TÀI NGUYÊN HÌNH ẢNH (ASSET CATALOG)

> **Phạm vi:** Tài liệu mô tả chi tiết toàn bộ cấu trúc quy hoạch tài nguyên hình ảnh (`/public/brand/`, `/public/images/`), mục đích sử dụng, vị trí hiển thị trên giao diện người chơi và các quy chuẩn kỹ thuật.

---

## 🏛️ 1. Cấu Trúc Tổng Quan Thư Mục Public

Toàn bộ tài nguyên phục vụ client runtime được quy hoạch thành các phân khu rõ ràng:

```
public/
├── brand/                          # Nhận diện thương hiệu, Logo & Icons
├── documents/                      # File PDF xuất bản từ Google Docs (case_000/...)
├── fonts/                          # Font viết tay phục vụ render nhãn sticky note
├── images/
│   ├── backgrounds/                # Hình nền bàn điều tra, wallpaper corkboard
│   ├── cases/                      # Ảnh phục vụ án (hiện trường, polaroid, clue notes)
│   │   └── case_000/
│   ├── hero/                       # Asset khung bàn điều tra interactive ở Hero
│   ├── landing/                    # Ảnh minh họa thẻ án, bìa báo trên Landing Page
│   ├── phone/                      # Tài nguyên giao diện điện thoại dùng chung (icons/)
│   │   └── icons/
│   └── pins/                       # Ghim các màu (pin-blue, pin-red, pin-brass...)
├── models/                         # Mô hình 3D (.glb) phục vụ phòng điều tra 3D
├── textures/                       # Textures giấy kraft
└── audio/                          # Âm thanh hiệu ứng & Voice thoại
```

---

## 🎨 2. Phân Hệ Nhận Diện Thương Hiệu (`/public/brand/`)

| Tên File                      | Mục Đích Sử Dụng                            | Vị Trí Hiển Thị Trong Code / UI       |
| :---------------------------- | :------------------------------------------ | :------------------------------------ |
| `logo-dark.png`               | Logo ngang XPLORE, chữ xám cho nền tối      | Navbar, footer, Component `BrandMark` |
| `logo-light.png`              | Logo ngang XPLORE, chữ đen cho nền sáng     | Trang `/brand` (chế độ nền sáng)      |
| `mark-dark.png`               | Biểu tượng X kính lúp cho nền tối (512x512) | `BrandMark variant="favicon"`, `/brand` |
| `mark-light.png`              | Biểu tượng X kính lúp cho nền sáng (512x512)| Trang `/brand` (chế độ nền sáng)      |
| `favicon-dark.png`            | Favicon tab khi trình duyệt ở chế độ tối (64x64) | `app/layout.tsx` (`media: dark`)  |
| `favicon-light.png`           | Favicon tab khi trình duyệt ở chế độ sáng (64x64)| `app/layout.tsx` (`media: light`) |
| `apple-icon.png`              | Icon iOS / iPadOS, nền đặc #0a0a0d (180x180)| `app/layout.tsx` (`icons.apple`)      |
| `logo_x_layer.png`            | Lớp chữ X vàng (980x250) cho motion logo    | `LandingLogoMotion`                   |
| `logo_letters_layer.png`      | Lớp chữ P L R E (980x250) cho motion logo   | `LandingLogoMotion`                   |
| `/favicon.ico` (thư mục `public/`) | Favicon dự phòng 16/32/48 cho trình duyệt cũ, crawler | Request mặc định `/favicon.ico` |

> File gốc từ thiết kế (4 ảnh 1920x1080 nền trong suốt) lưu tại `docs/design/brand/logo-xplore.zip`: `2.png` logo nền tối, `4.png` logo nền sáng, `3.png` biểu tượng nền tối, `5.png` biểu tượng nền sáng. Không đặt file `icon.png`, `apple-icon.png`, `favicon.ico` trong `app/`: quy ước file của Next.js sẽ ghi đè `metadata.icons`.

---

## 🌐 3. Phân Hệ Landing Page & Trưng Bày Vụ Án (`/public/images/landing/`)

| Tên File                   | Mục Đích Sử Dụng                          | Vị Trí Hiển Thị Trong Code / UI                 |
| :------------------------- | :---------------------------------------- | :---------------------------------------------- |
| `xplore_case_9.png`        | Poster thẻ án "Bóng Ma Cầu Cảng Số 9"     | Danh mục vụ án (`app/cases`), Showcase Landing  |
| `xplore_case_north.png`    | Poster thẻ án "Mật Mã Cảng Bắc"           | Danh mục vụ án (`app/cases`), Showcase Landing  |
| `suspect_marsh.png`        | Ảnh thẻ nghi phạm Marsh (Vụ xí nghiệp ĐS) | Danh mục vụ án (`app/cases`), Showcase Landing  |
| `newspaper_clipping.webp`  | Mẩu báo cũ điều tra xé dán cổ điển        | Section thế giới ngầm (`WorldArchiveSection`)   |
| `victim_thomas.png`        | Ảnh thẻ nạn nhân Thomas                   | Poster demo vụ án                               |
| `means_evidence.png`       | Minh họa yếu tố "Công Cụ Gây Án"          | Showcase luật chơi (`GameRulesShowcase`)        |
| `motive_evidence.png`      | Minh họa yếu tố "Động Cơ"                 | Showcase luật chơi (`GameRulesShowcase`)        |
| `opportunity_evidence.png` | Minh họa yếu tố "Thời Cơ & Ngoại Phạm"    | Showcase luật chơi (`GameRulesShowcase`)        |
| `xplore_game_box.png`      | Ảnh hộp game vật lý bản đặc biệt          | Thuyết minh sản phẩm (`LandingFeaturesSection`) |

---

## 🕹️ 4. Phân Hệ Bàn Điều Tra Interactive & Hero (`/public/images/hero/`)

| Tên File                   | Mục Đích Sử Dụng                          | Vị Trí Hiển Thị Trong Code / UI         |
| :------------------------- | :---------------------------------------- | :-------------------------------------- |
| `evidence-board-frame.png` | Khung viền gỗ/kính bàn điều tra tương tác | Canvas bàn điều tra (`HeroInteractive`) |
| `evidence-board-bg.png`    | Hình nền bảng án Vận Đơn Bất Thường       | Bảng điều tra Case #01                  |
| `evidence-board-bg2.jpg`   | Hình nền bảng án Phòng Thí Nghiệm         | Bảng điều tra Case #02                  |
| `evidence-board-bg3.jpg`   | Hình nền bảng án Dấu Vết Số               | Bảng điều tra Case #03                  |

---

## 🪵 5. Phân Hệ Hình Nền & Không Gian Điều Tra (`/public/images/backgrounds/`)

| Tên File                                | Mục Đích Sử Dụng                                   | Vị Trí Hiển Thị Trong Code / UI                                |
| :-------------------------------------- | :------------------------------------------------- | :------------------------------------------------------------- |
| `corkboard_vertical_empty.jpg`          | Mặt bảng gỗ bần dọc trống để cắm ghim              | Bảng ghim án Boardgame (`/play/case_000/box`)                  |
| `crime_scene_outline_bg.jpg`            | Hình nền hiện trường kẻ vệt phấn                   | Background màn hình phân tích hiện trường                      |
| `mobile_evidence_board_bg.jpg`          | Hình nền tối ưu cho giao diện di động              | Bảng điều tra Mobile View                                      |
| `ios7_wallpaper.jpg`                    | Hình nền màn hình khóa điện thoại tang vật         | Trình giả lập iPhone (`components/investigation/iphone`)       |
| `detective_desk_ambient_vertical.jpg`   | Bàn điều tra góc dọc với ánh sáng đèn chụp ambient | Thử nghiệm bảng án khổ dọc (`app/(investigation)/board-stage`) |
| `pure_cork_texture_vertical.jpg`        | Texture gỗ bần nguyên chất liền mạch khổ dọc       | Thử nghiệm bảng án khổ dọc (`app/(investigation)/board-stage`) |
| `vintage_framed_corkboard_vertical.jpg` | Khung bảng gỗ bần viền gỗ vintage cổ điển khổ dọc  | Thử nghiệm bảng án khổ dọc (`app/(investigation)/board-stage`) |

---

## 📜 5.1. Phân Hệ Texture Giấy Kraft (`/public/textures/`)

| Tên File                         | Mục Đích Sử Dụng                           | Vị Trí Hiển Thị Trong Code / UI                   |
| :------------------------------- | :----------------------------------------- | :------------------------------------------------ |
| `kraft_paper_texture_large.webp` | Texture giấy kraft 4K lặp phủ bìa hồ sơ án | Modal kích hoạt chuyên án (`case-activation.tsx`) |
| `kraft_paper_texture.webp`       | Texture giấy kraft kích thước thường       | Dự phòng phủ nền giấy bìa nâu                     |

---

## 📌 6. Phân Hệ Ghim Án Màu (`/public/images/pins/`)

Hệ thống ghim cắm bảng phân loại theo màu sắc nghiệp vụ (mỗi màu có 1 bản thẳng và 1 bản lật góc `flipped`):

- `pin-red.png` / `pin-red-flipped.png`: Ghim đỏ — Điểm chí mạng, thủ phạm, kết luận điều tra.
- `pin-blue.png` / `pin-blue-flipped.png`: Ghim xanh dương — Manh mối pháp y, trích xuất dữ liệu.
- `pin-yellow.png` / `pin-yellow-flipped.png`: Ghim vàng — Lời khai nhân chứng, ghi chú nghi vấn.
- `pin-green.png` / `pin-green-flipped.png`: Ghim xanh lá — Bằng chứng ngoại phạm đã xác thực.
- `pin-brass.png` / `pin-brass-flipped.png`: Ghim đồng cổ điển — Vật chứng vật lý tại hiện trường.
- `pin-cyan.png`, `pin-dark.png`, `pin-orange.png`, `pin-purple.png`, `pin-silver.png`: Phân loại mở rộng.

---

## 🕵️ 7. Phân Hệ Vụ Án #000: TRỐN TÌM (`/public/images/cases/case_000/`)

### 7.1. Ảnh Thẻ Nhân Vật, Avatar Placeholder & Dynamic Canvas Composite

- **`/public/images/avatar_placeholder.svg`**: Hình bóng avatar điều tra trung tính chuẩn, hiển thị mặc định cho mọi nghi phạm và nhân chứng khi chưa có ảnh chân dung trong Studio.
- **`/public/images/evidence-placeholder.svg`**: Ảnh tạm "Chưa có ảnh" (`EVIDENCE_PHOTO_PLACEHOLDER` trong `lib/cases/placeholders.ts`), hiện thay cho vật chứng loại ảnh chưa có tệp trong khay hồ sơ, khung xem chi tiết, trình xem PDF và bàn điều tra. Dossier Studio đánh dấu các vật chứng này ("N chưa có tệp").
- **Loại bỏ ảnh tĩnh `pinned_photos_with_tape/`**: Toàn bộ các ảnh PNG ghép sẵn băng dính giấy tĩnh trước đây (`pinned_tape_khang.png`, `pinned_tape_vu.png`...) đã được gỡ bỏ khỏi `public/` để tối ưu dung lượng và chuyển sang kiến trúc **Dynamic Card Composite**.
- **Cơ chế Dựng Thẻ Động (`card-composite.ts`)**: Trình duyệt nạp ảnh chân dung từ Supabase Storage / `public/`, tự động ghép khung Polaroid và vẽ băng dính giấy răng cưa trên Canvas bộ nhớ (Offscreen Canvas 60 FPS), đảm bảo nội dung luôn đồng bộ với dữ liệu bảng tính mà không cần re-build code.

### 7.2. Giấy Ghi Chú Nghiệp Vụ (Dynamic HTML5 Canvas Rendering)

Toàn bộ giấy note ghi chú nghiệp vụ trên bảng điều tra hiện được vẽ động hoàn toàn bằng HTML5 Canvas (`render-scene.ts`) với typography chân thực, đổ bóng 2 lớp xúc giác và hỗ trợ 4 màu (`yellow`, `white`, `blue`, `red`). Các file PNG cố định cũ (`public/images/cases/case_000/clue_notes/` và `public/images/board/notes/`) đã được dọn sạch khỏi `public/` để giảm dung lượng bundle và tránh hardcode kịch bản.

### 7.3. Ảnh Hiện Trường & Manh Mối Chi Tiết

- `crime_scene.png`: Toàn cảnh 2D hiện trường căn phòng khách nhà Khang số 14 Đường Bờ Sông (dùng cho `HeroInteractive` và chế độ 2D khám nghiệm).
- `PANORAMA.webp`: Ảnh toàn cảnh hình cầu equirectangular phục vụ `Scene360Viewer` (chế độ khám xét lại hiện trường 360 WebGL trong `ReinvestigationModal`).
- `PANORAMA.webp`: Bản nén `3072×1715` (0.46MB) của panorama dùng riêng cho hiệu ứng nhìn qua ổ khoá ở landing page (`LandingScene360Showcase`).
- `keyhole_plate_albedo.webp`: Mặt khoá đồng thau `910×1725` (120KB) trích từ ảnh chính diện gốc (`docs/cases/case_000/02_photos/reference/keyhole_front_ref.png`, vùng `left:36, top:4, 364×690`), phóng 2.5× Lanczos, sharpen nhẹ và nén WebP q90. Ảnh có **alpha cut-out theo đúng silhouette đồng thau** (flood-fill nền xám studio + feather 1.6px) để mép mô hình không lộ nền xám. Dùng làm texture bề mặt cho `LandingKeyholeModel` (mô hình 3D ổ khoá ở landing).
- `reinvestigation_crime_scene_prop.png`: Vật thể vật lý khám xét hiện trường (ảnh chụp toàn cảnh phòng khách, dải băng niêm phong cảnh sát vàng đen, thước đo pháp y Forensic Scale và dấu mộc tái khám nghiệm) đặt trên mặt bàn điều tra thay thế tờ note giấy.
- `photo_cheating_sms.jpg`: Ảnh chụp màn hình tin nhắn Khang hẹn hò Thảo Vy.
- `cuong_ve_xe_tung.png`: Cuống vé xe buýt của Tùng lúc 20:15.
- `wardrobe_eyes.jpg`: Tủ gỗ lim 1996 then cài sắt, dùng cho màn `JumpscareEndgame` (khôi phục 2026-11-08 từ lịch sử git, trước đó code trỏ sai `/images/jumpscare/`).
- `choi.jpg`: Ảnh chụp buổi chơi nhóm phá án thực tế.
- `9.webp`, `11.webp`, `14.webp`, `15.webp`, `16.webp`, `17.webp`, `18.webp`: Các ảnh cận cảnh điểm khám xét lại và các góc nhìn phục vụ tạo panorama. Đã tối ưu WebP chất lượng 80.

### 7.4. Ảnh Thiết Bị Tang Vật & Bản Đồ Master

- `poster_c0.webp`: Poster chính thức vụ án #000 Trốn Tìm (thay thế bản PNG 3.48MB bằng WebP 186KB).
- `phone.png` / `victim_phone_node.png`: Ảnh kết xuất thiết bị iPhone tang vật kèm ghim đỏ cắm trên bảng điều tra Canvas (`HeroInteractive` & `MainInvestigationCanvas`). Cho phép click mở trực tiếp `PhoneModal` / trình giả lập iPhone.
- `victim_phone_bag.webp` (`public/images/cases/case_000/`): Ảnh iPhone nạn nhân trong túi zip tang vật, nền trong suốt, cắt sát túi, 600 x 777px, WebP 85 (~50KB). Dùng ở mục "Điện thoại nạn nhân" trên landing (`LandingPhoneShowcase`). Ảnh gốc 1920 x 1080: `docs/cases/case_000/02_photos/victim_phone_bag_source.webp`.
- `phone/*.webp`: Các ảnh nền, lockscreen và homescreen iPhone của nạn nhân đã được chuyển sang định dạng WebP gọn nhẹ.
- `hanoi_master_map.png`: Bản đồ đồ họa toàn thành phố và phân khu cảng Hà Nội kết xuất độ phân giải cao (`2474 x 1732px`) từ Figma Frame `96:9215`. Dùng làm Single Source of Truth cho ứng dụng Maps trong điện thoại, radar theo dõi di chuyển và hệ tọa độ vụ án. Cập nhật tự động qua lệnh `npm run sync:map`.

---

## 📱 8. Phân Hệ Biểu Tượng Ứng Dụng Điện Thoại Dùng Chung (`/public/images/phone/icons/`)

Toàn bộ icon ứng dụng hệ thống trên trình giả lập điện thoại (iOS retro/chính quy) dùng chung cho tất cả các vụ án:

- `phone.png`, `messages.png`, `contacts.png`, `safari.png` (ứng dụng dock cố định).
- `photos.png`, `camera.png`, `notes.png`, `settings.png`, `maps.png` (ứng dụng tiện ích hệ thống).
- `banking.svg`, `flappybird.svg`, `tetris.svg`, `snake.svg`, `game2048.svg`, `minesweeper.svg` (ứng dụng phụ trợ & mini-games).

---

## 📲 8b. Màn chơi mobile bản vật lý (`/public/images/ui/physical/`)

Xuất từ Figma XPLORE › UIUX New bằng `scripts/figma-export-mobile-ui.mjs`. Dùng trong `components/play/physical/` và `components/investigation/physical/` (bật bằng `?ui=new` trên trang `/play/...`).

| Tên File | Mục Đích Sử Dụng |
| :------- | :--------------- |
| `bg-door.webp` | Ảnh nền cánh cửa của màn chơi (1206px, phủ đen 50%) |
| `bg-wall.webp` | Ảnh nền tường hồ sơ của màn vào game, phòng chờ, loading (540px theo ảnh gốc Figma, phủ đen 65%) |
| `badge-1.svg`, `badge-2.svg`, `badge-3.svg` | Thẻ số trên 3 lựa chọn cách chơi |
| `icon-crown.svg`, `icon-share.svg` | Phòng chờ: chủ phòng, chia sẻ link mời |
| `icon-signal.svg`, `icon-call-answer.svg`, `icon-phone-call.svg` | Intro: loading, nút nghe máy, nhãn người báo án |
| `suspect-board.webp` | Bảng nghi phạm Case #000 (tab Nghi phạm) |
| `icon-people.svg`, `icon-bell.svg`, `icon-settings.svg` | Header: số người, thông báo, cài đặt |
| `icon-phone.svg`, `icon-360.svg`, `icon-suspects.svg` | Tab dưới: Điện thoại, Hiện trường, Nghi phạm |
| `icon-question.svg` | Dấu hỏi vàng trong popup câu hỏi |
| `icon-replay.svg`, `icon-sound.svg`, `icon-home.svg`, `icon-leave.svg`, `icon-feedback.svg` | Menu cài đặt (`icon-feedback` chưa dùng) |

---

## 🗄️ 9. Lưu Trữ Tài Liệu Thiết Kế Nháp (`docs/cases/case_000/02_photos/test_notes_archive/`)

Toàn bộ các file kết xuất thử nghiệm font chữ (`test_Caveat-Bold.png`, `test_Pangolin.png`...) và các bản nháp trung gian đã được **di dời khỏi `public/`** và lưu trữ an toàn tại thư mục tài liệu thiết kế này để tránh gây nặng bộ cài đặt web.
