import type { Discipline, GateDefinition, GateId, KpiDefinition, KpiId, StatusLevel } from './types.ts';

export const GATES: readonly GateDefinition[] = [
  { id: 'C1', name: 'Soạn / sửa', slaDays: null, external: false, kcs: false },
  { id: 'C2', name: 'Chủ trì', slaDays: 2, external: false, kcs: false },
  { id: 'C3', name: 'CN_DA ∥ KCS TT', slaDays: 3, external: false, kcs: true },
  { id: 'C4', name: 'LĐ trung tâm', slaDays: 2, external: false, kcs: false },
  { id: 'C5', name: 'KCS Tổng công ty', slaDays: 3, external: false, kcs: true },
  { id: 'C6', name: 'Phát hành nội bộ', slaDays: 1, external: false, kcs: false },
  { id: 'C7', name: 'Thẩm tra', slaDays: null, external: true, kcs: false },
  { id: 'C8', name: 'Thẩm định', slaDays: null, external: true, kcs: false },
  { id: 'C9', name: 'Phê duyệt', slaDays: null, external: true, kcs: false },
];

export const GATE_MAP: Record<GateId, GateDefinition> = GATES.reduce(
  (acc, gate) => {
    acc[gate.id] = gate;
    return acc;
  },
  {} as Record<GateId, GateDefinition>,
);

export const DISCIPLINE_LABELS: Record<Discipline, string> = {
  CAU: 'Cầu',
  DUONG: 'Đường',
  HAM: 'Hầm',
};

export const STATUS_LABELS: Record<StatusLevel, string> = {
  ok: 'Đạt',
  warn: 'Cảnh báo',
  danger: 'Vượt ngưỡng',
  neutral: 'Đang đo nền',
};

export const RETURN_REASON_LABELS: Record<string, string> = {
  R01: 'Sai số liệu tính toán',
  R02: 'Thiếu hồ sơ kèm theo',
  R03: 'Sai quy cách thể hiện',
  R04: 'Không khớp giữa bộ môn',
  R05: 'Sai chuẩn thông tin TEDI',
};

export const ROLE_LABELS: Record<string, string> = {
  QLCL: 'Quản lý chất lượng',
  KS_TH: 'Kỹ sư thiết kế',
  KCS_TT: 'KCS trung tâm',
  CNKS: 'Chủ nhiệm khảo sát',
  'LĐ TT': 'Lãnh đạo trung tâm',
  BIM_COORD: 'Điều phối BIM',
};

export function roleLabel(code: string): string {
  const label = ROLE_LABELS[code];
  return label ? `${code} · ${label}` : code;
}

