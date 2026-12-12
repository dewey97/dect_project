# HƯỚNG DẪN KỸ THUẬT HỆ THỐNG (TECHNICAL GUIDE) — DECT PROJECT

> **Phạm vi:** Tài liệu hướng dẫn kỹ thuật toàn diện cho hệ thống web trinh thám điều tra tương tác (Next.js 16 App Router, Supabase, Supabase + Studio CMS, React Flow, 3D Canvas và Docker VPS CI/CD).

---

## 🏗️ 1. Cấu Trúc Mã Nguồn

Cây thư mục, route API và luồng dữ liệu chi tiết: [`codebase_architecture.md`](codebase_architecture.md). Tóm tắt:

- `app/`: route Next.js 16 — `(admin)/studio/*` (Studio), `(investigation)/evidence/*` (gameplay), `api/*` (Route Handler).
- `components/`: `admin/` (UI Studio), `investigation/` (bảng điều tra `board/`, hồ sơ `evidence/`), `phone-engine/`, `public/` (landing), `ui/`.
- `lib/`: `actions/` (Server Action), `checkpoints/` (mô hình + chấm điểm), `progress/`, `cases/`, `hooks/`, `maps/`, `types/`.
- `db/schema/`: migration SQL đánh số. `e2e/`: Playwright. `scripts/ops/`: script vận hành.
- `public/`: asset runtime đã tối ưu. Tư liệu gốc vụ án ở `docs/cases/<case_id>/` (AGENTS.md §5).

---

## 🚀 2. Môi Trường Phát Triển

Chỉ dùng **pnpm** (trộn npm khiến pnpm link lại toàn bộ `node_modules`).

```bash
pnpm install      # cài thư viện
pnpm dev          # dev server cổng 3000
pnpm lint         # tsc --noEmit
pnpm test:e2e     # Playwright, dev server cổng 3101
pnpm build        # build production
```

Biến môi trường: `.env.example`. Chấm điểm checkpoint cần `SUPABASE_SERVICE_ROLE_KEY` (server). Lệnh kiểm tra và ngân sách E2E: [`../process/workflow.md`](../process/workflow.md).

---

## 📑 3. Biên Tập Nội Dung & Tài Liệu PDF

Dữ liệu vụ án nằm trong Supabase và được biên tập qua Studio (`/studio/*`); xem [`authoring_guide.md`](../studio/authoring_guide.md). Google Sheets không còn là CMS.

1. **Biên soạn**: dùng Studio (Cases, Checkpoints, Dossier, Phone, Map).
2. **PDF cũ của case_000** (tùy chọn): `pnpm export:docs-pdf` xuất PDF từ Master Google Doc (ID: `1pJxlZpfCfIbnQ0YGx3mvCUmYTRng7zLyDxJ2EggJkgc`) vào `public/documents/case_000/<phase>/`.
3. **Vụ mới**: tải PDF/ảnh lên qua Dossier Studio (Supabase Storage).
4. **Nhúng PDF & Chuẩn hóa URL (`normalizeDrivePdfUrl`)**:
   - Tài liệu PDF từ Google Drive hoặc thư mục tĩnh `/documents/` được hiển thị qua `<iframe>` với hàm `normalizeDrivePdfUrl()` (`lib/utils/index.ts`).
   - Tự động chuyển đổi link Drive sang dạng `/file/d/{id}/preview` và gắn `#toolbar=0&navpanes=0` cho file local, triệt tiêu thanh công cụ thừa của trình duyệt để tạo trải nghiệm đọc hồ sơ trinh thám liền mạch.

---

## 🌐 4. Quy Ước Bản Địa Hóa Tiếng Việt (Localization Rules)

Để giữ đúng tinh thần **Noir** u tối, kỳ bí và chuẩn ngôn ngữ pháp y / hành chính:

1. **Thuật ngữ kỹ thuật / Pháp y**:
   * *Burner phone* $\rightarrow$ Điện thoại phụ / Điện thoại tang vật
   * *Evidence Locker / Forensics Hub* $\rightarrow$ Hồ sơ tang vật / Không gian pháp y
   * *Chain of Custody* $\rightarrow$ Nhật ký giám sát tang vật
   * *Integrity secured* $\rightarrow$ Toàn vẹn dữ liệu: An toàn
   * *Seizure status* $\rightarrow$ Trạng thái khi thu giữ
   * *Decrypt / Chip-off extraction* $\rightarrow$ Giải mã / Trích xuất phần cứng

