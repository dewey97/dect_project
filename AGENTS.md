# Detective Case System (dect_project) — Workspace Agent Guidelines

> **Dự án: dect_project** — Hệ thống game trinh thám điều tra tương tác, hồ sơ chứng cứ vụ án, dữ liệu trên Supabase và biên tập qua Studio.
> _Kế thừa toàn bộ quy tắc Global từ `D:\code_world\AGENTS.md` (Proposal-First, Code-Doc Sync), trừ phần commit: dự án này dùng mục "Ngoại lệ Git" ngay dưới._

---

## 🔀 0. Ngoại lệ Git (đè lên Global §1 cho riêng dect_project, chốt 2026-12-12)

- **Được tự commit** khi xong trọn một task có ý nghĩa và đã kiểm tra: `pnpm lint` sạch, spec/unit test liên quan pass. Không commit lắt nhắt (từng dòng, typo, file nháp).
- **Chỉ stage file của task mình, ghi rõ từng đường dẫn** (`git add <file>`, `git rm`, `git mv`). Cấm `git add -A`, `git add .`, `git add -A <thư mục>`: nhiều session và chủ dự án sửa song song trong cùng checkout. Trước khi commit: `git status --short`, rồi `git diff --cached --stat` để chắc commit không lẫn file người khác.
- File mình sửa mà session khác cũng đang sửa: không commit file đó, ghi trong báo cáo.
- **Không bao giờ tự `git push`.** Chỉ push khi chủ dự án ra lệnh.
- Message theo Conventional Commits (`feat:`, `fix:`, `refactor:`, `perf:`, `test:`, `docs:`, `chore:`).

---

## 📚 Documentation Map (Bản Đồ Tài Liệu 2 Tầng)

Chỉ mục đầy đủ: [`docs/README.md`](docs/README.md). Trạng thái và việc tiếp theo: [`docs/ROADMAP.md`](docs/ROADMAP.md). Quy trình, lệnh kiểm tra, bài học: [`docs/process/workflow.md`](docs/process/workflow.md).

- **⚙️ Technical Docs**:
  - Kiến trúc codebase (cây thư mục, chấm điểm server, mở bộ hồ sơ): [`docs/architecture/codebase_architecture.md`](docs/architecture/codebase_architecture.md)
  - Hướng dẫn kỹ thuật: [`docs/architecture/technical_guide.md`](docs/architecture/technical_guide.md)
  - Cơ sở dữ liệu: [`docs/architecture/database_schema.md`](docs/architecture/database_schema.md)
  - Chơi nhóm realtime: [`docs/architecture/group_play_realtime.md`](docs/architecture/group_play_realtime.md)
  - Điện thoại giả lập: [`docs/architecture/phone_engine.md`](docs/architecture/phone_engine.md)
  - Bản đồ vector: [`docs/architecture/vector_map_engine.md`](docs/architecture/vector_map_engine.md)
  - Studio: [`docs/studio/authoring_guide.md`](docs/studio/authoring_guide.md), [`checkpoint_studio.md`](docs/studio/checkpoint_studio.md), [`dossier_studio.md`](docs/studio/dossier_studio.md), [`phone_studio.md`](docs/studio/phone_studio.md)
  - Vận hành: [`docs/ops/cicd_deployment.md`](docs/ops/cicd_deployment.md), [`hardening.md`](docs/ops/hardening.md), [`analytics_tracking.md`](docs/ops/analytics_tracking.md)
  - Thiết kế: [`docs/design/design_system.md`](docs/design/design_system.md), [`figma_workflow.md`](docs/design/figma_workflow.md)
  - Nợ kỹ thuật: [`docs/TECHDEBT.md`](docs/TECHDEBT.md)
- **🧠 Domain Docs**:
  - Case #000: [`case_design.md`](docs/cases/case_000/01_design/case_design.md), [`gameplay_design.md`](docs/cases/case_000/01_design/gameplay_design.md), [`reinvestigation_hotspots.md`](docs/cases/case_000/01_design/reinvestigation_hotspots.md), [`FIGMA_HANDOVER_SPEC.md`](docs/cases/case_000/01_design/FIGMA_HANDOVER_SPEC.md), [`ASSET_CATALOG.md`](docs/cases/case_000/02_photos/ASSET_CATALOG.md)
  - Sản phẩm: [`docs/product/`](docs/product/) (license, mô hình kinh doanh, tài chính, xếp hạng)
