# TEDI CDE · Dashboard chỉ số vận hành (bản minh họa)

Bản dựng giao diện dashboard theo bộ tài liệu phân tích chỉ số quản lý TEDI CDE (7 chỉ số vận hành KPI-01…KPI-07, ma trận điều hành Tổng công ty, mockup tuần 51/2026). Toàn bộ số liệu hiển thị được tính từ bản ghi gốc bằng cùng một hàm, nên mọi drill-down đều khớp 100% với thẻ chỉ số (UAT-12).

## Chạy nhanh

```bash
npm install
npm run dev        # http://127.0.0.1:5180
npm test           # 36 test node:test trên domain, fixture, adapter console và xuất báo cáo
npm run lint       # oxlint
npm run build      # tsc -b && vite build -> dist/
```

Yêu cầu Node ≥ 22 (đã chạy và kiểm chứng trên Node 24). Cổng dev 5180; `/api` được proxy về `http://localhost:5290` khi nối backend.

## Phạm vi đã xây dựng

| Tuyến (`#/…`) | Trạng thái | Nội dung |
| --- | --- | --- |
| `#/du-an` | Hoàn chỉnh | Dashboard dự án: 7 thẻ KPI có ngưỡng/màu, S-curve MIDP + dự báo, cổng kiểm soát G1/G4/G5/G6 + Issue, hồ sơ theo cổng C1–C9, Pareto lý do trả lại, danh sách hồ sơ cần xử lý, lọc kỳ (`ky`) / bộ môn (`mon`), drill-down (`kpi`), xuất báo cáo tuần HTML |
| `#/tong-cong-ty` | Hoàn chỉnh | Dashboard điều hành: 4 thẻ tổng hợp, ma trận 7 chỉ số × 6 dự án (tô màu theo ngưỡng), hàng đợi theo trung tâm, xu hướng 8 tuần, drill từ thẻ/tế bào ma trận, xuất CSV ma trận |
| `#/dinh-nghia-chi-so` | Hoàn chỉnh | 7 phiếu định nghĩa chỉ số: công thức, ngưỡng, đích khoan sâu, chủ sở hữu, tần suất |
| `#/cong-viec-cua-toi` | Hoàn chỉnh | Công việc của tôi (My Tasks) theo vai trò minh họa `KS_TH · TT Cầu`: 4 thẻ tóm tắt (quá hạn, chờ xử lý, bị trả lại, vấn đề được giao), hàng đợi hợp nhất có tìm kiếm nhanh (bỏ dấu), chip lọc theo loại (chip đếm 0 bị vô hiệu) + lọc bộ môn/cổng (chỉ liệt kê cổng có dữ liệu) + sắp xếp (bấm tiêu đề cột; trên mobile dùng dropdown Sắp xếp trong khay "Bộ lọc" thu gọn), phân trang chọn 10/15/25/50 dòng mỗi trang (Trước/Sau), cột Trạng thái gộp badge theo loại (Vấn đề quá hạn/đang mở, Chờ xử lý dùng tông cảnh báo), cột Thời gian xử lý (giá trị dạng ngày kèm "Trả lại dd/mm/yyyy" cho hồ sơ trả lại), chip vai trò ghi rõ "Kỹ sư thiết kế · TT Cầu", tiêu đề bảng cột dính khi cuộn ở màn rộng, bấm thẻ/dòng mở bản ghi gốc |
| `#/vi-tri` | Hoàn chỉnh | Khi mở web tự hiện **popup chọn vai trò** (24 mã vị trí, 5 nhóm theo tài liệu, tìm kiếm/lọc nhóm, mở lại vai trò gần đây; bắt buộc chọn một vai trò trước khi vào dashboard); với **cả 24 vai trò**, chọn vai trò xong (hoặc mở thẳng link có `vt` mà chưa có `ten`) sẽ hiện **popup nhập họ và tên** bắt buộc trước khi dashboard xuất hiện — họ tên được chuẩn hóa, lưu trên URL (`ten`), hiển thị ở thanh "Người dùng" và chú thích cuối trang, bấm vào thẻ người dùng mở lại popup đã điền sẵn để **đổi họ tên** (dữ liệu và KPI đổi theo); họ tên + vai trò + kỳ quyết định bộ bản ghi gốc mock (cùng một họ tên ở các vai trò khác nhau dùng chung một tập bản gốc để các lát cắt lồng nhau đúng phạm vi; mỗi người dùng/họ tên khác nhau có bộ số liệu khác, vẫn đủ UAT-12): popup nhập họ tên có **3 nút hồ sơ mẫu** (bấm để điền nhanh họ tên + đơn vị đúng hồ sơ demo); **sidebar và tuyến truy cập được giới hạn theo vai trò** (chỉ cấp toàn TCT thấy Tổng quan Tổng công ty; cấp toàn TCT/dự án thấy Dự án, Tìm kiếm, Chất lượng mô hình; vai trò thấp chỉ thấy dashboard vai trò và Định nghĩa chỉ số; riêng KS_TH thấy thêm Công việc của tôi; mở URL vượt phạm vi hiện màn hình “Không có quyền truy cập”); và **dashboard làm lại theo chức năng từng vai trò**: mỗi vị trí có 3–4 chỉ số trọng tâm và **2–4 tab chức năng riêng** (tổng 73 chức năng, 73 nhãn khác nhau, chuyển bằng chuột hoặc phím mũi tên, có badge số liệu theo chức năng), mỗi chức năng có bộ thông tin và cách trình bày riêng: bảng sổ/mốc, danh sách, thanh ngang, checklist, **quy trình từng bước**, **dòng thời gian sự kiện**, **ma trận va chạm theo bộ môn** và biểu đồ sâu (ma trận dự án, S-curve, Pareto, xu hướng, cổng, quy tắc IFC, chất lượng mô hình). 24 workspace khác nhau hoàn toàn: TGD có "Danh mục & điểm nóng" / "Cảnh báo can thiệp" / "Lịch điều hành"; PTLT_QLCL có "Bàn tiếp nhận lưu trữ" / "Sổ lưu trữ QLCL" / "Chờ KCS & trả lại"; QLHD có "Mốc giao nộp hợp đồng" / "Cảnh báo trễ & phạt" / "Nghiệm thu & thanh toán"; BIM_COORD có "Va chạm & xung đột" / "Điều phối theo bộ môn" / "Phiên điều phối"; KS_TH có "Hôm nay làm gì" / "Trả lại & bổ sung" / "Vấn đề & quá hạn" / "Trước khi nộp hồ sơ"; CDE_ADMIN có "Vận hành workflow" / "Dữ liệu & đồng bộ" / "Danh mục & phân quyền"; SEC_OFFICER có "Rà soát phân quyền" / "Nhật ký kiểm toán" / "Cảnh báo rủi ro"; nhóm thầu phụ/thẩm tra/thẩm định có phạm vi tài khoản, lịch nộp, phiếu góp ý và checklist riêng; **phạm vi dữ liệu hiển thị tách theo 6 cấp** (toàn TCT / dự án / bộ môn / đơn vị / cá nhân / gói ngoài): TGD nhìn toàn Tổng công ty (ma trận dự án, hàng đợi theo trung tâm, toàn bộ hồ sơ); vai trò cấp dự án thấy dữ liệu dự án; cấp bộ môn/đơn vị chỉ thấy bản ghi bộ môn (Cầu) hoặc phần việc của đơn vị; kỹ sư thực hiện và kỹ sư dựng mô hình chỉ thấy việc, hồ sơ bị trả lại, vấn đề và mô hình được giao; gói ngoài chỉ thấy hồ sơ được chỉ định — cấp thấp không có liên kết khoan sâu hay biểu đồ toàn dự án/toàn công ty, số liệu lọc theo phạm vi vai trò và khoan sâu 100% ra bản ghi gốc; nút "Đổi vai trò" mở lại popup trên dashboard hiện tại (đóng được nếu giữ vai trò cũ; chọn vai trò mới sẽ hỏi lại họ tên); đối chiếu bảng 25 role ERP–CDE (vai trò Chủ đầu tư ngoài hệ thống không tính vào 24 vị trí) |
| `#/chat-luong-mo-hinh` | Hoàn chỉnh | Bảng theo dõi chất lượng mô hình (S9): 4 thẻ tóm tắt (đặt tên/siêu dữ liệu, IFC đạt quy tắc TEDI-CS, lỗi chặn/1.000 đối tượng, vấn đề mở), chất lượng theo bộ môn, bộ quy tắc, file IFC lỗi chặn, hồ sơ bị chặn khi nộp; ghi rõ va chạm/TEDI-CS thuộc 2027 |
| `#/tim-kiem` | Hoàn chỉnh | Tìm kiếm toàn cục 217 bản ghi (hồ sơ nộp 125, bị trả lại 32, quá hạn 6, mô hình IFC 31, issue 23): lọc theo loại, bộ môn, cổng kiểm soát; kết quả hiển thị từng lô 20, bấm dòng mở bản ghi gốc |

