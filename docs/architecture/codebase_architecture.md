# Kiến trúc codebase

> Trạng thái code trên `main`, rà lại 2026-12-12. Đợt refactor SPEC-22: [`history/2026-10-28_spec22_refactor_plan.md`](../history/2026-10-28_spec22_refactor_plan.md).
> Setup, lệnh, quy ước: [`technical_guide.md`](technical_guide.md), [`../process/workflow.md`](../process/workflow.md). Bảng DB: [`database_schema.md`](database_schema.md).

---

## 1. Cây thư mục

```
app/
  (admin)/studio/        Studio: cases, checkpoints, dossier, phone, map, feedbacks, players, settings
  (investigation)/       Gameplay dưới play/[caseId]: page (vào game), lobby (phòng chờ + intro), board (bàn điều tra), box (bàn hộp), phone (điện thoại). Đường dẫn: lib/play/routes.ts. Giao diện thử nghiệm theo Figma UIUX New (UI 2.1, 2.2 cùng layout khác tông qua biến --px-*): ?ui=2.1|2.2 hoặc nút chuyển components/play/play-ui-toggle.tsx (lib/play/use-play-ui.ts, components/play/physical/, components/investigation/physical/)
  api/                   Route Handler (bảng mục 2)
  activate/ brand/ how-to-play/ login/ auth/   Trang công khai
  cases/ buy/ me/        Cửa hàng: danh sách vụ, trang vụ án, kết quả thanh toán, vụ án của tôi
components/
  admin/                 UI Studio: checkpoint-studio/, dossier-studio/ (+ evidence/), phone-studio/, map-studio/, scene-360-studio/ (hotspot hiện trường 360), shared/ (nút upload); admin-shell, sidebar, case-switcher
  auth/                  Menu người dùng
  investigation/
    board/               Bảng điều tra: main-investigation-canvas, canvas/ (state, model, pin-builder, modal), renderer/ (Canvas 2D), modal giải đố
    evidence/            Khay hồ sơ, workspace canvas (+ canvas/: sidebar, cửa sổ nổi, reader panel) / mobile, dossier-canvas/ (mặt bàn, toolbar, preset), trình đọc tài liệu, khám xét 360
    physical/            Màn chơi bản hộp vật lý (UI 2.x): phiếu câu hỏi, sổ tay, màn lộ đáp án
    viewers/             Header, metadata, khôi phục của trình xem thiết bị
    room/                Chơi nhóm: RoomSyncProvider, modal phòng, thông báo, presence
    contexts/            Context nhân vật, checkpoint, cài đặt
    modals/              Sổ tay, hậu truyện, gợi ý, góp ý, xem PDF
  phone-engine/          Hệ điều hành điện thoại giả lập: apps/, chassis/, core/, system/, studio/ (sửa tại chỗ trong Phone Studio)
  play/                  Màn vào game, phòng chờ, intro, QR phòng; physical/ (quét QR)
  store/                 Trang vụ án, danh sách vụ, cổng quyền chơi, kết quả thanh toán
  public/                Landing page (cách ly gameplay, AGENTS.md §9)
  ui/                    Primitive dùng chung
lib/
  actions/               Server Action (ghi Supabase, yêu cầu admin)
  checkpoints/           Mô hình checkpoint, chấm điểm, runtime, đồ thị, linter, chơi thử
  progress/              Tiến độ, luồng câu hỏi, mở bộ hồ sơ
  cases/                 Mã vụ án, nhân vật, mã chứng cứ, mã bypass
  hooks/                 Hook nạp dữ liệu (checkpoint, hồ sơ, vật chứng, điện thoại)
  maps/                  Engine bản đồ vector: canvas điện thoại, chỉ đường (Web Worker), gom cụm ghim, type địa điểm
  payments/              PayOS, mã hộp, quyền sở hữu
  rooms/                 Chơi nhóm v3 (server + client): mã phòng, Host, phase, xếp hạng
  play/                  Đường dẫn /play (routes.ts), chọn giao diện UI 2.x
  phone/                 Preset thiết bị, định dạng giờ tin nhắn
  studio/                Vụ đang chọn trong Studio, route theo vụ
  guides/                Nội dung hướng dẫn chơi, phím tắt, walkthrough
  data/                  Nội dung tĩnh của landing page (không phải dữ liệu vụ án)
  investigation/         Lịch sử ghi chú, âm thanh, event bus, localStorage
  analytics/             Firebase Analytics
  utils/                 cn, xử lý chuỗi tiếng Việt (text.ts), preload ảnh
  http.ts                noStoreJson cho Route Handler
  ai/ google/            Chấm lập luận AI bằng Gemini (chỉ server), xác thực Google
  security/ supabase/ auth/   Rate limit, client Supabase, kiểm quyền admin
  types/                 Nguồn type duy nhất (barrel index.ts)
db/schema/               Migration SQL đánh số
e2e/                     Playwright
scripts/ops/             Script vận hành: chạy SQL, sinh mã hộp, smoke test phòng, webhook PayOS, cổng E2E, dựng bản đồ từ OSM (osm-import-map, hakhe-story-overlay)
case_factory/            Bộ công cụ viết vụ án mới (luật, khung, template); không thuộc runtime
deploy/ deploy.sh        Caddy, systemd; deploy.sh chạy tay trên VPS khi CI hỏng
```

