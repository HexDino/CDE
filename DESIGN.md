# Chuẩn giao diện TEDI CDE

Tài liệu này là nguồn chuẩn duy nhất cho giao diện dashboard (bản "Oracle Cloud Console", redesign 2026-12-18). Mọi trang và thành phần phải dùng token và lớp CSS trong đây; không viết màu, cỡ chữ hay bán kính tay trong component.

## 1. Nguyên tắc

- Điều hướng tối, nội dung sáng: sidebar `.sidebar` và `.console-topbar` là hai mặt riêng. Sidebar luôn dùng `--color-nav-*` (nền `#151a23`, chữ `#a8b3c5`, mục đang chọn có vạch `inset 3px` màu `--color-nav-accent`); vùng nội dung dùng `--color-page` / `--color-surface`. Không tô nền tối cho panel, bảng hay tag trong vùng nội dung.
- Không dùng màu đen: chữ là mực xanh `--color-ink`; nền trang xanh nhạt `--color-page`; dark theme là than khói trung tính ngả xám hơi lạnh (`#15181d` / surface `#1e2229`), không phải đen và không ngả xanh dương. Tag dùng nền `--status-*-bg` + viền + chữ cùng họ, không tô nền mực đặc.
- Một màu nhấn: xanh Oracle `--color-accent` (`#0068b7` nền sáng, `#52a8ff` nền tối) chỉ cho hành động chính, mục đang chọn, tab đang mở và thanh dữ liệu. Màu trạng thái (`--status-*`) chỉ dùng cho badge, chấm trạng thái, thước ngưỡng, ô ma trận và cờ cảnh báo. Không lặp lại truyền thuyết trạng thái ở nơi ô đã ghi rõ nhãn.
- Cắt văn bản phụ: không có câu mô tả nhỏ dưới tiêu đề trang hay tiêu đề panel. Diễn giải của một chỉ số đặt trong `title` + `aria-label` của thẻ đo, không in ra dòng thứ hai. Trạng thái biểu đạt bằng chấm màu + badge ngắn ("Chờ", "Trả lại", "Quá hạn"), không bằng cụm giải thích.
- Thứ bấm được bằng icon thì chỉ dùng icon (luôn kèm `aria-label` + `title`); dữ liệu tóm tắt đặt cạnh nhãn dạng số gọn.
- Không đổ bóng cho panel console; panel là khối phẳng viền `--color-rule`, bo `--radius-md`. Chỉ hộp thoại khoan sâu, menu dropdown và tooltip được nổi bằng `--shadow-pop`.
- Điều hướng bằng bàn phím đầy đủ: focus ring `2px solid var(--color-focus)`, `:focus-visible` hiện ngay, `role="tablist"` dùng ArrowLeft/ArrowRight với `tabIndex` roving, hộp thoại có focus trap và Esc.
- Chuyển cảnh nhẹ: `.page` vào bằng `page-in` 260ms (mờ + nhích lên 6px); nút/icon/chip/nav có transition 120ms và nhún 1px khi nhấn; menu dropdown `menu-in` 140ms; mọi chuyển động tắt theo `prefers-reduced-motion`.

## 2. Token (`src/styles/tokens.css`)

| Nhóm | Token chính |
| --- | --- |
| Phông | `--font-sans`: Inter · `--font-mono`: Geist Mono (số, mã, ngày) |
| Cỡ chữ | 11 / 12 / 13 / 14 / 15 / 17 / 20 / 26 / 30 / 36 px |
| Chữ | `--color-ink` (tiêu đề, số) · `--color-ink-2` (nội dung) · `--color-muted` (nhãn, ghi chú) |
| Nền | `--color-page` · `--color-surface` · `--color-surface-2` (hover) · `--color-surface-3` |
| Điều hướng tối | `--color-nav-surface` · `--color-nav-surface-hover` · `--color-nav-item-active` · `--color-nav-text` · `--color-nav-text-active` · `--color-nav-muted` · `--color-nav-rule` · `--color-nav-accent` |
| Thanh trên | `--color-topbar` · `--color-topbar-rule` |
| Đường kẻ | `--color-rule` · `--color-rule-strong` |
| Nhấn | `--color-accent`, `--color-accent-hover`, `--color-accent-soft`, `--color-accent-border`, `--color-accent-ink` |
| Trạng thái | `--status-{ok,warn,danger,neutral}-{fg,bg,border,bar}` |
| Dải chú ý | `--band-bg`, `--band-border`, `--band-ink`, `--band-muted`, `--band-surface`, `--band-rule` |
| Biểu đồ | `--chart-{plan,actual,forecast,pass,grid,axis,crosshair}`, `--chart-{actual-soft,forecast-zone,halo}` |
| Hình học | `--radius-sm|md|lg|xl|pill`, `--space-1…8`, `--sidebar-w` (244px, thu gọn 68px), `--topbar-h` (52px) |