Điểm nhấn tương tác:

- **Drill-down**: bấm mọi thẻ KPI, thanh cổng C1–C9, thanh lý do trả lại, dòng ngoại lệ, thẻ tổng hợp, hàng đợi trung tâm hoặc tế bào ma trận đều mở hộp thoại giữa màn hình (modal rộng tới 1320px) hiển thị trọn bảng bản ghi gốc không cần cuộn ngang; bấm dòng xem chi tiết từng bản ghi; tìm kiếm trong danh sách; xuất CSV danh sách đang xem.
- **Lọc**: kỳ báo cáo (Tuần 51/2026, 50/2026, 49/2026 — delta so kỳ trước được tính lại), bộ môn (Tất cả, Cầu, Đường, Hầm — tổng 3 bộ môn bằng "tất cả"). Bộ lọc lưu trên URL, chia sẻ được link.
- **Xuất**: nút "Xuất báo cáo tuần" tải file HTML độc lập, sẵn sàng in A4; "Xuất CSV ma trận" tải ma trận điều hành.
- **Giao diện "Oracle Cloud Console"** (redesign 2026-12-18, chuẩn đầy đủ ở `DESIGN.md`): **điều hướng tối, nội dung sáng dày đặc nhưng phân tầng rõ** — sidebar nền `#151a23` với vạch nhấn `inset 3px` cho mục đang chọn, thu gọn còn ~68px chỉ icon (nhớ trạng thái trong `localStorage`, thành thanh trên cuộn ngang khi màn < 960px); thanh trên `.console-topbar` cao 52px chỉ còn công cụ icon (thu gọn, tìm kiếm, đổi nền), không lặp lại tiêu đề trang. Một màu nhấn duy nhất là xanh Oracle `#0068b7` (nền tối `#52a8ff`); trạng thái diễn đạt bằng chấm màu + badge ngắn ("Chờ", "Trả lại", "Quá hạn"), không bằng câu giải thích.
- **Dashboard vai trò dùng lớp trình bày rút gọn** (`src/domain/roleConsole.ts`): mỗi vai trò hiển thị 3–4 thẻ đo phẳng (chấm trạng thái + nhãn 12px + giá trị mono 30px, diễn giải dồn vào `title`/`aria-label`), tab gạch chân kiểu console kèm badge đếm, lưới panel phẳng viền 1px không đổ bóng, hành động panel chỉ còn icon mũi tên, mỗi tab tối đa một biểu đồ. Adapter cắt mạnh chữ phụ và giới hạn số dòng (list/timeline ≤ 4, bars/table ≤ 5) nhưng **giữ nguyên giá trị số, thứ tự panel và mọi liên kết khoan sâu** — test `roleConsole.test.mjs` chốt bất biến này trên cả 24 vai trò, nên UAT-12 không đổi. Mỗi tab vai trò chỉ còn ~70–210 từ (trước đây dày gấp nhiều lần).
- Trang dự án rút từ ~2530px xuống ~1710px ở 1440×900 (KPI, biểu đồ và trạng thái nằm gọn trong màn đầu). Bảng màu không dùng đen; dải "Cần chú ý trong tuần này" nền trung tính ấm nhạt (sinh từ trạng thái KPI); bảng chỉ số 7 ô gọn (mã + badge, tên, giá trị mono lớn, diễn giải/ngưỡng, thước so với ngưỡng, số bản ghi khoan được), cổng C1–C9 chia 2 cột trên màn rộng; tiêu đề không kèm câu mô tả nhỏ. Biểu đồ dùng chuẩn chung (đường cong mượt, vùng dự báo, cờ mốc, tooltip khi rê, nhãn trục đọc được cả trên điện thoại). Sáng/tối (lưu `localStorage`, nền tối than khói trung tính `#15181d`, surface `#1e2229`), responsive 1440 / 1280 / 1024 / 390, bàn phím (Esc đóng hộp thoại, focus trap, tab role dùng ArrowLeft/ArrowRight với roving `tabIndex`, `aria-current`, `aria-label`), không biểu đồ tròn, không xếp hạng cá nhân.