---

## 2. Route API

| Route                                                                                                   | Quyền                     | Vai trò                                                           |
| :------------------------------------------------------------------------------------------------------ | :------------------------ | :---------------------------------------------------------------- |
| `GET /api/checkpoints?caseId=`                                                                          | Công khai                 | Checkpoint đã lọc đáp án (service role + allowlist)               |
| `POST /api/checkpoints/verify`                                                                          | Công khai, 30 lần/phút/IP | Chấm một bài giải                                                 |
| `GET /api/characters`, `/api/case-dossiers`, `/api/board-nodes`, `/api/phone-data/*`, `/api/map-vector` | Công khai                 | Dữ liệu vụ án đọc từ Supabase                                     |
| `GET /api/phone-data/apps`                                                                              | Công khai                 | Danh sách app trên điện thoại của vụ                              |
| `POST /api/admin/map-vector`                                                                            | Admin                     | Lưu bản đồ                                                        |
| `POST /api/admin/upload`                                                                                | Admin                     | Upload ảnh/âm thanh/video lên Supabase Storage                    |
| `/api/rooms/{create,join,enter,reconnect,leave,host,phase,progress,conclusion,state}`                   | Token người chơi, giới hạn nhập sai theo IP | Chơi nhóm v3 ([`group_play_realtime.md`](group_play_realtime.md)) |
| `POST /api/checkout`, `GET /api/orders/[orderCode]`, `GET /api/ownership`, `POST /api/box/redeem`       | Đăng nhập                 | Mua bản online (PayOS), trạng thái đơn, quyền sở hữu, đổi mã hộp  |
| `POST /api/payments/payos/webhook`                                                                      | PayOS (ký checksum)       | Xác nhận thanh toán                                               |
| `/api/reinvestigation`, `/api/waitlist`, `/api/image-proxy`, `/api/audio-proxy`, `/api/health`          | Công khai                 | Khám xét 360, waitlist, proxy media, healthcheck                  |

---

## 3. Luồng dữ liệu vụ án

```
Studio (/studio/*) ──Server Action (admin)──► Supabase (cases, case_checkpoints, case_dossiers, case_evidence, case_characters, phone tables, boardgame_pins)
                                                   │
Gameplay ◄── /api/* (Route Handler) ◄──────────────┘
   hooks: useCaseCheckpoints, useCaseDossiers, useCaseEvidence, usePhoneData, CaseCharactersProvider
```

