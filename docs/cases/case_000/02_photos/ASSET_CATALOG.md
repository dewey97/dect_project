# Danh mục tài nguyên `public/` (Asset Catalog)

> **Phạm vi:** mọi file trong `public/`: mục đích và nơi dùng trong code. Rà lại 2026-12-12: chỉ còn file có code hoặc dữ liệu Supabase trỏ tới.
>
> **Luật (AGENTS.md §5):** thêm file vào `public/` thì thêm dòng ở đây. Xóa file chỉ khi tên file không có trong code (`app/`, `components/`, `lib/`, `db/`, `scripts/`) **và** không có trong dữ liệu Supabase (các bảng nội dung vụ án). Đường dẫn ghép động (ghim theo màu, icon màn chơi vật lý, âm thanh khám xét) được tính là đang dùng.

---

## 1. Cây thư mục

```
public/
├── brand/                 Logo, favicon, OG image
├── images/
│   ├── avatar_placeholder.svg, evidence-placeholder.svg
│   ├── backgrounds/       Mặt bảng gỗ bần dọc
│   ├── cases/case_000/    Ảnh runtime của Case #000 (hiện trường, panorama, tủ, túi điện thoại)
│   ├── hero/              Nền bảng điều tra landing + khung bảng, tường hero
│   ├── landing/           Ảnh landing và danh mục vụ án
│   ├── phone/icons/       Icon app điện thoại giả lập (dùng chung mọi vụ)
│   ├── pins/              Ghim màu (đường dẫn ghép theo màu)
│   └── ui/physical/       Màn chơi mobile bản hộp (UI 2.x)
├── audio/                 Nhạc kết + sfx/ (thoại, âm thanh khám xét)
├── textures/              Giấy kraft
├── magnifier.glb          Mô hình kính lúp 3D ở landing
├── phone.png              Ảnh điện thoại tang vật trên bảng điều tra
├── poster_c0.webp         Poster Case #000 (ảnh bìa mặc định)
└── favicon.ico
```

Tư liệu gốc, bản nháp, ảnh tham khảo: `docs/cases/<case_id>/`, không đặt trong `public/`.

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
| `og-image.jpg`                | Ảnh chia sẻ mạng xã hội (OpenGraph)         | Trang `/brand` (tải về)               |
| `/favicon.ico` (thư mục `public/`) | Favicon dự phòng 16/32/48 cho trình duyệt cũ, crawler | Request mặc định `/favicon.ico` |

> File gốc từ thiết kế (4 ảnh 1920x1080 nền trong suốt) lưu tại `docs/design/brand/logo-xplore.zip`: `2.png` logo nền tối, `4.png` logo nền sáng, `3.png` biểu tượng nền tối, `5.png` biểu tượng nền sáng. Không đặt file `icon.png`, `apple-icon.png`, `favicon.ico` trong `app/`: quy ước file của Next.js sẽ ghi đè `metadata.icons`.

---

## 3. Landing và danh mục vụ án (`/public/images/landing/`, `/public/images/hero/`)

| File | Dùng ở |
| :--- | :--- |
| `landing/chalk_outline.png`, `landing/newspaper_clipping.webp` | `world-archive-section.tsx` |
| `landing/means_evidence.png`, `landing/motive_evidence.png`, `landing/opportunity_evidence.png` | `game-rules-showcase.tsx` |
| `landing/poster_classified.png` | Ảnh bìa dự phòng: `case-store.tsx`, `cases-collection-view.tsx` |
| `hero/evidence-board-bg.png`, `evidence-board-bg2.jpg`, `evidence-board-bg3.jpg` | Bảng ghim landing, case demo 01–03 (`renderer/constants.ts`, cách ly gameplay theo AGENTS.md §9) |
| `hero/evidence-board-frame.png` | Khung bảng: `renderer/constants.ts`, `main-investigation-canvas.tsx` |
| `hero/hero_wall_desktop.webp`, `hero/hero_wall_mobile.webp` | `landing-hero-backdrop.tsx`, `components/play/play-ui.tsx` |
| `/magnifier.glb` | `landing-magnifier-model.tsx` |
| `/poster_c0.webp` | Ảnh bìa mặc định: `play-lobby.tsx`, `case-store.tsx`, `cases-collection-view.tsx`, `game-rules-showcase.tsx` |

---

## 4. Bảng điều tra và placeholder

| File | Dùng ở |
| :--- | :--- |
| `images/backgrounds/corkboard_vertical_empty.jpg` | Mặt bảng: `main-investigation-canvas.tsx`, `renderer/constants.ts` |
| `images/pins/pin-<màu>.png`, `pin-<màu>-flipped.png` | `render-scene.ts` ghép tên theo màu ghim: red, blue, yellow, green, brass, cyan, dark, orange, purple, silver |
| `images/avatar_placeholder.svg` | Avatar mặc định: `pin-builder.ts`, `card-composite.ts` |
| `images/evidence-placeholder.svg` | Vật chứng chưa có tệp: `lib/cases/placeholders.ts` |
| `/phone.png` | Ghim điện thoại tang vật: `pin-builder.ts`, `case-store.tsx` |
| `textures/kraft_paper_texture_large.webp` | Bìa hồ sơ: `case-activation.tsx` |

Ghi chú giấy trên bảng vẽ bằng Canvas (`render-scene.ts`), ảnh nhân vật ghép khung Polaroid lúc chạy (`card-composite.ts`); không có PNG ghi chú tĩnh.

---