## Kịch bản demo nhanh

1. Mở `#/vi-tri`: popup chọn vai trò hiển thị 24 vị trí theo 5 nhóm; chọn **Tổng Giám đốc**.
2. Chọn nhanh một **hồ sơ mẫu** trong popup nhập họ tên (ví dụ `Nguyễn Minh Anh · Khối điều hành`) rồi bấm **Mở dashboard**: sidebar có Tổng quan Tổng công ty, Dự án, Tìm kiếm, Chất lượng mô hình, Định nghĩa chỉ số; xem 4 chỉ số toàn TCT, ma trận dự án và hàng đợi theo trung tâm; bấm thẻ chỉ số hoặc ô ma trận để mở bản ghi gốc.
3. Bấm **Đổi vai trò** → chọn **Chủ nhiệm thiết kế** hoặc **Kỹ sư thực hiện**: sidebar thu hẹp chỉ còn mục được phép (KS_TH có thêm Công việc của tôi; mở thẳng `#/tong-cong-ty` sẽ bị chặn), dashboard chỉ còn bộ môn Cầu / phần việc cá nhân, biểu đồ toàn dự án và liên kết ngoài phạm vi biến mất; số liệu là lát cắt nhỏ hơn của cùng bộ bản ghi gốc.
4. Tại **Kỹ sư thực hiện**, đổi họ tên (bấm thẻ người dùng) để thấy dữ liệu đổi theo từng người; chuyển tab *Hôm nay làm gì / Trả lại & bổ sung / Vấn đề & quá hạn / Trước khi nộp hồ sơ* để trình bày bộ chức năng riêng.
5. Đổi kỳ báo cáo (Tuần 51/50/49), bấm làm mới, mở khoan sâu/xuất CSV; quay lại danh sách vai trò để giới thiệu vai trò ngoài (thầu phụ, thẩm tra, thẩm định) chỉ thấy hồ sơ được chỉ định.