Chuyển sáng/tối bằng `data-theme` trên `<html>` (lưu `localStorage` khoá `tedi_cde_theme`). Mọi biến thể màu khai báo trong `tokens.css`, không viết mã màu trong `app.css`, `console.css` hay TSX.

## 3. Chữ

- Tiêu đề trang: `.page-title` 28px/600 (24px dưới 760px), kèm `.title-row` để đặt chip cạnh tiêu đề. Dashboard vai trò dùng `.masthead--console .page-title` 20px/-0.025em — tiêu đề nhỏ hơn để dữ liệu chiếm phần lớn màn hình.
- Tiêu đề panel: `.panel__title` 16px/600; trong `.page--role-console` là 13px/650 với đầu panel cao tối thiểu 48px. Số liệu tóm tắt bên phải: `.panel__stats`, `.panel__aside`.
- Thân: 13–14px; bảng 13px; nhãn trường, metadata 12px; nhãn nhỏ nhất 11–11.5px chỉ cho đơn vị/ghi chú không thay thế nội dung.
- Mọi số dùng phông mono và `font-variant-numeric: tabular-nums` (lớp `.tabular` hoặc token trong CSS). Định dạng `vi-VN` qua `fmtNum`/`fmtPct`/`fmtInt`.
- Không viết hoa toàn bộ, không giãn chữ cho nhãn.

## 4. Bố cục

### 4.1 Khung console (mọi trang)

- `.app-shell--console` = `.sidebar` tối dính cạnh trái + `.app-console` (`.console-topbar` cao 52px + `.app-frame` > `main.app-main`).
- Sidebar rộng `--sidebar-w` 244px, thu gọn còn ~68px chỉ icon; trạng thái lưu khoá `tedi_cde_sidebar`. Mục đang chọn: nền `--color-nav-item-active` + vạch `inset 3px 0 0 var(--color-nav-accent)` + chữ trắng. Danh sách mục lọc theo quyền vai trò qua `canAccessRoute`.
- `.console-topbar` chỉ chứa công cụ icon (thu gọn sidebar, tìm kiếm, đổi nền), không lặp lại tiêu đề vai trò hay tên trang — tiêu đề đã có ở đầu trang nội dung. Nút tool 34px, bo `--radius-sm`.
- Dưới 960px sidebar tự thành thanh trên (logo + nút nền, hàng điều hướng cuộn ngang); nút thu gọn ẩn.

### 4.2 Trang dashboard vai trò (`.page--role-console`)

- Trình tự: `.masthead--console` (tên vai trò + chip người dùng `.console-user` + cụm điều khiển kỳ/làm mới/đổi người) → `.console-metrics` → `.console-tabs-wrap` → `.console-grid`.
- `.console-metrics`: 4 thẻ đo một hàng (≥1180px), 2 hàng (≥640px), 1 cột dưới 640px. Mỗi thẻ là khối phẳng viền `--color-rule`: chấm trạng thái + nhãn 12px + giá trị mono 30px. Diễn giải chỉ nằm trong `title`/`aria-label`; thẻ có drill thì hiện mũi tên `arrowRight` khi hover.
- `.console-tabs`: underline tab (viền đáy 2px `--color-accent` khi chọn), nhãn ngắn + `.console-tab__badge` đếm dạng pill trung tính. Tối đa 4 tab/vai trò.
- `.console-grid`: lưới 12 cột, block `--full` hoặc `--half`; dưới 900px mọi block xuống `--full`. Block là panel phẳng bo 8px, không bóng.
- Một visual biểu đồ mỗi tab (`.console-block[data-visual]`), đặt cuối lưới, chiếm trọn hàng.

