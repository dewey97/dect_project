# ĐẶC TẢ KỸ THUẬT: HỆ THỐNG BẢN ĐỒ VECTOR & STUDIO BIÊN TẬP ĐA LỚP

# (VECTOR MAP ENGINE & MAP STUDIO SPECIFICATION)

> **Mã tài liệu:** `CORE-SPEC-017`  
> **Phiên bản:** `2.0.0`  
> **Trạng thái:** `Active / Implemented`  
> **Phạm vi áp dụng:** Hệ thống ứng dụng Bản đồ iPhone tang vật (`MapsApp`), Bộ công cụ quản trị (`/admin/map-studio`), và Động cơ bản đồ vector đa vụ án (`VectorMapCanvas`).

---

## 🗺️ 1. Tổng Quan & Mục Tiêu Kỹ Thuật

Trước phiên bản 2.0.0, ứng dụng Bản đồ trên điện thoại nạn nhân (`MapsApp`) sử dụng ảnh raster tĩnh `hanoi_master_map.png` (kích thước gốc $1237 \times 866\text{ px}$). Khi người chơi phóng to (zoom in) để soi các hẻm nhỏ hoặc bến bãi cảng sông, các nét vẽ bị vỡ pixel (blur/pixelated), đồng thời việc thêm mới địa điểm hoặc mở rộng sang các vụ án khác đòi hỏi phải vẽ lại ảnh Photoshop/Figma thủ công.

**Hệ thống Bản đồ Vector & Map Studio** giải quyết triệt để bài toán này với các mục tiêu:

1. **Độ phân giải vô cực (Infinite Vector Fidelity)**: Render toàn bộ địa hình đô thị (sông hồ, vùng quy hoạch, đại lộ, đường sắt, cầu vượt, nhãn chữ) bằng chuẩn vector SVG đa tầng trên canvas siêu rộng ($2800 \times 2000\text{ px}$).
2. **Visual Map Studio Web-based (`/admin/map-studio`)**: Giao diện đồ họa cho Game Master (GM) tự do vẽ, kéo thả node, nắn đường cong sông Hồng, dựng ray tàu hỏa, đặt mốc án mạng và xuất dữ liệu JSON trực tiếp vào Database.
3. **Bản đồ dân sự sạch sẽ & Chống lộ kịch bản (Zero-Leak Player View)**: Người chơi nhìn thấy một ứng dụng bản đồ giao thông bình thường trên điện thoại của nạn nhân. Các điểm mốc án mạng chỉ kích hoạt hiệu ứng ghim giọt nước đỏ khi người chơi gõ tìm kiếm đúng địa danh hoặc tra cứu nhật ký di chuyển.

---

## 🏛️ 2. Kiến Trúc Phân Lớp Vector (Multi-Layer Vector Hierarchy)

Dữ liệu bản đồ được chuẩn hóa theo mô hình `MapVectorData` (`lib/types/map-vector.ts`), lưu trữ dưới dạng cấu trúc phân cấp tuần tự từ lớp nền đến lớp tương tác:

```mermaid
graph TD
    Canvas["Canvas Khung Vẽ (2800 x 2000, Background #EEF2F6)"] --> WaterLayer["Lớp Nước & Sông Hồ (Z: 1-2)"]
    WaterLayer --> ZoneLayer["Lớp Phân Khu Đô Thị & Công Viên (Z: 3-5)"]
    ZoneLayer --> RoadLayer["Lớp Đường Giao Thông & Cầu Vượt (Z: 6-10)"]
    RoadLayer --> RailwayLayer["Lớp Đường Sắt & Tuyến Metro (Z: 11-13)"]
    RailwayLayer --> LabelLayer["Lớp Nhãn Địa Danh Typography (Z: 14-20)"]
    LabelLayer --> InteractivePoiLayer["Lớp POI & Ghim Tra Cứu Tương Tác (Z: 30)"]
```

### Chi tiết các lớp phần tử:

| Lớp (Feature)            | Interface        | Quy cách đồ họa & Render logic                                                                                                                                                                                       |
| :----------------------- | :--------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sông Hồ (Water)**      | `WaterFeature`   | Render bằng thẻ `<path>` SVG. Sông hở có thuộc tính `width`, hồ khép kín có `closed: true`. Sử dụng Catmull-Rom spline tạo đường bờ sông uốn lượn tự nhiên.                                                          |
| **Phân khu (Zones)**     | `ZoneFeature`    | Các mảng đa giác phân khu (cảng, khu công nghiệp, công viên, khu dân cư) với màu pastel dịu nhẹ (`fillColor`), viền mảnh (`strokeWidth: 1.5`), và độ trong suốt (`opacity: 0.85`).                                   |
| **Đường sá (Roads)**     | `RoadFeature`    | Kiến trúc 3 tầng: **(1) Bóng đổ cầu vượt** (`isBridge: true`, stroke đen mờ), **(2) Viền casing** tạo lề đường, và **(3) Lòng đường** (`surface`) màu trắng/vàng. Hỗ trợ nét đứt cho đường ngõ hẻm (`dashed: true`). |
| **Đường sắt (Railways)** | `RailwayFeature` | Sinh tự động 2 ray thép song song (`railsPath`) kết hợp mảng thanh tà vẹt gỗ/bê tông (`sleepersPath`) vuông góc với trục đường ray.                                                                                  |
| **Nhãn chữ (Labels)**    | `LabelFeature`   | Văn bản SVG với tọa độ `(x, y)`, góc xoay `rotation`, khoảng cách ký tự `letterSpacing`, font Sans sắc nét.                                                                                                          |
| **Điểm mốc (POIs)**      | `PoiFeature`     | Mốc án mạng và địa điểm điều tra. Gắn mã định danh, số phù hiệu, địa chỉ, số điện thoại và ghi chú trinh thám.                                                                                                       |

---

## 📐 3. Thuật Toán Hình Học & Đường Cong Tự Nhiên

Được hiện thực hóa trong thư viện `lib/maps/vector-utils.ts`:

### 3.1. Thuật toán Catmull-Rom sang Cubic Bezier (`pointsToSvgPath`)

Để bờ sông Hồng và các cung đường lớn không bị gấp khúc dạng đa giác gãy, hệ thống chuyển đổi chuỗi điểm điều khiển $P_i$ thành các đoạn cong bậc ba Bezier với tiếp tuyến trơn mượt:

$$\text{CP1} = P_1 + \frac{P_2 - P_0}{6}, \quad \text{CP2} = P_2 - \frac{P_3 - P_1}{6}$$

Hàm tự động xử lý trường hợp đường cong khép kín (`closed = true`) bằng cách chèn điểm đầu và điểm cuối lặp lại để tạo độ liên tục $C^1$ tại điểm giao.

### 3.2. Thuật toán Dựng Đường Sắt Kỹ Thuật (`generateRailwayPaths`)

Tự động tính toán hình học đường ray xe lửa từ một polyline tim đường:

1. **Ray song song**: Tại mỗi vector phân đoạn $\vec{v} = (\Delta x, \Delta y)$ có độ dài $L$, tính vector pháp tuyến đơn vị $\vec{n} = (-\Delta y/L, \Delta x/L)$. Nhân với khoảng cách bán kính $w/2$ để offset sang 2 bên trái/phải tạo thành 2 ray thép.
2. **Thanh tà vẹt (Sleepers)**: Duyệt chiều dài tích lũy theo chu kỳ `sleeperSpacing` (mặc định 12–16px). Tại mỗi bước, dựng một đoạn thẳng vuông góc dài vượt quá mép ray 2.5px sang hai phía.

### 3.3. Thuật toán Bắt Điểm Thông Minh (`snapPoint`)

1. **Từ tính điểm (Magnetic Snap)**: Ưu tiên bắt vào các đỉnh có sẵn trong bán kính $\le 14\text{ px}$.
2. **Lưới tọa độ (Grid Snap)**: Làm tròn tọa độ về bội số của lưới cấu hình (ví dụ $20\text{ px}$).

---

## 🛠️ 4. Map Studio Giao Diện Quản Trị (`/admin/map-studio`)