export const KPI_DEFINITIONS: readonly KpiDefinition[] = [
  {
    code: 'KPI-01',
    id: 'on_time',
    order: 1,
    name: 'Tỷ lệ hồ sơ phát hành đúng hạn',
    shortName: 'Phát hành đúng hạn',
    formula: 'Số hồ sơ đã phát hành trước hoặc đúng hạn kế hoạch / số hồ sơ đến hạn trong kỳ',
    thresholdText: 'Xanh ≥ 90% · Vàng 75–90% · Đỏ < 75%',
    drillTarget: 'Danh sách hồ sơ trễ, số ngày trễ, cổng đang giữ',
    purpose: 'Đo mức đáp ứng hạn giao nộp theo MIDP/TIDP – chỉ số kết quả của tiến độ sản xuất hồ sơ',
    source: 'Hồ sơ chuyển trạng thái Phát hành + hạn MIDP/TIDP (M2)',
    owner: 'Phòng QLCL&NCPT',
    frequency: 'Cập nhật hằng ngày; báo cáo tuần',
    decompose: 'Trung tâm, dự án, bộ môn, cổng',
    risk: 'Hạn MIDP bị điều chỉnh muộn hoặc hồ sơ đóng sớm để “đúng hạn” ảo → đối chiếu kết quả duyệt của Chủ đầu tư',
  },
  {
    code: 'KPI-02',
    id: 'cycle_time',
    order: 2,
    name: 'Thời gian chu trình duyệt theo cổng',
    shortName: 'Chu trình duyệt',
    formula: 'Trung vị và P90 số ngày làm việc từ lúc hồ sơ vào cổng đến lúc duyệt/trả lại',
    thresholdText: 'Theo SLA từng bước của workflow profile; P90 > 6 ngày làm việc là vượt SLA',
    drillTarget: 'Danh sách hồ sơ vượt SLA tại cổng',
    purpose: 'Đo thời gian xử lý thực tế qua các cổng và nhận diện nút thắt',
    source: 'Bảng sự kiện bước workflow + audit trail (M1)',
    owner: 'Phòng QLCL&NCPT',
    frequency: 'Cập nhật hằng ngày; báo cáo tuần',
    decompose: 'Cổng, bộ môn, người duyệt, tổ chức',
    risk: 'Đồng hồ cổng bị dừng sai thời điểm khi hồ sơ bị trả lại; cổng song song tính theo nhánh lâu hơn',
  },
  {
    code: 'KPI-03',
    id: 'first_pass',
    order: 3,
    name: 'Tỷ lệ đạt lần đầu tại kiểm soát nội bộ',
    shortName: 'Đạt lần đầu KCS',
    formula: 'Số lượt hồ sơ qua các cổng KCS không bị trả lại / tổng số lượt hồ sơ vào các cổng đó, trong kỳ',
    thresholdText: 'Chưa đặt ngưỡng – đo nền trong 8 tuần thí điểm (S11–S12) rồi đặt mục tiêu tăng',
    drillTarget: 'Hồ sơ bị trả lại, mã lý do',
    purpose: 'Đo chất lượng hồ sơ trước khi đến KCS; chỉ số dẫn dắt của số vòng trình và trễ hạn',
    source: 'Bảng sự kiện bước workflow (M1)',
    owner: 'Phòng QLCL&NCPT',
    frequency: 'Cập nhật hằng ngày; báo cáo tuần',
    decompose: 'Trung tâm, dự án, bộ môn, loại hồ sơ, mã lý do',
    scope: 'Các bước được gắn nhãn “KCS” trong workflow profile (không cố định C3–C5)',
    viewers: 'QLCL, KCS, lãnh đạo trung tâm, CN_DA (dự án mình)',
    risk: 'KCS duyệt dễ để tăng chỉ số → đối chiếu với tỷ lệ bị trả lại ở thẩm tra/thẩm định',
  },
  {
    code: 'KPI-04',
    id: 'revisions',
    order: 4,
    name: 'Số vòng trình duyệt đến phát hành',
    shortName: 'Số vòng trình duyệt',
    formula: 'Trung bình số lần nộp lại trên mỗi hồ sơ đã phát hành (UAT-19)',
    thresholdText: '≤ 1,5 vòng · Cảnh báo 1,5–2,0 · Vượt ngưỡng > 2,0',
    drillTarget: 'Hồ sơ có ≥ 3 vòng',
    purpose: 'Đo hiệu quả của quá trình rà soát nội bộ: càng nhiều vòng, thời gian chu trình và chi phí sửa càng cao',
    source: 'Thống kê vòng trình duyệt trên nhật ký workflow (1D, UAT-19)',
    owner: 'Phòng QLCL&NCPT',
    frequency: 'Cập nhật hằng ngày; báo cáo tuần',
    decompose: 'Dự án, bộ môn, cổng trả lại, loại hồ sơ',
    risk: 'Chia nhỏ hồ sơ để giảm số vòng → kiểm tra chéo với số bản vẽ trên gói',
  },
  {
    code: 'KPI-05',
    id: 'overdue',
    order: 5,
    name: 'Việc quá hạn đang tồn',
    shortName: 'Việc quá hạn',
    formula: 'Số việc trong Công việc của tôi đã quá hạn, theo cổng và theo tổ chức',
    thresholdText: 'Giảm dần theo tuần; không việc nào quá hạn > 10 ngày',
    drillTarget: 'Danh sách việc, người/đơn vị đang giữ',
    purpose: 'Đo tồn đọng hành động ở từng cổng và từng người giữ việc (ball-in-court)',
    source: 'Công việc của tôi + hạn xử lý theo workflow profile (M1)',
    owner: 'Phòng QLCL&NCPT',
    frequency: 'Cập nhật theo thời gian thực; báo cáo tuần',
    decompose: 'Cổng, tổ chức, người giữ, bộ môn',
    risk: 'Đóng việc hình thức để xóa quá hạn → đối chiếu trạng thái thật của hồ sơ',
  },
  {
    code: 'KPI-06',
    id: 'naming',
    order: 6,
    name: 'Tỷ lệ tuân thủ đặt tên và siêu dữ liệu khi nộp',
    shortName: 'Đặt tên, siêu dữ liệu',
    formula: 'Số hồ sơ chuyển sang Shared đạt đủ quy tắc đặt tên và trường bắt buộc ngay lần đầu / tổng số hồ sơ nộp',
    thresholdText: '≥ 95%',
    drillTarget: 'Hồ sơ bị chặn, trường thiếu',
    purpose: 'Đo mức tuân thủ chuẩn thông tin TEDI ngay tại cổng nộp (WIP → Shared)',
    source: 'Kiểm tra tự động khi nộp hồ sơ (M1, metadata)',
    owner: 'CoreBIM',
    frequency: 'Cập nhật hằng ngày; báo cáo tuần',
    decompose: 'Bộ môn, người nộp, quy tắc vi phạm',
    risk: 'Bỏ qua cảnh báo để chạy tiến độ → chặn cứng khi chuyển trạng thái nếu quy tắc là bắt buộc',
  },
  {
    code: 'KPI-07',
    id: 'ifc',
    order: 7,
    name: 'Tỷ lệ mô hình IFC đạt quy tắc QA/QC TEDI-CS',
    shortName: 'IFC đạt quy tắc',
    formula: 'Số file IFC không có lỗi mức chặn / tổng số file IFC được kiểm tra; kèm số lỗi trên 1.000 đối tượng',
    thresholdText: 'Chưa đặt ngưỡng – đo nền theo bộ quy tắc TEDI-CS trong thí điểm',
    drillTarget: 'Báo cáo QA/QC, đối tượng lỗi',
    purpose: 'Đo chất lượng mô hình theo chuẩn phân loại và quy tắc QA/QC IFC của TEDI',
    source: 'Kiểm tra QA/QC IFC theo bộ quy tắc TEDI-CS (M3)',
    owner: 'CoreBIM',
    frequency: 'Cập nhật theo từng lần kiểm tra mô hình; báo cáo tuần',
    decompose: 'Bộ môn, bộ quy tắc, phiên bản mô hình',
    risk: 'Kiểm tra trên phiên bản cũ → chỉ tính trên revision mới nhất của mỗi file',
  },
];

export const KPI_MAP: Record<KpiId, KpiDefinition> = KPI_DEFINITIONS.reduce(
  (acc, def) => {
    acc[def.id] = def;
    return acc;
  },
  {} as Record<KpiId, KpiDefinition>,
);

export const KPI_ORDER: readonly KpiId[] = KPI_DEFINITIONS.map((d) => d.id);