### 4.3 Trang còn lại

- Trang: `.page` chiếm trọn bề rộng khung nội dung (không giới hạn max-width để màn hình rộng không bị chừa lề thừa), đệm 22px 32px 44px (dưới 760px: 20px 16px 40px; dưới 560px: 14px 16px 12px), khoảng cách khối 16px (dưới 560px: 12px); nhịp gọn để nội dung chính nằm trong một màn hình 1440×900.
- Đầu trang: `.masthead` (breadcrumb, tiêu đề, cụm điều khiển bên phải). Không đặt câu mô tả dưới tiêu đề. Dưới 560px đầu trang gói một hàng: tiêu đề 22px + chip nhỏ cùng dòng, các select co đều, nút hành động chính chỉ còn icon 40px (chữ nằm trong `.masthead__action-label` ẩn bằng CSS, `aria-label` giữ nguyên); dưới 390px tiêu đề 20px, select và chip nhỏ hơn nhịp.
- Dải "Cần chú ý": `.attention` nền cam nhạt, tiêu đề bên trái, các ô tín hiệu trắng bên phải (4 ô một hàng khi đủ chỗ; xếp tiêu đề lên trên từ 1220px trở xuống); dưới 560px một cột 4 dòng gọn, mỗi dòng là lưới `mã · tên · giá trị · cờ` không ghi chú/mũi tên; mỗi ô dẫn thẳng tới drill-down.
- Bảng chỉ số: `.kpi-board` + `.kpi-grid` + `.kpi-tile` (Panel flush). Mỗi ô là một nút drill-down: hàng đầu mã + badge trạng thái nhỏ → tên → dòng hai `.kpi-tile__line2` gồm giá trị mono lớn + khối diễn giải `.kpi-tile__meta` (dòng diễn giải + caption ngưỡng nếu không trùng) → thước `.meter__track` có vạch mốc → số bản ghi + mũi tên. Lưới 7 ô từ 1400px; 4 ô từ 761px (ô cuối giãn 2 cột cho kín hàng); 3 ô từ 561px (ô cuối giãn 3 cột); dưới 560px một cột dạng dòng hai tầng: tầng trên mã + tên + badge, tầng dưới giá trị + diễn giải (ẩn caption riêng, ẩn số bản ghi/mũi tên), thanh thước 4px neo đáy mỗi dòng. Khối diễn giải và thước căn cùng đường baseline giữa các ô cùng hàng.
- Cổng C1–C9: `.gate-flow` chia 2 cột (5 + 4) từ 641px trở lên, 1 cột dưới 641px; mỗi dòng giữ mã, tên, cờ SLA, số hồ sơ, thanh và tuổi trung bình/SLA.
- Hồ sơ cần xử lý: bảng `.exceptions-table` đệm ô 8–9px để hiển thị trọn 6 dòng trong một khối thấp; dưới 560px mỗi dòng thành thẻ hai dòng (mã + quá hạn ở trên, nội dung ở dưới), ẩn 3 cột phụ và tiêu đề bảng.
- Thứ tự mobile (≤560px, chỉ áp dụng `.page--project`): dùng `display: contents` cho `.sheet--overview` và `order` để xếp lại thành đầu trang → dải "Cần chú ý" → **biểu đồ S-curve** → bảng chỉ số → cổng kiểm soát → luồng cổng + lý do trả về → hồ sơ cần xử lý; biểu đồ nằm trọn trong màn hình đầu 390×844. DOM và thứ tự tab không đổi, chỉ đổi thứ tự hiển thị.

## 5. Lớp trình bày console cho dashboard vai trò