## Cấu trúc mã nguồn

```
src/
  domain/            # Thuần logic, không phụ thuộc React
    types.ts         # Kiểu dữ liệu: bản ghi gốc, view dashboard, KpiRepository
    kpiDefinitions.ts# Định nghĩa KPI-01…07, cổng C1–C9, nhãn bộ môn, lý do R01–R05
    roles.ts         # Danh mục 24 mã vị trí (5 nhóm), 8 dashboard theo vai trò, quyền/nhiệm vụ
    demoUsers.ts     # Hồ sơ theo họ tên đã nhập (makeCustomUser + pool đơn vị theo vai trò) và 72 hồ sơ mẫu (3 người dùng mỗi vị trí)
    roleWorkspaces.ts # Dựng workspace riêng cho từng vị trí: chỉ số trọng tâm + 2–4 tab chức năng (danh sách, bảng, checklist, quy trình, dòng thời gian, ma trận va chạm, biểu đồ)
    evaluate.ts      # Tính KPI, ngưỡng/màu, S-curve + dự báo, gate queue, Pareto, drill map
    pages.ts         # Dựng view cho Công việc của tôi, Chất lượng mô hình (S9), chỉ mục Tìm kiếm
    positions.ts     # Dựng dashboard theo vị trí: số liệu khoan sâu từ bản ghi gốc theo phạm vi vai trò + gắn workspace
    roleScope.ts     # Phân tầng phạm vi dữ liệu 6 cấp, lọc dataset/workspace theo vai trò, bỏ liên kết vượt phạm vi
    roleAccess.ts    # Quyền truy cập trang/sidebar theo vai trò + lưu vai trò đang chọn
    roleConsole.ts   # Adapter trình bày: RoleWorkspace -> RoleConsoleView rút gọn theo Oracle Console (nhãn tuyển chọn, cắt dòng, giữ nguyên số + drill)
    trends.ts        # Chuỗi xu hướng 8 tuần cho vai trò, điểm cuối khớp chỉ số kỳ đang xem
    evaluate.test.mjs
    pages.test.mjs   # Khóa bất biến UAT-12 cho 3 trang bổ sung
    positions.test.mjs # Khóa danh mục 24 vị trí, 24 workspace khác nhau, 73 tab chức năng riêng, phân tầng phạm vi TCT→cá nhân, drill ref hợp lệ và bất biến UAT-12
    demoUsers.test.mjs # Khóa 72 hồ sơ mẫu và hồ sơ theo họ tên nhập (dữ liệu khác nhau, UAT-12)
    trends.test.mjs  # Khóa xu hướng 8 tuần khớp KPI, hàng đợi và chất lượng dữ liệu kỳ đang xem
    roleConsole.test.mjs # Khóa adapter console trên 24 vai trò: đủ metric, giá trị + drill sao chép nguyên vẹn, giới hạn số dòng panel
  data/
    repository.ts    # Điểm chọn nguồn dữ liệu duy nhất
    mock/fixtures.ts # Bản ghi gốc mô phỏng 3 kỳ, 6 dự án điều hành
    mock/userVariants.ts # Sinh bộ bản ghi rỗng theo họ tên người dùng/kỳ: đúng hạn, KCS, vòng trình, quá hạn, naming, IFC, hàng đợi, trả lại, vấn đề, MIDP, điều hành
    mock/mockRepository.ts
    httpRepository.ts# Adapter HTTP cùng interface KpiRepository
  lib/
    exportReport.ts  # Dựng HTML báo cáo tuần, CSV (dấu ; + BOM cho Excel tiếng Việt)
    exportReport.test.mjs
  app/               # Router hash đơn giản (useHashRoute, parseHash, buildHash)
  hooks/useAsyncData.ts
  theme/ThemeContext.tsx
  components/        # AppShell (sidebar tối + console-topbar + khung nội dung), ui/ (Drawer, SelectField, Panel, StatusBadge, States),
                     # role/ (RoleChooser, NamePrompt nhập họ tên trước khi mở dashboard, RoleDashboard dùng RoleConsoleView),
                     # charts/ (SVG thuần), dashboard/ (AttentionBand, KpiCard dạng dòng sổ, GateFlowPanel, ReturnReasonPanel, DrilldownDrawer)
  pages/             # ProjectDashboardPage, ExecutiveDashboardPage, MyTasksPage, PositionsPage, SearchPage, ModelQualityPage, DefinitionsPage
  styles/
    tokens.css       # Token Astryx (reset, astryx.css, theme-neutral) + token chữ/màu/khoảng cách TEDI (nav tối, accent Oracle blue, chart)
    app.css          # Bố cục và thành phần chung
    console.css      # Khung console + lớp trình bày dashboard vai trò (metric card, underline tab, lưới block, feed/bars/steps/checks/matrix)
```