## 5. Case #000 (`/public/images/cases/case_000/`)

Ảnh vật chứng và hồ sơ của vụ lưu ở Supabase Storage (Dossier Studio), không ở đây.

| File | Dùng ở |
| :--- | :--- |
| `crime_scene.png` | Ảnh hiện trường dự phòng cho ghim (`pin-builder.ts` ghép theo slug vụ), `world-archive-section.tsx` |
| `PANORAMA.webp` | Khám xét lại 360 (`reinvestigation-modal.tsx`, ghép theo slug vụ), `landing-scene-360-showcase.tsx` |
| `11.webp` | Ảnh minh họa trang vụ án (`case-store.tsx`) |
| `wardrobe_eyes.jpg` | `jumpscare-endgame.tsx` |
| `victim_phone_bag.webp` | `landing-phone-showcase.tsx`; ảnh gốc: `docs/cases/case_000/02_photos/victim_phone_bag_source.webp` |
| `map/hanoi_master_map.png` | Sinh bởi `pnpm sync:map` / `scan:map-vector` (`scripts/ops/`); app không nạp ảnh raster (AGENTS.md §14) |

---

## 6. Điện thoại giả lập (`/public/images/phone/icons/`)

Icon mặc định theo loại app trong `home-screen.tsx` (`DEFAULT_APP_ICONS`) và `app/api/phone-data/apps/route.ts`; `resolveAppIcon` đổi đường dẫn cũ `/images/cases/<case>/phone/icons/` sang thư mục này.

- PNG: `phone`, `messages`, `contacts`, `safari`, `photos`, `camera`, `notes`, `settings`, `maps`.
- SVG: `banking`, `flappybird`, `tetris`, `snake`, `game2048`, `minesweeper`.

---

## 7. Âm thanh (`/public/audio/`)

| File | Dùng ở |
| :--- | :--- |
| `hide_and_seek_climax.mp3` | `jumpscare-endgame.tsx` |
| `sfx/voice_khang.mp3`, `sfx/voice_vy.mp3`, `sfx/ha_voicemail_2032_v4.mp3`, `sfx/ha_interrogation_breakdown.mp3` | `lib/investigation/investigation-audio.ts` |
| `sfx/sat_soat.mp3` | `reinvestigation-modal.tsx`, `hotspot-editor.tsx` |
| `sfx/breaking.mp3`, `sfx/sound_tu.mp3`, `sfx/train_sound.mp3` | Âm thanh hotspot trong bảng `reinvestigation_hotspots` (seed `db/schema/41_seed_case_000_hotspots.sql`) |

File âm thanh gốc: `docs/cases/case_000/03_audio/`, `05_reinvestigation/`.

---

## 8. Màn chơi mobile bản hộp (`/public/images/ui/physical/`)

Xuất từ Figma XPLORE › UIUX New bằng `scripts/figma-export-mobile-ui.mjs`. Code ghép tên file từ hằng `ASSET` / `PHYSICAL_ASSET` (`components/play/physical/`, `components/investigation/physical/`).

| File | Mục đích |
| :--- | :--- |
| `bg-door.webp`, `bg-wall.webp` | Nền cánh cửa (màn chơi), nền tường (vào game, phòng chờ, intro) |
| `badge-1.svg`, `badge-2.svg`, `badge-3.svg` | Thẻ số trên 3 lựa chọn cách chơi |
| `icon-crown.svg`, `icon-share.svg` | Phòng chờ: chủ phòng, chia sẻ link mời |
| `icon-signal.svg`, `icon-call-answer.svg`, `icon-phone-call.svg` | Intro: loading, nút nghe máy, nhãn người báo án |
| `suspect-board.webp` | Bảng nghi phạm Case #000 (tab Nghi phạm) |
| `icon-people.svg`, `icon-bell.svg`, `icon-settings.svg` | Header: số người, thông báo, cài đặt |
| `icon-phone.svg`, `icon-360.svg`, `icon-suspects.svg` | Tab dưới: Điện thoại, Hiện trường, Nghi phạm |
| `icon-question.svg` | Dấu hỏi trong popup câu hỏi |
| `icon-replay.svg`, `icon-sound.svg`, `icon-home.svg`, `icon-leave.svg`, `icon-feedback.svg` | Menu cài đặt |

---

## 9. Đã dọn (2026-12-12)

Xóa 47 file và `public/fonts/` (14 TTF thử font, không nơi nào nạp; font chạy thật nạp từ Google Fonts theo AGENTS.md §11): sfx thử (`ceramic_shatter`, `glass_break`, `heartbeat`, `paper_rustle`, `stamp`, `super_slam`, `train_horn*`, `unlock_jingle`, các bản `ha_voicemail_2032` cũ), nền bảng dọc thử nghiệm, texture ổ khóa 3D cũ, ảnh landing demo (Marsh, Thomas, Cảng Số 9, Cảng Bắc, hộp game), 17 icon app không có app tương ứng, `wall.avif`. Cần lại thì lấy từ lịch sử git.

---

## 🗄️ 10. Lưu Trữ Tài Liệu Thiết Kế Nháp (`docs/cases/case_000/02_photos/test_notes_archive/`)

Toàn bộ các file kết xuất thử nghiệm font chữ (`test_Caveat-Bold.png`, `test_Pangolin.png`...) và các bản nháp trung gian đã được **di dời khỏi `public/`** và lưu trữ an toàn tại thư mục tài liệu thiết kế này để tránh gây nặng bộ cài đặt web.