Domain vẫn là nguồn số duy nhất. `src/domain/roleConsole.ts` là adapter thuần trình bày: nhận `RoleWorkspace` của một vai trò, xuất `RoleConsoleView` rút gọn. Trang `RoleDashboard` chỉ tiêu thụ view này, không đọc workspace thô.

- `compactRoleWorkspace(roleCode, workspace)` map từng metric/function/panel sang nhãn ngắn đã tuyển chọn trong `METRIC_LABELS`, `FUNCTION_LABELS`, `PANEL_LABELS` (khóa `VAI_TRÒ:khóa`), fallback là `shortLabel()`.
- Giới hạn cứng khi cắt: list/timeline ≤ 4 dòng, bars/table ≤ 5 dòng, visual ≤ 1 mỗi tab. Panel vẫn giữ đủ số lượng và `span` như domain.
- Bất biến bắt buộc (test `src/domain/roleConsole.test.mjs` chạy trên cả 24 vai trò): số metric không đổi, **giá trị metric và `drill` sao chép nguyên vẹn**, nhãn/detail khác rỗng, thứ tự panel giữ nguyên, `actionDrill` của panel đúng bằng `action.drill` nguồn, tập drill của các dòng được giữ đúng phần đầu bị cắt. Adapter chỉ được phép làm ngắn chữ và cắt dòng hiển thị — không được đổi số, thêm số, hay bỏ liên kết khoan sâu (UAT-12).
- Nhãn trạng thái rút gọn qua `STATUS_SHORT_LABELS` ("Bị trả lại" → "Trả lại", "Chờ xử lý" → "Chờ"); ngữ nghĩa màu giữ nguyên.

## 6. Thành phần chuẩn

| Thành phần | File / lớp | Quy ước |
| --- | --- | --- |
| Console: thẻ đo | `.console-metrics`, `.console-metric`, `__dot`, `__label`, `__value`, `__unit`, `__go` | 4 → 2 → 1 cột theo chiều rộng; khối phẳng viền `--color-rule`, bo `--radius-md`, không bóng; giá trị mono `--text-3xl` + `tabular`; diễn giải chỉ ở `title`/`aria-label`. |
| Console: tab chức năng | `.console-tabs-wrap`, `.console-tabs`, `.console-tab`, `.console-tab__badge` | `role="tablist"` underline, tab chọn viền đáy 2px `--color-accent`; badge đếm mono nền `--color-surface-3`; ArrowLeft/ArrowRight + roving `tabIndex`. |
| Console: lưới block | `.console-grid`, `.console-block`, `--full`, `--half`, `[data-visual]`, `[data-panel]` | Lưới 12 cột, gap `--space-3`; block half xuống full dưới 900px; visual cuối lưới chiếm trọn hàng. |
| Console: dòng dữ liệu | `.console-feed`, `.console-row`, `__main`, `__title`, `__end`, `__value`, `__cue` | Mỗi dòng là nút khoan sâu (`--static` khi không có drill); nhãn cắt bằng ellipsis, giá trị mono phải tay; mũi tên `__cue` hiện khi hover. |
| Console: thanh so sánh | `.console-bars`, `.console-bar-row`, `__label`, `__track`, `__fill`, `__cue`, `.console-stat-row`, `.console-legend` | Fill tính theo giá trị lớn nhất trong nhóm, màu `--color-bar`; ẩn cue trên mobile. |
| Console: các thể khác | `.console-timeline*`, `.console-steps*`, `.console-checks*`, `.console-matrix__btn`, `.console-action`, `.console-inline-action` | Timeline: ngày mono + badge ngắn. Steps: marker + nhãn, không ghi chú trạng thái. Checks: nhãn + badge, ẩn dòng phụ. Matrix: ô số có nền `--status-*-bg` và là nút drill. |
| Console: chip người dùng | `.console-user`, `__initials`, `__name`, `.console-role-button` | Initials 2 ký tự mono trên `--color-surface-3`, tên 13px; nút đổi vai trò dạng icon `users`. |
| Nút | `.btn`, `.btn--primary`, `.btn--sm` | Cao 40px (34px bản nhỏ), bo 10px, phông 13.5px/600, icon 15–16px. Một nút chính mỗi trang. |