Map Studio cung cấp môi trường làm việc trực quan cho tác giả vụ án:

- **Thanh công cụ (Tools)**:
  - `Select` ($V$): Chọn phần tử, kéo di chuyển toàn bộ object. Chấm đỉnh ẩn mặc định; phím $E$ bật/tắt chấm đỉnh của nét đang chọn. Chấm giữ cỡ cố định trên màn hình và gộp các đỉnh gần nhau dưới 12px màn hình.
  - `Nét` ($L$): Vẽ nét hở, tạo đường (`road`) mặc định. Inspector đổi loại sang Sông hoặc Đường sắt.
  - `Vùng` ($S$): Vẽ hình khép kín, tạo khu vực (`zone`) mặc định. Inspector đổi loại sang Hồ.
  - `Bút sửa` ($B$): Vẽ đè. Nét bắt đầu và kết thúc gần nét đang chọn (trong 24px màn hình) thay đoạn ở giữa; với đường hở, nét chỉ chạm ở đầu sẽ vẽ lại đầu gần hơn. Hình khép kín thay phía ngắn hơn.
  - `Pan` ($H$): Kéo thả tự do khung nhìn bản đồ.
  - `POI` ($P$): Đặt điểm mốc điều tra mới.
  - `Nhãn` ($N$): Thêm nhãn địa danh trên bản đồ.
  - Với Nét/Vùng: giữ chuột kéo để vẽ nét tự do (rút gọn Douglas-Peucker ~1,5px màn hình khi nhả chuột, `smooth: true`); bấm từng điểm rồi Enter/nhấp đúp vẫn dùng được. Vẽ xong công cụ vẫn giữ nguyên.
  - Phím $F$ hoặc Ctrl+0: vừa khung toàn bản đồ (cũng tự chạy khi mở Studio). Zoom tối thiểu 0,02.
