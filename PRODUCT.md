# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Lãnh đạo trung tâm, chủ nhiệm dự án, cán bộ QLCL và ban điều hành Tổng công ty TEDI – những người họp giao ban tuần và theo dõi tiến độ hồ sơ thiết kế (cầu, đường, hầm) trên CDE.

## Product Purpose

Dashboard chỉ số vận hành TEDI CDE: mỗi tuần trả lời ngay "tuần này có gì bất thường, nằm ở khâu nào, hồ sơ nào đang giữ" qua 7 chỉ số KPI-01…KPI-07 và ma trận điều hành Tổng công ty, rồi cho khoan sâu tới từng bản ghi gốc.

## Positioning

Mọi con số hiển thị đều được tính từ cùng tập bản ghi gốc với danh sách drill-down (khớp 100% – UAT-12); màu chỉ xuất hiện khi chạm/vượt ngưỡng; không xếp hạng cá nhân; ngày làm việc theo lịch TEDI, C7–C9 là thời gian chờ bên ngoài.

## Operating Context

Họp giao ban tuần, xem trên màn hình văn phòng và máy chiếu, có khi in báo cáo tuần; người xem cần đọc nhanh chỉ số nào đang đỏ, bấm vào để xem danh sách hồ sơ và mở chi tiết một bản ghi.

## Capabilities and Constraints

- 6 mục điều hướng: Tổng quan Tổng công ty, Dự án, Công việc của tôi, Tìm kiếm, Chất lượng mô hình, Định nghĩa chỉ số.
- Dashboard dự án: 7 thẻ chỉ số, lọc kỳ báo cáo và bộ môn (lưu trên URL), S-curve MIDP có dự báo, cổng kiểm soát G1/G4/G5/G6, issue, hồ sơ theo cổng C1–C9, Pareto lý do trả lại, bảng hồ sơ cần xử lý, xuất báo cáo tuần HTML.
- Dashboard điều hành: 4 thẻ tổng hợp, ma trận 7 chỉ số × 6 dự án, hàng đợi theo trung tâm, xu hướng 8 tuần, xuất CSV.
- Công việc của tôi: hàng đợi cá nhân theo vai trò minh họa (KS_TH · TT Cầu) gồm việc quá hạn, hồ sơ chờ xử lý tại cổng, hồ sơ bị trả lại theo bộ môn và issue được giao; lọc theo loại, mở chi tiết bản ghi gốc; ghi rõ chỉ hiển thị cho chính vị trí đó và quản lý trực tiếp.
- Chất lượng mô hình (bảng theo dõi S9): tuân thủ naming/metadata (KPI-06), IFC đạt rule TEDI-CS (KPI-07) kèm lỗi/1.000 đối tượng, chất lượng theo bộ môn, bộ rule, file IFC lỗi chặn và hồ sơ bị chặn; clash và phủ mã TEDI-CS ghi rõ thuộc 2027.
- Tìm kiếm: chỉ mục hồ sơ nộp, hồ sơ bị trả lại, hồ sơ quá hạn, mô hình IFC và issue của kỳ đang chọn; lọc theo loại, bộ môn, cổng kiểm soát; bấm kết quả mở bản ghi gốc.
- Drill-down từ mọi con số tới danh sách bản ghi, chi tiết bản ghi, tìm kiếm trong danh sách, xuất CSV.
- Dữ liệu minh họa có kiểu; sẵn sàng thay bằng lớp HTTP (KpiRepository).
- Sáng/tối, responsive tới 390px, bàn phím đầy đủ.
- Tài liệu nguồn: 4 DOCX phân tích, PDF mockup 2 trang và 2 ảnh chụp mockup trong thư mục cha.

## Brand Commitments

Tên TEDI CDE; màu cam TEDI hiện có trên wordmark; tiếng Việt là ngôn ngữ giao diện.

## Evidence on Hand

Bộ tài liệu phân tích chỉ số và mockup gốc trong `D:\hung\Workspace\CDE`; dữ liệu mẫu 3 kỳ 2026-T51/T50/T49 và 6 dự án điều hành trong `src/data/mock/fixtures.ts`.

## Product Principles

1. Một câu trả lời rõ ở đầu trang: chỉ số nào cần xử lý trước.
2. Con số và danh sách luôn khớp nhau tuyệt đối.
3. Màu có nghĩa: chỉ tô khi chạm ngưỡng, còn lại để chữ và đường kẻ làm việc.
4. Đọc được ở khoảng cách phòng họp, thao tác được bằng bàn phím.
5. Không biểu đồ trang trí, không xếp hạng cá nhân.

## Accessibility & Inclusion

WCAG AA cho chữ và trạng thái; không phụ thuộc màu đơn thuần (luôn có nhãn trạng thái); tôn trọng prefers-reduced-motion.