| Nút icon | `.icon-btn` (32px), `.sidebar__tool` (34px) | Bắt buộc `aria-label` + `title`; hover đổi viền sang `--color-accent-border`. |
| Liên kết trong bảng | `.cell-link` | Mono 12.5px, gạch chân mảnh, hover cam. |
| Dropdown | `SelectField` + `.field`, `.select__*` | Listbox tự dựng: nút kích hoạt 40px, menu bo 12px nổi `--shadow-pop`, dấu tích ở mục đang chọn; bàn phím ↑ ↓ Home End Enter Space Esc Tab; click ra ngoài đóng; `aria-haspopup="listbox"`, `aria-activedescendant`. |
| Checkbox | `Checkbox` + `.checkbox__*` | Ô 18px bo 5px, tick trắng trên nền cam khi chọn, focus ring ngoài 2px; dùng cho bộ lọc danh sách (ví dụ "Chỉ dòng cần chú ý" trong hộp thoại khoan sâu). |
| Ô tìm kiếm | `.search`, `.search__input` | Cao 38px, icon kính lúp bên trái, placeholder `--color-muted`. |
| Dấu cập nhật | `RefreshStamp` + `.time-stamp`, `.time-stamp__refresh` | Cụm "Cập nhật 09:20 · 16/12/2026" + nút icon làm mới 36px (xoay icon khi `aria-busy`); đặt đầu cụm điều khiển đầu trang; dưới 560px ẩn chữ, giữ nút làm mới. |
| Chip lọc | `.filter-bar`, `.filter-chip`, `.filter-chip__count` | Nút chip cao 30px bo tròn, viền `--color-rule`; đang chọn dùng `--color-accent-soft` + `--color-accent-border`; số đếm mono bên cạnh. |
| Bảng cuộn trang | `.stack-wrap`, `.stack-table` | Bảng chuẩn nhưng có `data-label` trên từng `td`; dưới 641px mỗi dòng thành thẻ `nhãn: giá trị` (không cuộn ngang), liên kết `.cell-link` cho phép xuống dòng, `td` dùng `overflow-wrap: break-word`. |
| Xem thêm / phân trang | `.load-more`, `.load-more__count`, `.pager`, `.pager__nav`, `.pager__status` | Chân panel sau bảng dài: `.load-more` hiển thị `Hiển thị X / Y` + nút `.btn--sm` tải thêm một lô (Tìm kiếm 20 dòng); `.pager` hiển thị `Hiển thị a đến b / Y` + nút Trước/Sau (disabled ở đầu/cuối) + `Trang x / n` (Công việc của tôi, chọn 10/15/25/50 dòng mỗi trang; nút disabled dùng `.btn:disabled`). Đổi bộ lọc/từ khóa/sắp xếp tự về trang đầu. |
| Khay lọc Công việc của tôi | `.task-controls`, `.filter-bar`, `.task-filters`, `.task-filter-toggle`, `.task-filter-panel`, `.task-sort-field` | Chip lọc một hàng cuộn ngang trên mobile, chip đếm 0 bị vô hiệu; tìm kiếm full-width; dưới 641px các select (bộ môn, cổng, sắp xếp, số dòng) gom vào nút "Bộ lọc" kèm số bộ lọc đang bật, khay mở theo `aria-expanded`; từ 641px khay luôn mở và dropdown sắp xếp ẩn (bấm tiêu đề cột); từ 1200px tiêu đề bảng dính khi cuộn. |
| Ghi chú trang | `.page-note` | Một dòng 12px `--color-muted` dưới cùng trang, nêu phạm vi/nguồn dữ liệu hoặc phần chưa có (ví dụ clash 2027). |
| Nhãn trạng thái | `StatusBadge` + `.badge--{ok,warn,danger,neutral}` | Cao 24px (21px bản nhỏ), bo tròn, viền + chữ + nền cùng họ; luôn có chữ, không chỉ màu. |
| Bảng chỉ số | `KpiCard` + `.kpi-board`, `.kpi-grid`, `.kpi-tile__*` | Panel flush, không bóng; lưới ô dùng đường kẻ 1px `inset` (không tô nền khe để hàng thiếu ô vẫn sạch); badge nhỏ `.badge--sm`; thước `.meter__*` với vạch ngưỡng; caption trùng với diễn giải thì ẩn; ô cuối giãn kín hàng ở lưới 4/3 cột; dưới 560px chuyển dòng hai tầng, thước 4px chạy đáy. |
| Panel | `Panel` + `.panel`, `.panel__head`, `.sheet` | Không bóng; tiêu đề + vùng `actions` bên phải; đầu panel đệm 14px 22px 12px, thân panel đệm dưới 16px; ghép nhiều panel trong `.sheet` (7/5 cột, xuống 1 cột dưới 960px). |
| Bảng | `.data-table`, `.table-wrap`, `.exceptions-table`, `.matrix-table`, `.th-sort` | Nhãn 12px/500, ô 13px, đường kẻ 1px; dòng hover nền `--color-surface-2`; cột số `.align-right.tabular`. Bảng ngoại lệ dùng đệm dọc gọn 8–9px. Ma trận gọn để không cuộn ngang từ 1280px. Cột sắp xếp được dùng nút `.th-sort` trong `th` kèm `aria-sort` và mũi tên; trên mobile chọn kiểu sắp xếp qua `SelectField` trong thanh lọc. |
| Hộp thoại khoan sâu | `Drawer` + `.drawer`, `.drill__*` | Modal giữa màn hình rộng `min(1320px, 100%)`, cao tối đa `min(960px, 100%)`, bo 16px, viền đủ 4 cạnh, nổi `--shadow-pop`; đóng bằng Esc/nút X/click nền, focus trap, khoá cuộn trang (cả `html` lẫn `body`); bảng dùng `width: 100%` và cho phép xuống dòng để hiển thị trọn cột, không cuộn ngang. Cột kết quả/cờ/trạng thái (`result`, `flag`, `status`, `state`) hiển thị bằng `StatusBadge` nhỏ theo màu ngữ nghĩa (Duyệt/Đạt/Trong SLA = xanh, Trả lại/Vượt SLA/lỗi chặn = đỏ, Cảnh báo/≥ 3 vòng = hổ phách, Đang đo nền = trung tính) ở cả bảng lẫn khung chi tiết. Dưới 641px hộp thoại toàn màn hình và mỗi dòng bảng thành thẻ `nhãn: giá trị` (nhãn lấy từ `data-label`). Đầu hộp thoại gồm chip mã, tiêu đề, dòng tóm tắt số; thanh công cụ: tìm kiếm, checkbox lọc, đếm, nút xuất CSV icon. |
| Biểu đồ | `ScurveChart`, `TrendChart` + `.chart*`, `.chart-flag*`, `.chart-tooltip*`, `.chart-legend`, `.legend-line*` | SVG thuần theo chuẩn biểu đồ ở mục 7. |