- Mã vụ án luôn qua `normalizeCaseId()` (`lib/cases/case-id.ts`), dạng `case_000`.
- Component và hook nhận `caseId` bắt buộc. Chỉ route entry được fallback `case_000` khi URL thiếu tham số.
- Không có dữ liệu kịch bản tĩnh trong code (AGENTS.md §6).

---

## 4. Checkpoint

### 4.1. Mô hình

- Bảng `case_checkpoints`; `kind` quyết định shape của `answer_config` (JSONB).
- Parser duy nhất: `parseCheckpointConfig()` trong [`lib/checkpoints/kinds.ts`](../../lib/checkpoints/kinds.ts). Studio validate, server chấm đều dùng parser này.
- Kind (`CHECKPOINT_KINDS`): `phone_lookup`, `indictment`, `epilogue`, và nhóm câu hỏi `choice | code | time | text | name_list | ai_text | name_evidence` (`isAnswerKind()`). `suspect_interrogation` và `followup` đã bỏ 2026-12-12 (AGENTS.md §13). Kind `multi` (Nhiều ô, migration 59): `answer_config.fields[]` mỗi ô một kiểu chấm (`name | names | text | evidence | choice`, `gradeMulti` trong `grading-rules.ts`); `endsCase: true` = câu Kết luận (`isConclusion()`), `unlocksPhone: true` = câu Tra cứu mở khóa điện thoại (`isPhoneLookup()`), cả hai trong `question-flow.ts`. Migration 59 đổi `indictment`, migration 60 đổi `name_evidence` và `phone_lookup` sang `multi`; code vẫn đọc và chấm kind cũ.
- Model runtime phía client: `Checkpoint` (`lib/types/case.ts`), tạo bởi `toRuntimeCheckpoint()` (`lib/checkpoints/runtime.ts`). Model này **không có đáp án**.

### 4.2. Chấm điểm (chỉ server)

```
Modal ──verifyCheckpointOnServer()──► POST /api/checkpoints/verify ──► gradeCheckpoint() (server-grader.ts)
  │                                                                       đọc case_checkpoints bằng service role
  └── lỗi mạng: báo "thử lại", không tự chấm
```

- `/api/checkpoints` lọc `answer_config` theo allowlist (`lib/checkpoints/public-checkpoint.ts`): giữ `options`, nhãn ô nhập, `availableEvidences`, `epilogueStories`, `unlocksDossier`, `photoCodes`. Bỏ mọi đáp án và cột `ai_*`.
- Câu chưa có đáp án thì chặn, không cho qua (fail-closed): `matchAnswer`/`matchChoice` trả `false` khi đáp án rỗng; `code`/`time`/`text` thiếu đáp án báo "chưa được cấu hình đáp án".
- Mã chứng cứ: phải đủ mã bắt buộc và không có mã ngoài tập `bắt buộc + bổ trợ` (AGENTS.md §13).
- So khớp tên tiếng Việt: một hàm `isVietnameseTextMatch()` (`lib/checkpoints/name-match.ts`).
- Lập luận AI (`ai_text`): server chấm bằng Gemini qua `lib/ai/checkpoint-ai-grader.ts`, tiêu chí đọc ở server. Chỉ dẫn chấm gửi qua `systemInstruction`; câu trả lời bọc trong `<cau_tra_loi>`, coi là dữ liệu, không phải lệnh.
- Mã bypass (`0`, `000`, `admin`, `doc_000`...): chỉ có hiệu lực khi `NODE_ENV !== "production"` hoặc người gửi có session admin.
- Migration 48 bỏ quyền `anon` đọc bảng gốc `case_checkpoints`. Chạy sau khi deploy code này.

---

## 5. Tiến độ ván chơi