## Nguyên tắc dữ liệu: một nguồn, mọi số đều khoan được

`buildProjectView(dataset, prevDataset, discipline)` và `buildExecutiveView(dataset)` trong `src/domain/evaluate.ts` là nơi duy nhất sinh ra cả giá trị thẻ KPI lẫn các danh sách drill-down từ cùng mảng bản ghi gốc (`ProjectDataset`). Vì vậy không có số nào được viết cứng trên giao diện. `src/domain/evaluate.test.mjs` khóa bất biến này, ví dụ:

- KPI-01 82% ⇒ 22 hồ sơ, 18 đúng hạn, 4 trễ (7/4/2/1 ngày) — đúng tập bản ghi của drill.
- KPI-04 1,6 vòng ⇒ 25 hồ sơ phát hành, 7 hồ sơ ≥ 3 vòng.
- KPI-07 2,8 lỗi/1.000 đối tượng ⇒ 31 mô hình IFC, 270 lỗi / 96.500 đối tượng.
- Bộ lọc bộ môn: 14 + 5 + 3 bản ghi đúng hạn = 22 bản ghi "tất cả".

## Thay lớp mock bằng API thật

1. Trong `src/data/repository.ts`, đổi một dòng:

   ```ts
   import { HttpKpiRepository } from './httpRepository.ts';
   export const kpiRepository: KpiRepository = new HttpKpiRepository(
     import.meta.env.VITE_API_BASE ?? '',
   );
   ```