## 7. Chuẩn biểu đồ

Mọi biểu đồ dùng chung `useChartWidth` + `chart.ts` và các lớp `.chart*`; không tự vẽ trục, chú giải hay tooltip riêng.

- **Khung và tỷ lệ**: `.chart > .chart__plot` đo bề rộng thật bằng `ResizeObserver`; `viewBox` trùng số CSS px nên chữ trục, chấm dữ liệu và nét vẽ không bị thu nhỏ trên màn hình hẹp. Dưới 560px (S-curve) hoặc 460px (xu hướng) chuyển bố cục gọn: ít mốc trục hơn, ẩn cờ "Hiện tại", rút gọn nhãn dự báo; S-curve cao 232px, đầu panel 12px 16px 10px, chú giải cách khung vẽ 10px.
- **Lưới và trục**: một trục y, 3–5 đường lưới ngang `1px solid var(--chart-grid)`, đường gốc `--color-rule-strong`; nhãn trục mono 11px `--chart-axis`; không viền khung biểu đồ, không trục tung thứ hai.
- **Đường dữ liệu**: đường cong monotone (Fritsch–Carlson) trong `chart.ts`, đầu nét bo tròn, dày 2,5–2,75px. Kế hoạch MIDP: chấm `--chart-plan`; thực tế: liền `--chart-actual`; dự báo: nét đứt `--chart-forecast`; xu hướng đúng hạn `--chart-actual`, đạt lần đầu KCS `--chart-pass`. Không gradient, không đổ bóng trên nét dữ liệu.
- **Vùng tô**: S-curve tô nền nhạt dưới đường thực tế (`--chart-actual-soft`) và vùng dự báo từ tuần hiện tại tới tuần hoàn thành (`--chart-forecast-zone`); đặt dưới lưới để lưới luôn đọc được.
- **Mốc và nhãn trực tiếp**: điểm hiện tại có quầng `--chart-halo` và chấm viền; cờ `.chart-flag--now` (mono) và `.chart-flag--forecast` (cam nhạt) nằm trên vùng vẽ; điểm cuối dự báo có vòng tròn; TrendChart ghi số cuối chuỗi bằng `.chart-point-label` đúng màu chuỗi.
- **Rê và tooltip**: đường dóng dọc nét đứt `--chart-crosshair`, chấm phóng to theo từng chuỗi; tooltip `.chart-tooltip` nổi bằng `--shadow-pop`, có chấm màu đầu dòng, tự lật trái/phải theo vị trí trỏ và không che điểm đang xem.
- **Chú giải**: `.chart-legend` đặt dưới khung vẽ, mẫu nét đúng kiểu (chấm/liền/đứt) và đúng màu chuỗi; mỗi biểu đồ có `aria-label` tóm tắt số chính.
- **Màu**: chỉ dùng token `--chart-*` trong `tokens.css`; thêm chuỗi mới thì khai báo token cho cả hai nền trước.