2. **Cách xưng hô Trợ lý Điều phối (Minh)**:
   * Minh là điều phối viên từ tổng cục, sắc sảo, nghiêm túc.
   * Xưng hô: **Minh** (hoặc *Tôi*) và gọi người chơi là **Thám tử** (hoặc *Bạn*).

3. **Thông báo hệ điều hành retro**:
   * Sử dụng chữ in hoa kèm dấu gạch dưới (VD: `YÊU_CẦU_MÃ_PIN`, `LỖI_TÍNH_TOÀN_VẸN`, `ĐANG_GIẢI_MÃ_...`).

---

## 🛡️ 5. Nguyên Tắc Trải Nghiệm & Cổng Giao Diện (Zero-Gate Protocol)

* **Zero-Gate Async Blocking**: Tuyệt đối không bọc nút tương tác mở màn (như `[ TRỐN TÌM ]`, nút vào game) vào điều kiện async đang tải. Giao diện phải tương tác được ngay lập tức.
* **Static Fallback cho Dẫn truyện**: Mọi hook dữ liệu động (`useCaseNarratives`, Supabase) phải có sẵn `DEFAULT_NARRATIVES` dự phòng để tránh trắng/đen màn hình khi mất mạng hoặc API chậm.
* **Safe LocalStorage Wrapper**: Mọi thao tác đọc/ghi Storage phải đi qua `lib/investigation/storage.ts` để tránh lỗi khi người chơi duyệt web ở chế độ ẩn danh (Incognito), Safari ITP hoặc Webview nhúng.
* **Mobile Focus Rule**: Không sử dụng `autoFocus` hoặc `.focus()` tự động khi mở Modal/Dialog nhằm tránh bật bàn phím ảo che khuất nội dung trên di động.
* **No Inactive Component State Pollution (Cô lập Side-Effect Modal Khi Đóng)**: Tuyệt đối CẤM các component Modal/Walkthrough/Overlay thực thi reset state toàn cục (như `onStepChange?.(null)`) bên trong `useEffect` khi component đang ở trạng thái đóng (`!isOpen`). Mọi callback giao tiếp giữa canvas và modal con bắt buộc phải ổn định tham chiếu (`useCallback`), tránh truyền inline arrow functions làm kích hoạt effect ma dập tắt state của người dùng.
* **Asset Storage Boundary Rule**: Toàn bộ tư liệu gốc, ảnh tài liệu, moodboard, storyboard, test renders phải lưu tại `docs/cases/<case_id>/`. Thư mục `public/` chỉ chứa tài nguyên runtime production đang hoạt động trực tiếp trên web app. Chi tiết xem tại [`docs/cases/case_000/02_photos/ASSET_CATALOG.md`](../cases/case_000/02_photos/ASSET_CATALOG.md).

---

## 🔒 6. Bảo Mật & Xác Thực Lập Luận (Anti-Spoiler)

* **Chấm điểm chỉ ở server**: `/api/checkpoints` lọc bỏ đáp án trước khi gửi client; bài giải chấm tại `/api/checkpoints/verify`, lập luận AI (`ai_text`) chấm cùng route đó bằng Gemini. Chi tiết: [`codebase_architecture.md`](codebase_architecture.md) mục 4.2.
* **Supabase Row Level Security (RLS)**: Mọi bảng dữ liệu người chơi, phiên lưu trữ và phản hồi được bảo vệ bằng chính sách RLS theo từng `auth.uid()`.
* **Tra cứu cấu trúc CSDL chi tiết**: Xem tại [`docs/architecture/database_schema.md`](database_schema.md) và các file DDL tại `db/schema/`.

---

## 🚀 7. Kiến Trúc Hạ Tầng & CI/CD Deployment

* **Production Server**: Máy chủ VPS (`72.62.199.110`) vận hành độc lập qua Docker Container (`dect_project_app`).
* **Vercel Status**: Đã ngắt kết nối / không sử dụng cho Production.
* **Tự động hóa CI/CD**:
  - `git push origin main` kích hoạt **GitHub Actions**.
  - Pipeline tự động build Docker Image, đẩy lên **GitHub Container Registry (GHCR)** (`ghcr.io/dewey97/dect_project:latest`).
  - SSH vào VPS, kéo image mới và restart container không gián đoạn trong ~10s.
  - Chi tiết quy trình triển khai xem tại [`docs/ops/cicd_deployment.md`](../ops/cicd_deployment.md).