- **Thứ tự lớp**: lượt 1 vẽ mặt nước, phân khu, viền đường theo `zIndex`; lượt 2 vẽ mặt đường, đường ray, nhãn, ghim theo `zIndex` (ray z16 trên phố, dưới cầu z17; ghim z50 trên cùng).
- **Mức chi tiết theo zoom** (`isFeatureInView` trong `map-studio-client.tsx`): đại lộ (`avenue`) hiện từ zoom 0,06, phố (`street`) từ 0,35, ngõ (`alley`) từ 0,6; vùng xanh hiện khi đường chéo ≥ 12px màn hình, mặt nước ≥ 6px; nhãn có `maxZoom` ẩn khi zoom vượt ngưỡng. SVG mang biến CSS `--map-zoom`: nét đường, sông, ray dùng `max(độ rộng thật, N px / zoom)` để không mất khi zoom xa; ghim POI và nhãn `screenSize` giữ cỡ cố định trên màn hình (`scale(1/zoom)`), không cần React vẽ lại khi zoom.
- **Hiệu năng khi sửa**: kéo đỉnh hoặc kéo cả đối tượng chỉ cập nhật bản xem trước (`dragPreview`) của đối tượng đó; `mapData`, lịch sử Undo, lưới bắt dính và khung bao chỉ tính lại một lần khi thả chuột. Không có danh sách layer: cột phải chỉ là Inspector, mở khi nhấp đúp vào đối tượng đang chọn (`map-studio-sidebar.tsx`) và tự đóng khi bỏ chọn. Tên đường (`textPath`) không bị gỡ khi pan, chỉ ẩn khi zoom dưới 0,6.
- **Dọn dữ liệu**: `scripts/ops/simplify-world-map.mjs` gộp các đoạn đường cùng tên, cùng kiểu và chung đầu mút, rồi rút gọn mọi nét ở sai số 1px. Mặc định chạy thử và sao lưu vào `.tmp/`; `--apply` mới ghi Supabase và `data/maps/world_vector_map.json`. Lần chạy 2026-12-12: 1978 → 583 đường, 11.529 → 9.213 đỉnh, JSON 700 KB → 369 KB.
- **Nền OSM của TP. Hà Khê** (`scripts/ops/osm-import-map.mjs`): lấy hình học Hà Nội từ Overpass. Gốc (0,0) đặt tại chân cầu Long Biên phía tây (21.0400, 105.8510), toàn bộ nền xoay 75,7° theo chiều kim đồng hồ để đoạn sông Hồng qua gốc trùng tuyến bờ sông trong bản đồ vụ án (hướng 55°). 1 đơn vị = 1 m; toạ độ truyện (km, x đông, y bắc) = map `(kx·1000, −ky·1000)`. Phạm vi x −9,6…14,3 km, y (bắc) +9,85…−16 km. Ba tầng: lõi 2,5 km đủ ngõ có tên và lối đi trong công viên; đến 4,5 km phố có tên trở lên; phần còn lại chỉ tertiary trở lên, sông, hồ ≥ 2 ha. Đoạn đường cùng tên được nối lại. `OSM_CACHE_DIR` giữ bản Overpass thô để chỉnh ngưỡng không phải tải lại.
- **Lớp truyện case_000** (`scripts/ops/hakhe-story-overlay.mjs`): 32 địa điểm (`poi-hk-NN`, đúng toạ độ km của bản đồ vụ án), 8 nhãn quận (`label-hk-district-N`, `screenSize`, ẩn khi zoom > 0,35), 6 đoạn kênh/mương (`water-hk-canal-N`), đổi tên phố gần địa điểm sang tên trong truyện (Đường Bờ Sông, Đoàn Kết, Cầu Cảng…). Bảng `LANDMARKS` đổi các địa danh lộ thành phố thật trên mọi tên (cầu, hồ, metro, "Hà Nội" → "Hà Khê", "Thăng Long" → "Tây Thành"…); phố thường giữ tên thật. Chạy lại sau mỗi lần tải nền: `node scripts/ops/osm-import-map.mjs base.json` rồi `node scripts/ops/hakhe-story-overlay.mjs base.json data/maps/world_vector_map.json`, sau đó POST lên `/api/admin/map-vector` từ phiên đăng nhập admin.
- **Loại POI** (`PoiCategory`): `crime_scene`, `residential`, `business`, `police`, `entertainment`, `food`, `land`, `government`, `jewelry`, `construction`, `transit`, `canal` (theo chú giải bản đồ vụ án), cùng `dock`, `warehouse`, `secret`. Màu theo `POI_CATEGORY_CONFIG`; ghim hiện `badgeNumber` và dòng phụ `address`.
- **Thanh điều khiển nâng cao**:
  - Hỗ trợ Undo / Redo đa cấp.
  - Tùy chỉnh màu sắc trực quan, độ dày viền, bo góc mượt.
  - Thay đổi thứ tự hiển thị layer (Đưa lên trên / Đưa xuống dưới).
  - Tải file JSON, nạp bản sao lưu JSON, lưu trực tiếp vào Database server.

---

## 📱 5. Tích Hợp Vào Ứng Dụng Bản Đồ iPhone (`MapsApp` & `VectorMapCanvas`)

### 5.1. Cơ chế Khởi Tạo Tức Thì & Nạp Ngầm (Zero-Black-Screen)

- `MapsApp` nạp `/api/map-vector` (`no-store`) một lần, giữ trong cache module `_clientMapCache` cho các lần mở lại. Route tự nén body (Next.js không nén Route Handler): br ~500 KB hoặc gzip ~550 KB thay vì 3,7 MB; bản nén giữ trong bộ nhớ tiến trình tới khi `map_vectors.updated_at` đổi, nên lần gọi lặp chỉ đọc một timestamp. Chưa có dữ liệu thì hiện "Đang tải / Không tải được bản đồ" kèm nút Thử lại; không có dữ liệu seed.

### 5.1b. Vẽ bản đồ trên điện thoại (`VectorMapCanvas`, `lib/maps/canvas-renderer.ts`)