- **📦 Kế hoạch và lịch sử**: [`docs/plans/`](docs/plans/) (chưa thực hiện), [`docs/history/`](docs/history/) (đã xong, chỉ đọc)

### Ma trận đồng bộ code → tài liệu (bản cụ thể của global §5)

Việc chỉ "done" khi tài liệu ở cột phải khớp code. Chỉ sửa đúng file bị ảnh hưởng, không viết lại cả file.

| Khi code thay đổi                                   | Cập nhật                                                                                                                        |
| :-------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------ |
| Thêm / xóa / đổi thư mục, file lớn                  | Cây thư mục: `docs/architecture/codebase_architecture.md` §1                                                                    |
| Thêm / xóa / đổi quyền Route Handler (`app/api/**`) | Bảng route: `codebase_architecture.md` §2                                                                                       |
| Migration `db/schema/NN_*.sql`, bảng, RLS           | `docs/architecture/database_schema.md`; type ở `lib/types/`                                                                     |
| Kind checkpoint, chấm điểm, `answer_config`         | `codebase_architecture.md` §4, `docs/studio/authoring_guide.md`, `docs/studio/checkpoint_studio.md`; AGENTS.md §13 nếu đổi luật |
| Tiến độ, mở bộ hồ sơ, key `localStorage`            | `codebase_architecture.md` §5                                                                                                   |
| Trường nhập trong Studio                            | Tài liệu Studio tương ứng trong `docs/studio/`                                                                                  |
| Chơi nhóm, điện thoại, bản đồ                       | `group_play_realtime.md`, `phone_engine.md`, `vector_map_engine.md`                                                             |
| Asset trong `public/`                               | `docs/cases/case_000/02_photos/ASSET_CATALOG.md`                                                                                |
| Biến môi trường                                     | `.env.example`, `docs/architecture/technical_guide.md`                                                                          |
| CI/CD, Docker, VPS                                  | `docs/ops/cicd_deployment.md`                                                                                                   |
| Font, màu, token UI                                 | `docs/design/design_system.md`                                                                                                  |
| Bug khó / bài học                                   | Bảng bài học `docs/process/workflow.md` §5.1                                                                                    |
| Nợ kỹ thuật mới hoặc đã trả                         | `docs/TECHDEBT.md` (mã #ID bất biến)                                                                                            |
| Xong một việc trong ROADMAP / plan                  | `docs/ROADMAP.md`; plan xong thì `git mv` từ `docs/plans/` sang `docs/history/` và sửa link                                     |
| Mọi thay đổi người dùng thấy                        | `CHANGELOG.md`                                                                                                                  |

Xóa code: xác nhận bằng đồ thị import từ route entry (`app/**/page|layout|route`), không bằng grep tên; rồi `grep` tên component/file trong `docs/`, `AGENTS.md`, `case_factory/` để gỡ mô tả cũ.

---

## 🕵️ 1. Cấu trúc Kiến trúc & Tính Nhất Quán của Dự Án

Mọi sửa đổi liên quan đến nội dung vụ án phải đảm bảo tính đồng bộ 100% giữa 4 lớp tài liệu:

- **Cốt truyện & Dòng thời gian**: Sự thật vụ án, timeline các nhân vật.
- **Cơ chế giải đố & Checkpoints**: Luồng suy luận, điều kiện mở khóa manh mối trong Checkpoint Studio (bảng `case_checkpoints`).
- **Danh mục tổng thể vật chứng & Master Asset Table**: Đường dẫn tài liệu, mã chứng cứ, ảnh và file thoại.
- **Bộ hồ sơ & tài liệu (Dossier Studio)**: Lý lịch, lời khai, biên bản và vật chứng (bảng `case_dossiers`, `dossier_documents`, `case_evidence`); file PDF/ảnh lưu ở Supabase Storage hoặc `public/documents/<case_id>/`.

---

## 📑 2. Quy Trình Biên Soạn Nội Dung Vụ Án (Studio + Supabase)

Nguồn dữ liệu duy nhất của vụ án là **Supabase**; nơi biên tập duy nhất là **Studio** (`/studio/*`). Google Sheets không còn là CMS.

1. **Thứ tự dựng vụ**: Cases → Checkpoints (nhân vật, checkpoint, bảng điều tra) → Dossier (hồ sơ, vật chứng, hiện trường 360) → Phone → Map. Chi tiết trường nhập ↔ cột DB: [`docs/studio/authoring_guide.md`](docs/studio/authoring_guide.md).
2. **Kiểm tra trước khi xuất bản**: Chơi thử trong Checkpoint Studio, rồi chuyển `cases.status` sang `PUBLISHED`.
3. **Không sửa dữ liệu vụ án bằng SQL tay** trừ khi chủ dự án duyệt (migration có backup).
4. **PDF cũ của case_000**: `npm run export:docs-pdf` vẫn xuất PDF từ Master Google Doc vào `public/documents/case_000/<phase>/` khi cần; vụ mới dùng Dossier Studio.

---

## 🎨 3. Tiêu chuẩn Giao diện Trinh Thám & Thẩm mỹ

- Giao diện phong cách hồ sơ trinh thám cổ điển/tối giản: Sử dụng typography sắc nét, màu sắc tài liệu cũ/chính luận.
- Áp dụng nguyên tắc **`/taste`**: Không lạm dụng hiệu ứng neon sặc sỡ, đảm bảo trải nghiệm đọc hồ sơ chân thực trên cả Mobile và Desktop.
- **Quy tắc Bàn phím & Focus Modal (Mobile UX Rule)**: Tuyệt đối **CẤM** sử dụng thuộc tính `autoFocus` hoặc gọi lệnh `.focus()` tự động khi mở bất kỳ Modal, Dialog, Popup hay Slide-over nào. Bàn phím ảo trên di động chỉ được phép bật lên khi người chơi chủ động chạm ngón tay vào ô nhập liệu (`<input>`, `<textarea>`), tránh che khuất nội dung và giật lag giao diện.

---

## 🚀 4. Kiến trúc Triển khai & CI/CD (VPS Docker & GitHub Actions)

- **Môi trường Production duy nhất**: Máy chủ VPS (`72.62.199.110`) chạy Docker container `dect_project_app`.
- **Ngắt liên kết Vercel (Vercel Disconnected / Paused)**: Dự án **KHÔNG** sử dụng hoặc hậu kiểm Vercel. Sau khi `git push origin main`, Agent không kích hoạt Vercel build inspection mà theo dõi tiến trình GitHub Actions và container trên VPS.
- **Quy trình CI/CD tự động 100%**:
  - `git push origin main` ➔ GitHub Actions build Docker image và đẩy lên GHCR (`ghcr.io/dewey97/dect_project:latest`).
  - GitHub Actions SSH vào VPS, pull image mới và restart container trong vòng ~10 giây.

---

## 📁 5. Quy Tắc Phân Định Ranh Giới Tài Nguyên: `docs/` vs. `public/` (Asset Storage Boundary Rule)

- **`docs/cases/<case_id>/...` (Nơi lưu trữ tư liệu gốc & thiết kế vụ án)**:
  - Toàn bộ ảnh tài liệu gốc, ảnh minh họa biên bản, storyboard, moodboard, ảnh tham khảo điều tra, file âm thanh gốc, bản nháp, test renders (ví dụ: `test_notes_archive/`) **BẮT BUỘC PHẢI ĐƯỢC LƯU TRONG `docs/cases/<case_id>/`**.
  - **Tuyệt đối CẤM** đẩy các tài liệu nghiên cứu, file ảnh nháp hoặc asset thô chưa qua tối ưu vào `public/`.
- **`public/` (Chỉ dành riêng cho Client Production Runtime)**:
  - Thư mục `public/` chỉ chứa các file tĩnh được client app tải trực tiếp khi chạy game (đã tối ưu dung lượng, đặt đúng danh mục: `public/brand/`, `public/images/cases/<case_id>/`, `public/documents/<case_id>/`, `public/audio/`, `public/textures/`; mô hình `.glb` của landing đặt ở gốc `public/`).
  - Mọi asset mới đưa vào `public/` phải có mục đích sử dụng cụ thể trong mã nguồn UI và được đăng ký trong [`docs/cases/case_000/02_photos/ASSET_CATALOG.md`](docs/cases/case_000/02_photos/ASSET_CATALOG.md).

---

## 🌐 6. Nguyên Tắc Trực Tuyến & Bộ Nhớ Đệm (Live-First & Cache Policy — No Static Hardcoded Fallback Rule)

- **Mô hình Trực tuyến (Online-First)**: Hệ thống game hoạt động với giả định người chơi có kết nối internet để nạp vụ án và đồng bộ tiến độ.
- **Tuyệt đối không nhồi nhét Mock/Hardcoded Fallback tĩnh**: Dữ liệu kịch bản, lời khai, dẫn truyện (narratives/epilogues), đáp án và sự kiện do Supabase quản lý 100% (biên tập qua Studio). Không duy trì các mảng text cố định lỗi thời trong code vì sẽ gây lệch pha logic với kịch bản biên soạn của GM.
- **Cơ chế Chống gián đoạn (In-memory & Client Cache)**: Khi đã fetch thành công một lần từ Supabase, dữ liệu được giữ trong memory cache / client state. Trường hợp mạng chập chờn sau khi đã vào game, hệ thống tận dụng cache có sẵn. Nếu chưa có dữ liệu và lỗi mạng, hiển thị trạng thái đang đồng bộ/thử lại thay vì hiển thị kịch bản giả lập cũ.
- **Quy Tắc Chống Màn Hình Đen Khi Render Bất Đồng Bộ (Zero-Black-Screen / Immediate-Transition Rule)**:
  - Khi người chơi ấn các nút bắt đầu / chuyển cảnh (ví dụ: `[ TRỐN TÌM ]`, mở Phase mới, xem Epilogue), giao diện **BẮT BUỘC PHẢI PHẢN HỒI VÀ RENDER NGAY LẬP TỨC** (`activeNarrative` / baseline monologue).
  - **Tuyệt đối CẤM** render `null` hoặc để trống toàn bộ khung nhìn modal khi dữ liệu Supabase đang trong trạng thái nạp ngầm (in-flight fetch) hoặc mạng có độ trễ.
  - Phải luôn có baseline narrative fallback đồng bộ hoặc trạng thái typing tức thì, sau đó dữ liệu Supabase tự động hydrate/cập nhật đè lên khi có dữ liệu mới từ GM.

---

## 🏷️ 7. Quy Chuẩn Tên Thương Hiệu & Quy Ước Tài Liệu (Brand Naming & Minimal Mention Rule)

- **Quy chuẩn tên thương hiệu**: Tên thương hiệu viết liền không bao giờ có dấu gạch nối: **XPLORE** (hoặc `xplore` khi viết thường). **TUYỆT ĐỐI CẤM** dùng `X-PLORE`.
- **Hạn chế nhắc tên trong tài liệu**: Trong các tài liệu kỹ thuật, đặc tả nghiệp vụ (`docs/`), tập trung vào thông số kỹ thuật, logic hệ thống và cơ chế vụ án; không chèn tên thương hiệu tràn lan nếu không cần thiết. Chỉ giữ tên thương hiệu ở một số vị trí định danh cố định (như `AGENTS.md`, metadata layout, component `BrandMark`, bảng nhận diện thương hiệu).

---

## 🧊 8. Quy Tắc 3D & Trình Xem 360 Panorama (No Heavy 3D & Active 360 Policy)

- **Đã xóa phân hệ 3D cũ (2026-11-09)**: thư mục `components/investigation/archive_3d_vault/` (tủ hồ sơ 3D `3d-cabinet`, `file_cabinet_3d`) đã bị xóa vì không còn nơi nào import. Không dựng lại cảnh 3D polygon nặng trong gameplay trừ khi User trực tiếp yêu cầu; cần tham khảo thì xem lịch sử git.
- **Trình xem ảnh 360 Panorama (`Scene360Viewer`) — đang hoạt động**:
  - Component `components/investigation/scene-360-viewer.tsx` (sử dụng Three.js ánh xạ hình cầu Equirectangular Sphere chiếu ảnh `PANORAMA.webp` / `crime_scene_360.jpg`) **ĐÃ ĐƯỢC MỞ KHÓA HOẠT ĐỘNG** phục vụ chế độ Khám xét lại hiện trường tại `ReinvestigationModal`.
  - Đây là giải pháp chiếu ảnh toàn cảnh nhẹ, không phải mô hình dựng 3D polygon. Mọi hiệu chỉnh liên quan đến hotspot 360, camera yaw/pitch được phép thực hiện trên component này.

---

## 🔒 9. Quy Tắc Cách Ly Bảng Landing Page (LDP) vs Bảng Điều Tra Game (Board Separation Rule)

- **Bảng Landing Page (`landing-hero.tsx`) — Cố định & Độc lập**:
  - Bảng ghim trên Landing Page là visual showcase trưng bày cố định (dùng demo các case `case-01`, `case-02`, `case-03` với `evidence-board-bg.png`... hoặc mock tĩnh).
  - Bảng này **CÁCH LY HOÀN TOÀN** khỏi state, tiến trình phá án, modal nghiệp vụ và các node tương tác của gameplay thực tế (`MainInvestigationCanvas`).
  - **Tuyệt đối CẤM** gán nhầm hoặc kết nối logic game, ghim node tang vật động của Case #000 vào bảng Landing Page.
- **Bảng Điều Tra Trong Game (`MainInvestigationCanvas`)**:
  - Là không gian phá án chính thức, nhận dữ liệu động từ Supabase (Studio), local state và checkpoint gameplay.
  - Tang vật thiết bị (như túi đựng điện thoại `victim-phone`) hiển thị dưới dạng vật chứng thực tế độc lập: **tuyệt đối KHÔNG ghim đè thêm ghim pushpin 3D hay nối sợi chỉ đỏ** vào thiết bị tang vật. Node `Mở rộng điều tra` (`c0-pin-phone`) là giấy note nghiệp vụ riêng biệt, không được gán nhầm ảnh túi điện thoại vào node này.

---

## ⚖️ 10. Nguyên Tắc Đồng Bộ Tuyệt Đối Local & Production (Local vs. Prod/Docker Parity Protocol)

Mọi tính năng, trang hoặc thành phần mới phải đảm bảo chạy đồng nhất 100% giữa môi trường phát triển máy cá nhân (**Local Dev trên Windows**) và môi trường máy chủ (**Production trong Docker container Linux trên VPS**):

1. **Khớp Tên File & Thư Mục Tuyệt Đối (Zero Case-Mismatch Rule — Windows vs. Linux)**:
   - Hệ điều hành Windows không phân biệt hoa/thường, nhưng Docker / Alpine Linux phân biệt nghiêm ngặt.
   - **Bắt buộc**: Mọi câu lệnh `import` (component, lib, types) và đường dẫn file tài nguyên trong `public/` (ảnh, icon, font, audio, pdf) phải khớp chính xác từng chữ hoa/thường với tên file thực tế trên ổ đĩa.
2. **An Toàn Khởi Tạo & Render Trình Duyệt (Safe Browser API & SSR/SSG Guard)**:
   - Trong Next.js, `npm run build` trên máy chủ sẽ chạy static prerendering (SSG) cho tất cả các trang.
   - **Tuyệt đối CẤM**: Truy cập trực tiếp các biến trình duyệt toàn cục (`window`, `document`, `localStorage`, `sessionStorage`, `navigator`, `screen`) ở top-level module hoặc trong thân hàm render của Server/Client Components khi chưa mount.
   - **Chuẩn xử lý**: Luôn bọc trong `useEffect`, kiểm tra `typeof window !== 'undefined'`, hoặc sử dụng dynamic import `next/dynamic` với `{ ssr: false }`.
3. **Chống Lệch Pha Hydration (Hydration Mismatch Prevention)**:
   - Đảm bảo HTML render lần đầu trên máy chủ (SSR) khớp hoàn toàn với client DOM.
   - Các giá trị phụ thuộc vào thời gian thực (`Date.now()`, `new Date().toISOString()`), ngẫu nhiên (`Math.random()`), hoặc kích thước màn hình chỉ được khởi tạo/gán state sau khi component đã mount trên client (`useEffect` hoặc cờ `isMounted`).
4. **Không Hardcode URL Môi Trường (Relative Paths & Dynamic Env Rule)**:
   - Tuyệt đối không hardcode domain `http://localhost:3000` hay IP nội bộ trong client-side code hay API calls.
   - Luôn sử dụng đường dẫn tương đối (như `/api/...`, `/images/...`) hoặc biến môi trường `NEXT_PUBLIC_*`.
5. **Đồng Bộ Dữ Liệu Thời Gian Thực & Cache (Consistent Live Fetch Policy)**:
   - Tránh tình trạng local fetch mới nhưng production trả về cache cũ: Các route API đọc dữ liệu động (Supabase live tables) phải luôn có `export const dynamic = 'force-dynamic'` hoặc gắn headers `cache: 'no-store'`.
6. **Tiền Kiểm Tra Biên Dịch & Typecheck Bắt Buộc (Pre-Flight Verification Protocol)**:
   - **Tần suất & thời điểm**: Chỉ chạy `npm run lint` (`tsc --noEmit`) **1 lần duy nhất ở bước cuối cùng** trước khi thông báo hoàn tất tác vụ hoặc xin lệnh commit. Tuyệt đối **KHÔNG lạm dụng chạy liên tục** giữa các bước sửa mã nhỏ/đang debug dở để tránh làm chậm tiến độ và gây gián đoạn phiên làm việc.
   - Khi có thay đổi lớn liên quan đến cấu hình Next.js, routing, server actions hoặc build scripts: Phải chủ động kiểm tra hoặc khuyến nghị chạy `npm run build` cục bộ trước khi deploy.

---

## 🔤 11. Quy Chuẩn Quản Lý Font Chữ & Cấm Tuyệt Đối `next/font/google` (No Next Font Google / Turbopack Bug Prevention)

- **Cấm tuyệt đối sử dụng `next/font/google`**:
  - Trình biên dịch Turbopack trong Next.js 16 dính lỗi nghiêm trọng (Next.js Issue #99114: `next/font/google queries have exactly one entry` khi Google Fonts API trả về các URL extensionless hoặc có ký tự `&`/nhiều query parameters trong quá trình CI/CD build Docker).
  - Lỗi này gây ra hiện tượng build flake ngẫu nhiên (chạy local có thể pass do cache nhưng CI/CD trên Docker/Linux bị exit code 1).
- **Chuẩn tải Font áp dụng cho toàn bộ dự án**:
  - Toàn bộ font Google được nạp bằng **một thẻ `<link rel="stylesheet">` trong `<head>` của `app/layout.tsx`** (kèm `preconnect` tới `fonts.googleapis.com` và `fonts.gstatic.com`, `subset=vietnamese`, `display=swap`).
  - **Không dùng `@import url("https://fonts.googleapis.com/...")` trong `app/globals.css`**: Turbopack (cả `next dev` lẫn `next build`) âm thầm bỏ dòng import này khỏi CSS đầu ra, khiến toàn site rơi về font hệ thống.
  - Không import hoặc inject font thông qua `next/font/google`.
- **Bộ font chuẩn (chỉ dùng font có hỗ trợ tiếng Việt cho nội dung tiếng Việt)**:

  | Utility            | Font                           | Dùng cho                                        |
  | :----------------- | :----------------------------- | :---------------------------------------------- |
  | `font-sans`        | Inter (400–900)                | Giao diện, tiêu đề, nội dung                    |
  | `font-mono`        | Roboto Mono                    | Nhãn kỹ thuật, mã hồ sơ, giấy đánh máy          |
  | `font-serif`       | EB Garamond                    | Tiêu đề hồ sơ giấy, epilogue, tài liệu diegetic |
  | `font-handwriting` | Playpen Sans (dự phòng Caveat) | Ghi chú viết tay trên bảng điều tra             |
  - Token khai báo trong `:root` (`--font-geist-sans`, `--font-geist-mono`) và `@theme inline` của `app/globals.css`. Dùng utility, không viết `font-[family-name:...]`, `fontFamily: "monospace"` hay tên font cứng trong JSX.
  - `Dancing Script` chỉ dùng cho chữ ký trong Dossier Studio.
  - Không dùng `Special Elite` / `Courier Prime`: hai font này không có glyph tiếng Việt, dấu bị tách.

---

## 🧩 12. Bẫy Lỗi Type-Only Import trên Next.js 16 / Turbopack (Silent 404 Prevention Rule)

- **Hiện tượng 404 âm thầm (Silent 404 Trap)**:
  - Khi import một TypeScript `interface` hoặc `type` vào các component hoặc `page.tsx`, nếu quên từ khóa `type` (ví dụ: `import { UnlockedModalData } from '...'`), trình biên dịch Turbopack / Next.js 16 sẽ tìm kiếm export này như một biến JavaScript thực thi lúc runtime.
  - Do interface bị TypeScript erase (xóa sạch) sau khi chuyển mã, runtime bundle bị thiếu export, dẫn đến lỗi nạp module cấp route. Khi đó, Next.js 16 sẽ **âm thầm nuốt lỗi và render sang trang `/_not-found` (HTTP 404)** mà không báo crash rõ ràng trên server console.
- **Bắt buộc tuân thủ (Type-Only Import Convention)**:
  - Mọi import interface/type bắt buộc phải dùng cú pháp type-only:
    ```ts
    import type { UnlockedModalData } from "@/components/...";
    // hoặc
    import { ComponentName, type UnlockedModalData } from "@/components/...";
    ```
  - Khi một route bất ngờ bị 404 dù file `page.tsx` và cấu trúc thư mục vẫn tồn tại đầy đủ, điều đầu tiên cần kiểm tra là danh sách các câu lệnh `import` xem có type/interface nào bị import nhầm dưới dạng value hay không.

---

## ⚖️ 13. Một Flow Câu Hỏi & Chặn Chọn Manh Mối Rác (Single Question Flow & Valid Clue Pool Rule)

- **Một engine flow câu hỏi duy nhất**: bảng điều tra và màn chơi hiện checkpoint đã đủ tiền đề `depends_on`. Không dựng lại engine "thẩm tra từng người" riêng (code cũ: git tag `legacy-suspect-flow`). Luật: [`docs/studio/authoring_guide.md`](docs/studio/authoring_guide.md) mục 4.6.
- **Đã bỏ hẳn (2026-12-12)**: loại câu `suspect_interrogation` (thẩm tra 2 lớp Động cơ/Mâu thuẫn, `AddSuspectModal`), `followup` (câu hỏi phụ, `FollowupQuestionModal`), `evidence_picker` trong Studio và modal lời khai `CulpritEpilogueModal`. Câu cũ loại `time`/`followup` mở trong Studio bằng form So khớp. Ghim nhân vật trên bảng chỉ để xem ảnh.
- **Kết luận là một câu hỏi** (2026-12-12): loại "Nhiều ô" (`kind: multi`) bật `endsCase`; không còn tab Kết luận riêng. Code nhận Kết luận qua `isConclusion()` / `Checkpoint.endsCase`, không dò `kind === "indictment"`. Tương tự "Tra cứu" là câu Nhiều ô bật `unlocksPhone` (`isPhoneLookup()` / `Checkpoint.unlocksPhone`), không dò `kind === "phone_lookup"`. "Tên + Mã chứng cứ" là câu Nhiều ô 2 ô.
- **Nguyên tắc Chặn Chọn Manh Mối Rác (`validateEvidenceSelection`)**:
  - Khi người chơi chọn bộ chứng cứ để giải đố, hệ thống áp dụng hàm thẩm tra hai chiều `validateEvidenceSelection`:
    1. Thỏa mãn đầy đủ tất cả manh mối bắt buộc (`targetCodes`).
    2. **Tuyệt đối không chọn dư mã sai**: Mọi manh mối đã chọn BẮT BUỘC phải thuộc tập hợp hợp lệ `[...targetCodes, ...optionalCodes]`.
  - Ngăn chặn hoàn toàn hành vi spam chọn tất cả thẻ vật chứng để vượt qua câu hỏi.

---

## 🗺️ 14. Quy Chuẩn Bản Đồ Thế Giới Mở Rộng Dùng Chung Duy Nhất (Single Unified World Map Rule)

- **Một Bản Đồ Thế Giới Duy Nhất (`data/maps/world_vector_map.json`)**:
  - Toàn bộ các vụ án (Case #000, #001, #002...) diễn ra trên cùng một thế giới mở rộng liên tục.
  - Tuyệt đối **CẤM** tạo các file bản đồ vector địa lý rời rạc theo từng vụ án. Toàn bộ sông hồ (`water`), đường giao thông (`roads`), cầu cống, đường ray (`railways`), và phân khu (`zones`) là hạ tầng dùng chung 100%.
  - Khi có vụ án mới, Game Master (GM) sử dụng Map Studio (`/admin/map-studio`) để vẽ mở rộng thêm các cung đường hoặc mở thêm phân khu mới trên bản đồ thế giới này.
- **Phân định Manh mối POI theo Vụ án**:
  - Các địa điểm điều tra (`PoiFeature`) được gắn cờ `caseId` hoặc `caseIds` để xác định manh mối tương ứng của từng vụ án. Địa điểm công cộng dân sự (bến bãi, bệnh viện, nhà ga) không gắn `caseId` và hiển thị chung cho toàn thế giới.
- **Không nhồi nhét Mock / Seed Fallback tĩnh**:
  - Ứng dụng điện thoại (`MapsApp`) và Studio nạp trực tiếp qua API `/api/admin/map-vector`. Tuyệt đối không nhúng mảng địa điểm tĩnh `DEFAULT_CASE_LOCATIONS` hoặc fallback ảnh raster vào client-side code.