2. Backend cung cấp 7 endpoint (cùng kiểu trả về đã định nghĩa trong `src/domain/types.ts`):

   | Endpoint | Trả về |
   | --- | --- |
   | `GET /api/v1/dashboard/periods` | `PeriodOption[]` — `{ id, label, prevLabel, updatedAt, currentWeekIndex }` |
   | `GET /api/v1/dashboard/disciplines` | `DisciplineOption[]` — `{ id: 'ALL' \| 'CAU' \| 'DUONG' \| 'HAM', label }` |
   | `GET /api/v1/dashboard/project?period={id}&discipline={ALL\|CAU\|DUONG\|HAM}` | `ProjectDashboardView` |
   | `GET /api/v1/dashboard/executive?period={id}` | `ExecutiveDashboardView` |
   | `GET /api/v1/dashboard/my-tasks?period={id}` | `MyTasksView` |
   | `GET /api/v1/dashboard/model-quality?period={id}` | `ModelQualityView` |
   | `GET /api/v1/dashboard/search?period={id}` | `SearchView` |

3. Khi dev, Vite proxy `/api` về `http://localhost:5290` (xem `vite.config.ts`). Giao diện tự hiển thị spinner/khung xương khi tải và thông báo lỗi kèm nút thử lại khi máy chủ lỗi.

Lưu ý: `ProjectDashboardView` và `ExecutiveDashboardView` chứa sẵn cả `drill` (dữ liệu danh sách cho hộp thoại khoan sâu) để màn hình hoạt động đầy đủ với một lần gọi; nếu backend muốn tách truy vấn drill-down, có thể thêm phương thức vào `KpiRepository` mà không đổi các trang.

## Quy ước giao diện