- Lưu ở `localStorage` qua `caseStorageKey(caseId, key)`. `case_000` giữ key không tiền tố; vụ khác `<slug>::<key>`. Reset: `clearCaseProgress()`.
- Nguồn tiến trình: `solved_checkpoints` (mảng `checkpoint_id` đã giải). Câu hỏi đang mở suy ra từ mảng này cộng `depends_on` ([`lib/progress/question-flow.ts`](../../lib/progress/question-flow.ts), cổng AND, tiền đề không tồn tại bị bỏ qua). Phòng chơi nhóm dùng `RoomInvestigationState.completedCheckpoints`.
- Key khác: `indictment_culprit`, `unlocked_dossiers`. Danh sách key xóa khi reset: `lib/investigation/storage.ts`.
- Key kiểu cũ `phone_solved`, `indictment_solved` (và trường phòng `phoneSolved`, `indictmentSolved`): `useInvestigationState` gộp một chiều vào `solved_checkpoints` khi tải (`migrateLegacyProgress`). Tiến độ cũ theo nghi phạm / câu hỏi phụ không còn được chuyển đổi.
- Chơi nhóm v3: phòng tạo và quản lý ở server qua `/api/rooms/*` (`lib/rooms/server.ts`, mã phòng sinh ở server, token người chơi băm lưu DB). `RoomSyncProvider` (`components/investigation/room/room-sync-context.tsx`) giữ `RoomInvestigationState` phía client. Luồng: QR chung → Tạo/Vào phòng → phòng chờ → intro đồng bộ → điều tra → kết luận. Spec: [`group_play_realtime.md`](group_play_realtime.md).

### 5.1. Mở bộ hồ sơ

Nguồn: [`lib/progress/case-progress.ts`](../../lib/progress/case-progress.ts).

1. Bộ ở slot 0–1 mở từ đầu.
2. Server chấm đúng một checkpoint có `unlocksDossier` → `client-verify.ts` gọi `unlockDossiers()`. Giá trị khớp `dossier_key` hoặc `title` (không dấu, không phân biệt hoa thường).
3. Cáo trạng đúng → mở mọi bộ còn lại.
4. Phase = slot lớn nhất đang mở (`getUnlockedPhase()`). Khay hồ sơ web và app Ảnh dùng chung.
5. Phòng chơi nhóm đồng bộ `unlockedDossiers`.

---

## 6. Bảng điều tra

- `useBoardModel` (`components/investigation/board/canvas/use-board-model.ts`) dùng chung cho Studio và gameplay; `pin-builder.ts` dựng ghim từ `case_board_nodes`, nhân vật và checkpoint.
- Renderer: `HeroInteractive` (`components/investigation/board/renderer/`), Canvas 2D.
- Vị trí ghim: `boardgame_pins` (desktop + `mobile_x/mobile_y`).
- Danh sách nút ẩn `[data-pin-id]` phục vụ bàn phím, trình đọc màn hình và E2E. Không xóa.
- Modal giải đố: `board/canvas/canvas-modals.tsx`. Desktop: `canvas-investigation-workspace.tsx` (bàn hồ sơ tự do, `dossier-canvas-board.tsx`); mobile: `mobile-investigation-workspace.tsx`. Workspace `single` đã bỏ (`b983364`).

---

## 7. Còn tồn

Xem [`../TECHDEBT.md`](../TECHDEBT.md) và [`../ROADMAP.md`](../ROADMAP.md). Điểm kiến trúc đáng chú ý:

- File > 1.000 dòng: `dossier-canvas-board.tsx` (~1.300), `checkpoint-studio-client.tsx` (~1.370), `map-studio-client.tsx` (1.400), `dossier-studio-client.tsx` (1.240), `render-scene.ts`, `room-sync-context.tsx`, `pin-builder.ts`; `messages-editor.tsx` đã xuống 600 dòng. Đợt 2026-11-06 đã tách phần JSX (toolbar, mặt bàn, inspector, cửa sổ nổi); đã tách hook theme, sticky note (dossier canvas), sidebar, sơ đồ luồng (Checkpoint Studio); còn lại là pan/zoom, kéo thả, tìm kiếm, lưu.
- `pin-builder.ts` còn so khớp key bố cục cũ `c0-pin-*`.
- ~25 key tiến độ rời trong `localStorage`; chưa gom về một object.