- Canvas có kích thước khung điện thoại (nhân `devicePixelRatio`, tối đa 2), vẽ không gian bản đồ qua `setTransform(zoom, pan)`; không dựng bitmap cỡ cả thế giới (24 × 26 km sẽ vượt giới hạn canvas) và chấp nhận toạ độ âm.
- `zoom` = px màn hình trên 1 mét, từ `MAP_MIN_ZOOM` 0,02 (cả thành phố) tới `MAP_MAX_ZOOM` 3. Mở app ở 0,2, tâm là hiện trường (0,0). Nút +/− nhân/chia 1,5 quanh tâm khung; cuộn chuột zoom quanh con trỏ.
- Mức chi tiết giống Map Studio: đại lộ từ 0,06, phố từ 0,35, ngõ từ 0,6; vùng xanh/mặt nước nhỏ hơn 12/6 px bị bỏ; nét đường giữ độ rộng tối thiểu trên màn hình; viền đường tắt dưới zoom 0,15; tà vẹt đường ray chỉ vẽ khi cách nhau ≥ 4 px. Mặt nước và phân khu vẽ chung theo `zIndex` (mũi đất nối bờ nằm trên hồ). Bounding box tính một lần mỗi feature (`WeakMap`).
- Ghim, tuyến đường, bong bóng quãng đường vẽ ở toạ độ màn hình (`pan + điểm × zoom`), nên giữ cỡ cố định khi zoom. Tên ghim hiện từ zoom 0,2. Tên đường vẽ trên canvas từ zoom 0,6, dọc đoạn dài nhất trong khung, luôn xuôi chiều đọc, bỏ tên đè lên tên đã vẽ.
- **Gom cụm ghim** (`lib/maps/poi-cluster.ts`, dùng chung Studio và điện thoại): ghim cách nhau dưới ~32 px (Studio) / 22 px (điện thoại) trên màn hình gộp vào ghim quan trọng nhất (hiện trường, rồi số thứ tự). Studio hiện "+N" trên ghim chính; điện thoại hiện số địa điểm, chạm vào thì phóng tới cụm. Điểm đi, điểm đến và địa điểm đang chọn không bị gộp.

### 5.1c. Chỉ đường (`lib/maps/routing-engine.ts`)

- Tỷ lệ: 1 đơn vị = 1 m (`METERS_PER_PIXEL = 1`). `canvasXYToLatLng` là phép xoay ngược của `scripts/ops/osm-import-map.mjs` (gốc 21,04 / 105,851, xoay 75,7°); hai nơi phải đổi cùng nhau.
- `buildRoadGraph` tự tìm nút giao vì đường không chung đỉnh (simplify OSM bỏ nút giao, GM vẽ tay): cắt đoạn tại chỗ hai đường cắt nhau, nối đầu đường cách đường khác ≤ 8 m. Cầu không nối với đường nó bắc qua. Chỉ mạng liên thông lớn nhất được dùng để bắt điểm, nên mọi cặp địa điểm đều có đường. Bản đồ Hà Khê: 38.960 nút, dựng đồ thị ~0,7 s một lần (cache theo mảng `roads`), mỗi lần tìm đường Dijkstra ≤ 0,1 s. Ghép cặp đoạn theo lưới 200 m, mỗi cặp chỉ xét ở ô chứa góc trên-trái vùng giao của hai bounding box.
- Tìm đường chạy trong Web Worker `lib/maps/route-worker.ts` (một worker cho cả trang, giữ đồ thị giữa các lần mở app). Tab Tra cứu không tính tuyến; mở Chỉ đường thì hiện đường thẳng kèm "Đang tính lộ trình…" ngay, tuyến theo đường phố thay vào khi worker trả kết quả (~0,8 s trên desktop). Trình duyệt không có Worker thì tính trên luồng chính.
- `MapsApp.frameBetween`: khi chọn điểm đến, thu nhỏ (không phóng to) để thấy cả hai đầu tuyến.

### 5.2. Chế độ Xem Dân Sự (Player Civilian Clean View)