- **Thiết kế lại 18/12/2026** theo hướng **"Oracle Cloud Console"** (áp dụng Hallmark, Impeccable, Astryx); sản phẩm ghi ở `PRODUCT.md`. Bối cảnh: bản trước bị đánh giá rối chữ và quá nhiều văn bản. Ba thay đổi chính: (1) shell mới — sidebar tối + `.console-topbar` công cụ icon, bỏ nút đổi nền/thu gọn ở đáy sidebar và bỏ tiêu đề lặp trên topbar; (2) palette mới — accent xanh Oracle `#0068b7` thay cam TEDI, dark theme `#15181d`/`#1e2229`, thêm bộ token `--color-nav-*`; (3) **lớp adapter `roleConsole.ts`** cho 24 dashboard vai trò, cắt mạnh văn bản phụ và dồn diễn giải vào tooltip/drill-down. Logic khoan sâu, tính KPI, lọc, xuất và lớp dữ liệu giữ nguyên toàn bộ; `roleConsole.test.mjs` khóa bất biến "số và drill không đổi". Chuẩn biểu đồ ở `DESIGN.md` mục 7.
- **Thiết kế 16/12/2026** theo hướng "Bàn điều độ giấy kỹ thuật": bỏ mọi mảng đen cho nội dung (mực xanh `#1a2433`), bỏ câu mô tả nhỏ dưới tiêu đề trang và tiêu đề panel, badge luôn có chữ thay vì chỉ màu.
- **Tối ưu chiều cao trang dự án (16/12/2026)**: sổ KPI dạng dòng dài đổi thành bảng 7 ô `.kpi-board`/`.kpi-tile` (7 cột ở 1440px, 4 cột dưới 1400px, 3 cột dưới 760px, dưới 560px thành dòng hai tầng; caption trùng diễn giải tự ẩn), cổng C1–C9 gấp 2 cột, bảng ngoại lệ và đầu panel siết đệm. Chiều cao trang 1440px giảm còn ~1682px (từ ~2531px).
- **Tối ưu riêng cho mobile (16/12/2026, ≤560px)**: chỉ trong `.page--project`, đổi thứ tự hiển thị bằng CSS `order` + `display: contents` cho `.sheet--overview` để biểu đồ S-curve lên ngay sau dải "Cần chú ý" (DOM và thứ tự tab giữ nguyên); đầu trang gói một hàng (select co đều, nút xuất chỉ còn icon), dải cảnh báo 4 dòng gọn, bảng KPI 7 dòng hai tầng, mỗi hồ sơ cần xử lý thành thẻ 2 dòng. Tại 390×844: biểu đồ nằm trọn trong màn hình đầu (đỉnh ~491px, khung 361px), chiều cao trang ~3243px (từ ~4086px); 360px ~3295px, không tràn ngang, không cắt tên/diễn giải.
- Stack theo repo tham chiếu `duyphampc/BridgeComponentPositionFrontEnd`: React 19, Vite 8, TypeScript strict (`erasableSyntaxOnly`, `verbatimModuleSyntax`, import có đuôi `.ts/.tsx`), Astryx `@astryxdesign/core` + `@astryxdesign/theme-neutral` (`data-astryx-theme="neutral"`), oxlint.
- Phông: **Inter** (toàn bộ giao diện, tiêu đề; hỗ trợ tiếng Việt) và **Geist Mono** (mọi số, mã KPI, mã hồ sơ, ngày tháng); khai báo token `--font-sans`, `--font-mono` trong `src/styles/tokens.css` và nạp từ Google Fonts trong `index.html`.
- Thang chữ 11 / 12 / 13 / 14 / 15 / 17 / 20 / 26 / 30 / 36 px; trọng lượng 400 / 500 / 550 / 600 / 650 / 700; mọi số dùng `font-variant-numeric: tabular-nums`.
- Định dạng số theo `vi-VN` (dấu phẩy thập phân, dấu chấm hàng nghìn) qua `fmtNum`/`fmtPct`.
- Màu trạng thái chỉ xuất hiện theo ngưỡng: `ok` (Đạt), `warn` (Cảnh báo), `danger` (Vượt ngưỡng / Vượt SLA), `neutral` (Đang đo nền — KPI-03, KPI-07 chưa đặt ngưỡng trong thí điểm). Accent xanh Oracle `--color-accent` (`#0068b7` nền sáng / `#52a8ff` nền tối) chỉ dùng cho hành động chính, lựa chọn hiện tại, tab đang mở và vạch nhấn điều hướng; dải "Cần chú ý" dùng nền trung tính ấm nhạt để không cạnh tranh với accent.
- Thước ngưỡng trong bảng chỉ số: mỗi `KpiView` có thêm `meter { value, max, threshold, higherIsBetter, caption }` (tính trong `src/domain/evaluate.ts`), nên thước luôn khớp công thức và trạng thái.
- Biểu đồ là SVG thuần trong `src/components/charts/` (không thêm thư viện chart): đường cong monotone (`chart.ts`), lưới ngang 1px, một trục y, cờ mốc, vùng dự báo, tooltip khi rê và chú giải dùng chung (`.chart*`); `useChartWidth` đo bề rộng thật để chữ trục luôn đúng cỡ CSS trên mobile.
- **Hộp thoại khoan sâu thay drawer bên (16/12/2026)**: bỏ drawer trượt phải 720px (bảng phải cuộn ngang, che mất cột); chuyển thành modal giữa màn hình rộng tới 1320px, bảng `width: 100%` tự xuống dòng nên hiển thị trọn 4–7 cột ở desktop (kiểm tra 1440px và 1280px: không cuộn ngang); dưới 641px modal toàn màn hình và mỗi dòng bảng thành thẻ `nhãn: giá trị`; khoá cuộn cả `html` lẫn `body` khi mở.
- **Chuẩn thành phần dùng chung** ghi ở `DESIGN.md`: `SelectField` (listbox tự dựng, đủ bàn phím ↑ ↓ Home End Enter Esc, click ngoài đóng), `Checkbox` (lọc "Chỉ dòng cần chú ý" trong hộp thoại khoan sâu), `StatusBadge`, `Panel`, `Drawer` (modal khoan sâu), `States`, các lớp `.btn`, `.icon-btn`, `.cell-link`, `.data-table`; mọi trang dùng chung một bộ token, phông và kích thước điều khiển.