## 8. Trạng thái bắt buộc

Mọi vùng tải dữ liệu có đủ bốn trạng thái: tải (`.skeleton*`, `.spinner`), lỗi (`ErrorState` + nút tải lại), rỗng (`.empty-inline` hoặc `.state-card`), đủ dữ liệu. Nút và ô nhập có hover, active/pressed, focus-visible, disabled (checkbox); nút icon có tooltip qua `title`.

## 9. Áp dụng

- `AppShell` render khung console cho mọi trang: `.app-shell--console` > `Sidebar` (tối) + `.app-console` > `ConsoleTopbar` + `.app-frame`. CSS nạp theo thứ tự `tokens.css` → `app.css` → `console.css`; `console.css` chỉ ghi đè lớp shell/dashboard vai trò, không viết lại token.
- Dashboard vai trò (`PositionsPage` → `RoleDashboard`) là trang console thuần: mọi số liệu vẫn đến từ `RoleWorkspace`, phần rút gọn nằm ở adapter mục 5.
- Trang Dự án (`ProjectDashboardPage`), Điều hành (`ExecutiveDashboardPage`), Công việc của tôi (`MyTasksPage`), Tìm kiếm (`SearchPage`), Chất lượng mô hình (`ModelQualityPage`), Định nghĩa (`DefinitionsPage`) dùng chung `AppShell`, `Panel`, `SelectField`, `StatusBadge`, hộp thoại khoan sâu (`Drawer`), `States`, `.stack-table` và `.filter-chip`.
- Công việc của tôi và Chất lượng mô hình là trang cá nhân/phân tích riêng: thẻ tóm tắt `.stat-strip` mở danh sách bản ghi gốc; dòng bảng mở chi tiết một bản ghi; Tìm kiếm lọc chỉ mục tại chỗ rồi mở bản ghi gốc dạng key–value; cả ba đều dẫn xuất từ cùng bộ bản ghi mô phỏng, không số viết cứng (UAT-12).
- Bộ lọc kỳ/bộ môn lưu trên URL (`ky`, `mon`, `kpi`), mọi thay đổi đi qua `SelectField`.
- Khi thêm thành phần mới: khai báo token trước, dùng lại lớp ở trên hoặc bổ sung vào bảng thành phần và cập nhật tài liệu này trong cùng thay đổi.