- Điểm mốc thông thường của người dân hiển thị hoàn toàn trong suốt hoặc điểm mờ tế vi, không hiển thị mã án, không có số thứ tự lộ liễu.
- Khi người chơi chọn một địa điểm từ thanh tìm kiếm, ghim giọt nước đỏ chuẩn iOS Maps (`MapPin` kèm bóng đổ) sẽ zoom nhẹ xuất hiện tại vị trí chính xác.
- Khi bật tính năng **Chỉ đường (Directions)**:
  - Ghim gốc A hiện vòng tròn xanh nhấp nháy (`animate-ping`).
  - Ghim đích B hiện vòng tròn đỏ cảnh báo.
  - Đường nối hành trình (Route polyline) kẻ đường màu xanh dương `#1A73E8` nối liền hai điểm kèm tính toán thời gian di chuyển thực tế.

---

## 🔌 6. API Contracts

### 6.1. `GET /api/admin/map-vector`

Lấy dữ liệu vector bản đồ thế giới mở rộng dùng chung.

- **Query Params**: `caseId` (tùy chọn; dùng để lọc hoặc highlight POI theo vụ án cụ thể).
- **Kho dữ liệu chuẩn**: `data/maps/world_vector_map.json` (tự động fallback sang `case_000_vector.json` để tương thích dữ liệu cũ).
- **Response**:

```json
{
  "success": true,
  "data": {
    "version": "3.0.0-osm-realworld-gps",
    "caseId": "world_map",
    "canvasWidth": 3600,
    "canvasHeight": 2800,
    "water": [...],
    "zones": [...],
    "roads": [...],
    "railways": [...],
    "pois": [...],
    "labels": [...]
  },
  "source": "file"
}
```

### 6.2. `POST /api/admin/map-vector`

Lưu dữ liệu vector bản đồ từ Map Studio vào kho bản đồ thế giới duy nhất.

- **Payload**:

```json
{
  "mapData": { ... }
}
```

- **Response**:

```json
{
  "success": true,
  "message": "Unified world map vector data saved successfully",
  "updatedAt": "2026-10-19T07:30:00.000Z"
}
```

---

## 🌐 7. Kiến Trúc Bản Đồ Thế Giới Dùng Chung Duy Nhất (Single Unified World Map Rule)

> [!IMPORTANT]
> **Nguyên tắc cốt lõi**: Dự án chỉ sử dụng **1 Bản đồ Thế giới Duy nhất (`data/maps/world_vector_map.json`)** cho toàn bộ các vụ án hiện tại và tương lai. Không tạo các file bản đồ địa hình rời rạc theo từng vụ án. Địa giới thế giới sẽ liên tục được mở rộng ra các phân khu mới.

### Quy tắc phân định Hạ Tầng vs Manh Mối Vụ Án:

1. **Hạ tầng địa lý chung (100% Shared Geography)**:
   - Sông hồ (`water`), đường cao tốc, đại lộ, hẻm phố (`roads`), cầu cống, đường sắt (`railways`) và phân khu đô thị (`zones`) là tài sản chung toàn cầu.
   - Khi Game Master (GM) thiết kế vụ án mới (Case #001, #002...), GM chỉ vẽ mở rộng thêm các nhánh đường hoặc mở thêm phân khu mới trên cùng một bản đồ thế giới.
2. **Quản lý POI & Tang vật theo Vụ án (`caseId` / `caseIds`)**:
   - Mỗi địa điểm (`PoiFeature`) có thể thuộc về một vụ án cụ thể (`caseId: 'case_000'`) hoặc mở cho nhiều vụ án (`caseIds: ['case_000', 'case_001']`), hoặc là địa điểm dân sự công cộng (bến xe, bệnh viện, nhà ga) dùng chung vĩnh viễn (`caseId: undefined`).
   - Ứng dụng điện thoại (`MapsApp`) trên thiết bị của từng vụ án sẽ hiển thị toàn cảnh thế giới và kích hoạt các manh mối phù hợp theo tiến trình điều tra.
3. **Tuyệt đối không dùng Mock / Hardcode Fallback**:
   - Ứng dụng nạp trực tiếp qua API `/api/admin/map-vector`. Không duy trì mảng `DEFAULT_CASE_LOCATIONS` hay seed tĩnh trong mã nguồn client.