## Giới hạn của bản minh họa

- Toàn bộ dữ liệu là dữ liệu mẫu (đã bỏ chip "Dữ liệu minh họa" trên giao diện): tên dự án `[TÊN DỰ ÁN MẪU]`, 5 dự án A–F ở dashboard điều hành. Tế bào ma trận của dự án khác dự án mẫu chỉ xem được giá trị tổng hợp, drill sâu sẽ mở dashboard dự án mẫu.
- Ngày làm việc hiển thị theo lịch làm việc TEDI; C7–C9 (Thẩm tra, Thẩm định, Phê duyệt) là thời gian chờ bên ngoài, không tính vào chỉ số đúng hạn nội bộ.
- **Tinh chỉnh giao diện (16/12/2026)**: đổi phông toàn dự án sang Inter; thêm cụm "Cập nhật 09:20 · 16/12/2026" + nút làm mới (xoay icon, `useAsyncData` có `refresh`, tối thiểu 320ms phản hồi) ở đầu trang các trang chính; ma trận điều hành rút gọn "Đang đo nền" → "Đo nền", tăng chữ mã KPI/trạng thái lên 11px, giảm độ chói nền ô cảnh báo/vượt 22%; thanh ngang dùng `--color-bar` dịu hơn (`#6f8fbd`); thẻ tổng hợp thêm đơn vị nhỏ cạnh số ("6 dự án", "2 dự án", "165 hồ sơ") và nhãn "Đạt lần đầu KCS (TCT)"; thêm chuyển cảnh nhẹ `page-in` cho trang, phản hồi nhấn nút và transition đồng bộ (tôn trọng `prefers-reduced-motion`).
- **Ba trang bổ sung (16/12/2026)**: Công việc của tôi, Chất lượng mô hình và Tìm kiếm dựng từ chính bộ bản ghi mô phỏng hiện có (`buildMyTasksView`, `buildModelQualityView`, `buildSearchView` trong `src/domain/pages.ts`) nên mọi con số khớp danh sách mở ra (UAT-12, có test riêng). Công việc của tôi dùng vai trò minh họa `KS_TH · TT Cầu` và ghi rõ phạm vi chỉ vị trí đó + quản lý trực tiếp; Chất lượng mô hình bám bảng theo dõi S9 (naming/metadata, IFC/TEDI-CS, issue) và ghi rõ clash/TEDI-CS thuộc 2027; Tìm kiếm gộp 217 bản ghi, lọc theo loại/bộ môn/cổng, mở bản ghi gốc dạng key–value. Không còn trang giữ chỗ.
