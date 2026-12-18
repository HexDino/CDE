import type {
  RoleBarItem,
  RoleDrillRef,
  RoleFunctionTab,
  RoleListItem,
  RoleMatrixCell,
  RoleMatrixRow,
  RoleMetricCard,
  RolePanelBody,
  RolePanelSpec,
  RoleStepItem,
  RoleTimelineItem,
  RoleVisualId,
  RoleWorkspace,
  StatusLevel,
} from './types.ts';

export interface RoleConsoleMetric {
  key: string;
  label: string;
  value: string;
  unit?: string;
  tone: StatusLevel;
  detail: string;
  drill?: RoleDrillRef;
}

export interface RoleConsoleListItem {
  id: string;
  title: string;
  value?: string;
  badge?: string;
  tone: StatusLevel;
  detail: string;
  drill?: RoleDrillRef;
}

export interface RoleConsoleBarItem {
  id: string;
  label: string;
  value: number;
  tone: StatusLevel;
  detail?: string;
  drill?: RoleDrillRef;
}

export interface RoleConsoleTableRow {
  id: string;
  cells: string[];
  tone?: StatusLevel;
}

export interface RoleConsoleTimelineItem {
  id: string;
  date: string;
  title: string;
  badge?: string;
  tone: StatusLevel;
  detail?: string;
  drill?: RoleDrillRef;
}

export interface RoleConsoleStepItem {
  id: string;
  label: string;
  state: RoleStepItem['state'];
  detail?: string;
}

export interface RoleConsoleCheckItem {
  id: string;
  label: string;
  tone: StatusLevel;
  detail?: string;
}

export interface RoleConsoleMatrixRow {
  id: string;
  label: string;
  cells: RoleMatrixCell[];
}

export type RoleConsoleBody =
  | { kind: 'list'; items: RoleConsoleListItem[]; emptyText: string }
  | { kind: 'bars'; items: RoleConsoleBarItem[] }
  | {
      kind: 'table';
      columns: string[];
      align?: ('left' | 'right' | 'center')[];
      rows: RoleConsoleTableRow[];
      emptyText: string;
    }
  | { kind: 'timeline'; items: RoleConsoleTimelineItem[]; emptyText: string }
  | { kind: 'steps'; items: RoleConsoleStepItem[] }
  | { kind: 'checks'; items: RoleConsoleCheckItem[] }
  | { kind: 'matrix'; columns: string[]; rows: RoleConsoleMatrixRow[] };

export interface RoleConsolePanel {
  key: string;
  title: string;
  span: 'full' | 'half';
  body: RoleConsoleBody;
  actionDrill?: RoleDrillRef;
}

export interface RoleConsoleFunctionTab {
  id: string;
  label: string;
  badge?: string;
  panels: RoleConsolePanel[];
  visuals: RoleVisualId[];
}

export interface RoleConsoleView {
  metrics: RoleConsoleMetric[];
  functions: RoleConsoleFunctionTab[];
}

const FUNCTION_LABELS: Record<string, string> = {
  'TGD:tgd-portfolio': 'Điểm nóng',
  'TGD:tgd-intervention': 'Cảnh báo',
  'TGD:tgd-calendar': 'Điều hành',
  'PTLT_QLCL:ptlt_qlcl-intake': 'Tiếp nhận',
  'PTLT_QLCL:ptlt_qlcl-ledger': 'Lưu trữ',
  'PTLT_QLCL:ptlt_qlcl-kcs': 'KCS',
  'QLHD:qlhd-milestones': 'Giao nộp',
  'QLHD:qlhd-penalty': 'Trễ hạn',
  'QLHD:qlhd-acceptance': 'Nghiệm thu',
  'QLCL:qlcl-kcs-desk': 'Bàn KCS',
  'QLCL:qlcl-returns-analysis': 'Trả lại',
  'QLCL:qlcl-sampling': 'Quy trình',
  'GDDH:gddh-progress': 'Tiến độ',
  'GDDH:gddh-gates': 'Cổng',
  'GDDH:gddh-risks': 'Rủi ro',
  'CN_DA:cn_da-midp': 'MIDP',
  'CN_DA:cn_da-gates': 'Cổng',
  'CN_DA:cn_da-blockers': 'Vướng mắc',
  'CNKS:cnks-survey-docs': 'Hồ sơ',
  'CNKS:cnks-survey-returns': 'Trả lại',
  'CNKS:cnks-survey-progress': 'Tiến độ',
  'CNTK:cntk-design-docs': 'Hồ sơ',
  'CNTK:cntk-design-quality': 'Chất lượng',
  'CNTK:cntk-design-issues': 'Vướng mắc',
  'BIM_MGR:bim_mgr-ifc-compliance': 'IFC',
  'BIM_MGR:bim_mgr-ifc-failed': 'Lỗi',
  'BIM_MGR:bim_mgr-bim-coordination': 'Điều phối',
  'LD_DVSX:ld_dvsx-unit-progress': 'Tiến độ',
  'LD_DVSX:ld_dvsx-unit-approval': 'Phê duyệt',
  'LD_DVSX:ld_dvsx-unit-quality': 'Rủi ro',
  'TP_DVSX:tp_dvsx-floor-queue': 'Hàng đợi',
  'TP_DVSX:tp_dvsx-assignment': 'Phân công',
  'TP_DVSX:tp_dvsx-submission-quality': 'Nộp hồ sơ',
  'KCS_TT:kcs_tt-kcs-check': 'Kiểm tra',
  'KCS_TT:kcs_tt-kcs-backlog': 'Tồn đọng',
  'KCS_TT:kcs_tt-kcs-issues': 'Lỗi',
  'PTLT_DVSX:ptlt_dvsx-submission-desk': 'Nộp hồ sơ',
  'PTLT_DVSX:ptlt_dvsx-unit-ledger': 'Phát hành',
  'PTLT_DVSX:ptlt_dvsx-unit-returns': 'Trả lại',
  'CTTK:cttk-chapter-docs': 'Hồ sơ',
  'CTTK:cttk-chapter-lead': 'Xử lý',
  'CTTK:cttk-chapter-gates': 'Chất lượng',
  'KS_TH:ks_th-today': 'Hôm nay',
  'KS_TH:ks_th-returns': 'Trả lại',
  'KS_TH:ks_th-issues': 'Vấn đề',
  'KS_TH:ks_th-submit': 'Trước nộp',
  'BIM_MODELER:bim_modeler-model-fixes': 'Cần sửa',
  'BIM_MODELER:bim_modeler-model-rules': 'Quy tắc',
  'BIM_MODELER:bim_modeler-model-tasks': 'Việc giao',
  'BIM_COORD:bim_coord-clashes': 'Va chạm',
  'BIM_COORD:bim_coord-discipline-coordination': 'Bộ môn',
  'BIM_COORD:bim_coord-coordination-meeting': 'Phiên họp',
  'LD_TP:ld_tp-scope': 'Tài khoản',
  'LD_TP:ld_tp-schedule': 'Lịch nộp',
  'LD_TP:ld_tp-comments': 'Góp ý',
  'CNKS_TP:cnks_tp-package': 'Gói khảo sát',
  'CNKS_TP:cnks_tp-resubmit': 'Nộp lại',
  'CNKS_TP:cnks_tp-milestones': 'Mốc',
  'KS_TH_TP:ks_th_tp-assigned': 'Việc giao',
  'KS_TH_TP:ks_th_tp-submit-guide': 'Checklist',
  'KS_TH_TP:ks_th_tp-notes': 'Ghi chú',
  'THAM_TRA:tham_tra-review-queue': 'Hồ sơ',
  'THAM_TRA:tham_tra-review-notes': 'Góp ý',
  'THAM_TRA:tham_tra-review-schedule': 'Lịch',
  'THAM_DINH:tham_dinh-appraisal-queue': 'Hồ sơ',
  'THAM_DINH:tham_dinh-appraisal-legal': 'Pháp lý',
  'THAM_DINH:tham_dinh-appraisal-conclusion': 'Kết luận',
  'CDE_ADMIN:cde_admin-workflow-ops': 'Workflow',
  'CDE_ADMIN:cde_admin-data-sync': 'Dữ liệu',
  'CDE_ADMIN:cde_admin-catalog': 'Phân quyền',
  'SEC_OFFICER:sec_officer-access-review': 'Phân quyền',
  'SEC_OFFICER:sec_officer-audit-log': 'Nhật ký',
  'SEC_OFFICER:sec_officer-risk-alerts': 'Rủi ro',
};

const PANEL_LABELS: Record<string, string> = {
  'TGD:tgd-disc': 'Điểm nóng',
  'TGD:tgd-returns': 'Trả lại',
  'TGD:tgd-holders': 'Người giữ',
  'TGD:tgd-late': 'Chờ lâu',
  'TGD:tgd-agenda': 'Sự kiện',
  'TGD:tgd-gates': 'Cổng',
  'PTLT_QLCL:ptlt-steps': 'Quy trình',
  'PTLT_QLCL:ptlt-blocked': 'Chặn nộp',
  'PTLT_QLCL:ptlt-ledger': 'Lưu trữ',
  'PTLT_QLCL:ptlt-kcs': 'Chờ KCS',
  'PTLT_QLCL:ptlt-returns': 'Trả lại',
  'QLHD:qlhd-ledger': 'Phụ lục',
  'QLHD:qlhd-late-disc': 'Trễ theo bộ môn',
  'QLHD:qlhd-late-list': 'Hồ sơ trễ',
  'QLHD:qlhd-accept': 'Nghiệm thu',
  'QLHD:qlhd-checks': 'Điều kiện',
  'QLCL:qlcl-kcs-gates': 'Chờ KCS',
  'QLCL:qlcl-failed': 'Trả lại',
  'QLCL:qlcl-disc': 'Chất lượng',
  'QLCL:qlcl-steps': 'Quy trình',
  'QLCL:qlcl-rules': 'Tiêu chí',
  'GDDH:gddh-priority': 'Điểm tắc',
  'GDDH:gddh-gates': 'Cổng',
  'GDDH:gddh-gate-checks': 'Điều kiện',
  'GDDH:gddh-discipline': 'Quá hạn',
  'GDDH:gddh-issues': 'Vấn đề',
  'CN_DA:cnda-midp': 'Mốc MIDP',
  'CN_DA:cnda-midp-due': 'Trễ MIDP',
  'CN_DA:cnda-gates': 'Cổng',
  'CN_DA:cnda-oldest': 'Chờ lâu',
  'CN_DA:cnda-overdue-holder': 'Người giữ',
  'CN_DA:cnda-issues': 'Vấn đề',
  'CNKS:cnks-gates': 'Hồ sơ',
  'CNKS:cnks-queue': 'Chờ nộp',
  'CNKS:cnks-reasons': 'Lý do',
  'CNKS:cnks-returns': 'Trả lại',
  'CNKS:cnks-kcs': 'Lượt KCS',
  'CNKS:cnks-overdue': 'Quá hạn',
  'CNTK:cntk-queue-gates': 'Cổng',
  'CNTK:cntk-design-queue': 'Chờ cổng',
  'CNTK:cntk-quality': 'KCS',
  'CNTK:cntk-kcs-failed': 'Trả lại',
  'CNTK:cntk-overdue-disc': 'Quá hạn',
  'CNTK:cntk-issues': 'Vấn đề',
  'BIM_MGR:bimmgr-discipline': 'IFC',
  'BIM_MGR:bimmgr-rules': 'Quy tắc',
  'BIM_MGR:bimmgr-failed': 'File lỗi',
  'BIM_MGR:bimmgr-rule-table': 'Lỗi chặn',
  'BIM_MGR:bimmgr-clash': 'Va chạm',
  'BIM_MGR:bimmgr-issues': 'Vấn đề',
  'LD_DVSX:lddvsx-week': 'Trả lại',
  'LD_DVSX:lddvsx-overdue': 'Quá hạn',
  'LD_DVSX:lddvsx-pending': 'Chờ duyệt',
  'LD_DVSX:lddvsx-gates': 'Cổng',
  'LD_DVSX:lddvsx-reasons': 'Lý do',
  'LD_DVSX:lddvsx-issues': 'Vấn đề',
  'TP_DVSX:tpdvsx-queue': 'Chờ lâu',
  'TP_DVSX:tpdvsx-queue-gates': 'Hàng đợi',
  'TP_DVSX:tpdvsx-holders': 'Người giữ',
  'TP_DVSX:tpdvsx-overdue-holders': 'Quá hạn',
  'TP_DVSX:tpdvsx-blocked': 'Chặn nộp',
  'TP_DVSX:tpdvsx-returns': 'Trả lại',
  'KCS_TT:kcstt-gates': 'Chờ KCS',
  'KCS_TT:kcstt-failed': 'Trả lại',
  'KCS_TT:kcstt-pending': 'Tồn đọng',
  'KCS_TT:kcstt-overdue': 'Quá hạn',
  'KCS_TT:kcstt-reasons': 'Lý do',
  'KCS_TT:kcstt-issues': 'Vấn đề',
  'PTLT_DVSX:ptltdvsx-checks': 'Kiểm tra',
  'PTLT_DVSX:ptltdvsx-blocked': 'Chặn nộp',
  'PTLT_DVSX:ptltdvsx-ledger': 'Phát hành',
  'PTLT_DVSX:ptltdvsx-archive': 'Đối chiếu',
  'PTLT_DVSX:ptltdvsx-returns': 'Trả lại',
  'PTLT_DVSX:ptltdvsx-reasons': 'Lý do',
  'CTTK:cttk-queue': 'Chờ trình',
  'CTTK:cttk-overdue': 'Quá hạn',
  'CTTK:cttk-issues': 'Vấn đề',
  'CTTK:cttk-returns': 'Trả lại',
  'CTTK:cttk-reasons': 'Lý do',
  'CTTK:cttk-checks': 'Điều kiện',
  'KS_TH:ksth-pending': 'Chờ tôi',
  'KS_TH:ksth-overdue': 'Quá hạn',
  'KS_TH:ksth-returns': 'Trả lại',
  'KS_TH:ksth-return-reasons': 'Lý do',
  'KS_TH:ksth-issues': 'Vấn đề',
  'KS_TH:ksth-overdue-gates': 'Theo cổng',
  'KS_TH:ksth-steps': 'Quy trình',
  'KS_TH:ksth-checks': 'Checklist',
  'BIM_MODELER:bimmodeler-failed': 'Cần sửa',
  'BIM_MODELER:bimmodeler-discipline': 'Đạt',
  'BIM_MODELER:bimmodeler-checks': 'Quy tắc',
  'BIM_MODELER:bimmodeler-errors': 'Lỗi chặn',
  'BIM_MODELER:bimmodeler-overdue': 'Quá hạn',
  'BIM_MODELER:bimmodeler-issues': 'Vấn đề',
  'BIM_COORD:bimcoord-clash': 'Va chạm',
  'BIM_COORD:bimcoord-clash-list': 'Cần điều phối',
  'BIM_COORD:bimcoord-discipline': 'Vấn đề',
  'BIM_COORD:bimcoord-scope': 'Phạm vi',
  'BIM_COORD:bimcoord-timeline': 'Diễn biến',
  'BIM_COORD:bimcoord-prepare': 'Chuẩn bị',
  'LD_TP:ldtp-scope': 'Tài khoản',
  'LD_TP:ldtp-records': 'Hồ sơ',
  'LD_TP:ldtp-schedule': 'Lịch nộp',
  'LD_TP:ldtp-returns': 'Trả lại',
  'LD_TP:ldtp-issues': 'Vấn đề',
  'CNKS_TP:cnkstp-records': 'Hồ sơ',
  'CNKS_TP:cnkstp-gates': 'Cổng',
  'CNKS_TP:cnkstp-steps': 'Quy trình',
  'CNKS_TP:cnkstp-returns': 'Trả lại',
  'CNKS_TP:cnkstp-timeline': 'Mốc',
  'KS_TH_TP:ksthtp-tasks': 'Việc giao',
  'KS_TH_TP:ksthtp-overdue': 'Quá hạn',
  'KS_TH_TP:ksthtp-guide': 'Checklist',
  'KS_TH_TP:ksthtp-reasons': 'Lý do',
  'KS_TH_TP:ksthtp-issues': 'Ghi chú',
  'KS_TH_TP:ksthtp-notes-check': 'Xử lý',
  'THAM_TRA:thamtb-recv': 'Chờ thẩm tra',
  'THAM_TRA:thamtb-overdue': 'Quá hạn',
  'THAM_TRA:thamtb-rules': 'Nguyên tắc',
  'THAM_TRA:thamtb-returns': 'Trả lại',
  'THAM_TRA:thamtb-schedule': 'Lịch',
  'THAM_DINH:thamdinh-recv': 'Chờ thẩm định',
  'THAM_DINH:thamdinh-overdue': 'Quá hạn',
  'THAM_DINH:thamdinh-docs': 'Hồ sơ',
  'THAM_DINH:thamdinh-returns': 'Trả lại',
  'THAM_DINH:thamdinh-flow': 'Quy trình',
  'THAM_DINH:thamdinh-basis': 'Căn cứ',
  'CDE_ADMIN:cdeadmin-gates': 'Workflow',
  'CDE_ADMIN:cdeadmin-config': 'Cấu hình',
  'CDE_ADMIN:cdeadmin-volume': 'Dữ liệu',
  'CDE_ADMIN:cdeadmin-sync-log': 'Đồng bộ',
  'CDE_ADMIN:cdeadmin-groups': 'Nhóm',
  'CDE_ADMIN:cdeadmin-group-table': 'Phân loại',
  'SEC_OFFICER:sec-groups': 'Vai trò',
  'SEC_OFFICER:sec-controls': 'An toàn',
  'SEC_OFFICER:sec-timeline': 'Sự kiện',
  'SEC_OFFICER:sec-audit-returns': 'Trả lại',
  'SEC_OFFICER:sec-audit-checks': 'Đối chiếu',
  'SEC_OFFICER:sec-issue-age': 'Nhóm tuổi',
  'SEC_OFFICER:sec-issue-list': 'Tồn lâu',
};

const METRIC_LABELS: Record<string, Record<string, string>> = {
  TGD: { pending: 'Chờ duyệt', 'on-time': 'Đúng hạn', 'first-pass': 'Đạt ngay', issues: 'Vấn đề mở' },
  PTLT_QLCL: { docs: 'Đã lưu', naming: 'Chặn nộp', pending: 'Chờ KCS', returns: 'Trả lại' },
  QLHD: { due: 'Đến hạn', 'on-time': 'Đúng hạn', late: 'Trễ nhiều', g4: 'Thiếu POI' },
  QLCL: { 'first-pass': 'Đạt ngay', returns: 'Trả lại', reason: 'Lý do chính', naming: 'Đạt tên' },
  GDDH: { pending: 'Chờ duyệt', overdue: 'Quá hạn', returns: 'Trả lại', g4: 'Thiếu POI' },
  CN_DA: { midp: 'MIDP', c1: 'Cổng C1', c3: 'Cổng C3', overdue: 'Quá hạn' },
  CNKS: { overdue: 'Quá hạn', returns: 'Trả lại', queue: 'Chờ cổng' },
  CNTK: { overdue: 'Quá hạn', returns: 'Trả lại', r01: 'R01' },
  BIM_MGR: { ifc: 'IFC đạt', 'ifc-failed': 'File lỗi', naming: 'Đạt tên', issues: 'Vấn đề' },
  LD_DVSX: { pending: 'Chờ duyệt', overdue: 'Quá hạn', returns: 'Trả lại', issues: 'Vấn đề' },
  TP_DVSX: { c1: 'Cổng C1', c2: 'Cổng C2', returns: 'Trả lại', overdue: 'Quá hạn' },
  KCS_TT: { pending: 'Chờ KCS', overdue: 'Quá hạn', 'first-pass': 'Trả lại đầu' },
  PTLT_DVSX: { naming: 'Metadata', blocked: 'Chặn nộp', returns: 'Trả lại' },
  CTTK: { pending: 'Chờ trình', issues: 'Vấn đề', returns: 'Trả lại', overdue: 'Quá hạn' },
  KS_TH: { overdue: 'Quá hạn', pending: 'Chờ tôi', returns: 'Trả lại', issues: 'Vấn đề' },
  BIM_MODELER: { 'ifc-failed': 'Cần sửa', 'ifc-errors': 'Lỗi chặn', naming: 'Chặn tên' },
  BIM_COORD: { issues: 'Vấn đề', clash: 'Va chạm', age: 'Tồn lâu' },
  LD_TP: { pending: 'Được giao', overdue: 'Quá hạn', returns: 'Trả lại' },
  CNKS_TP: { submit: 'Phải nộp', overdue: 'Quá hạn', returns: 'Trả lại' },
  KS_TH_TP: { tasks: 'Việc giao', overdue: 'Quá hạn', returns: 'Trả lại' },
  THAM_TRA: { pending: 'Chờ thẩm tra', overdue: 'Quá hạn', 'assigned-returns': 'Từng trả lại' },
  THAM_DINH: { pending: 'Chờ thẩm định', overdue: 'Quá hạn', issues: 'Vấn đề', returns: 'Trả lại' },
  CDE_ADMIN: { roles: 'Vai trò', records: 'Bản ghi', queue: 'Hàng đợi', sync: 'ERP' },
  SEC_OFFICER: { org: 'Toàn TCT', outside: 'Ngoài ERP', returns: 'Trả lại', issues: 'Vấn đề' },
};

const STATUS_SHORT_LABELS: Record<string, string> = {
  'Bị trả lại': 'Trả lại',
  'Trả lại lần đầu': 'Trả lại',
  'Hồ sơ trả lại': 'Trả lại',
  'Chờ xử lý': 'Chờ',
  'Đang mở': 'Mở',
  'Vượt SLA': 'Vượt',
  'Trong SLA': 'SLA',
  'Đang xử lý': 'Đang làm',
  'Cần bổ sung': 'Bổ sung',
};

const VISUAL_LABELS: Record<RoleVisualId, string> = {
  trends: 'Xu hướng',
  scurve: 'MIDP',
  matrix: 'Ma trận',
  queue: 'Hàng đợi',
  returns: 'Trả lại',
  gates: 'Cổng',
  quality: 'Chất lượng',
  rules: 'Quy tắc',
};

function shortLabel(value: string): string {
  const words = value.split(/\s+/).filter(Boolean);
  return words.slice(0, 3).join(' ');
}

function compactStatusLabel(label: string | undefined): string | undefined {
  if (!label) return undefined;
  if (STATUS_SHORT_LABELS[label]) return STATUS_SHORT_LABELS[label];
  if (label.length <= 12) return label;
  return label.split(' · ')[0];
}

function compactMetric(roleCode: string, item: RoleMetricCard): RoleConsoleMetric {
  return {
    key: item.key,
    label: METRIC_LABELS[roleCode]?.[item.key] ?? shortLabel(item.label),
    value: item.value,
    ...(item.unit ? { unit: item.unit } : {}),
    tone: item.tone ?? 'neutral',
    detail: item.sub,
    ...(item.drill ? { drill: item.drill } : {}),
  };
}

function compactListItem(item: RoleListItem): RoleConsoleListItem {
  return {
    id: item.id,
    title: item.title,
    ...(item.side ? { value: item.side } : {}),
    ...(item.status ? { badge: compactStatusLabel(item.status) } : {}),
    tone: item.tone ?? 'neutral',
    detail: item.meta,
    ...(item.drill ? { drill: item.drill } : {}),
  };
}

function compactBarItem(index: number, item: RoleBarItem): RoleConsoleBarItem {
  return {
    id: `${item.label}-${index}`,
    label: item.label,
    value: item.value,
    tone: item.tone ?? 'neutral',
    ...(item.sub ? { detail: item.sub } : {}),
    ...(item.drill ? { drill: item.drill } : {}),
  };
}

function compactTimelineItem(item: RoleTimelineItem): RoleConsoleTimelineItem {
  return {
    id: item.id,
    date: item.date,
    title: item.title,
    ...(item.status ? { badge: compactStatusLabel(item.status) } : {}),
    tone: item.tone ?? 'neutral',
    ...(item.meta ? { detail: item.meta } : {}),
    ...(item.drill ? { drill: item.drill } : {}),
  };
}

function compactStepItem(item: RoleStepItem): RoleConsoleStepItem {
  return {
    id: item.id,
    label: item.label,
    state: item.state,
    ...(item.meta ? { detail: item.meta } : {}),
  };
}

function compactMatrixRow(row: RoleMatrixRow): RoleConsoleMatrixRow {
  return { id: row.id, label: row.label, cells: row.cells };
}

function limitItems<T>(items: T[], limit: number): T[] {
  return items.slice(0, limit);
}

function compactBody(body: RolePanelBody): RoleConsoleBody {
  if (body.kind === 'list') {
    return { kind: 'list', items: limitItems(body.items.map(compactListItem), 4), emptyText: body.emptyText };
  }

  if (body.kind === 'bars') {
    return {
      kind: 'bars',
      items: limitItems(
        body.items.map((item, index) => compactBarItem(index, item)),
        5,
      ),
    };
  }

  if (body.kind === 'table') {
    return {
      kind: 'table',
      columns: body.columns,
      ...(body.align ? { align: body.align } : {}),
      rows: limitItems(body.rows, 5),
      emptyText: body.emptyText ?? 'Chưa có dữ liệu',
    };
  }

  if (body.kind === 'timeline') {
    return {
      kind: 'timeline',
      items: limitItems(body.items.map(compactTimelineItem), 4),
      emptyText: body.emptyText,
    };
  }

  if (body.kind === 'steps') {
    return { kind: 'steps', items: body.items.map(compactStepItem) };
  }

  if (body.kind === 'checks') {
    return {
      kind: 'checks',
      items: body.items.map((item, index) => ({
        id: `${item.label}-${index}`,
        label: item.label,
        tone: item.tone ?? 'neutral',
        ...(item.sub ? { detail: item.sub } : {}),
      })),
    };
  }

  return {
    kind: 'matrix',
    columns: body.columns,
    rows: body.rows.map(compactMatrixRow),
  };
}

function compactPanel(roleCode: string, spec: RolePanelSpec): RoleConsolePanel {
  return {
    key: spec.key,
    title: PANEL_LABELS[`${roleCode}:${spec.key}`] ?? shortLabel(spec.title),
    span: spec.span,
    body: compactBody(spec.body),
    ...(spec.action ? { actionDrill: spec.action.drill } : {}),
  };
}

function compactFunction(roleCode: string, tab: RoleFunctionTab): RoleConsoleFunctionTab {
  return {
    id: tab.id,
    label: FUNCTION_LABELS[`${roleCode}:${tab.id}`] ?? shortLabel(tab.label),
    ...(tab.badge ? { badge: tab.badge } : {}),
    panels: tab.panels.map((spec) => compactPanel(roleCode, spec)),
    visuals: (tab.visuals ?? []).slice(0, 1),
  };
}

export function compactRoleWorkspace(roleCode: string, workspace: RoleWorkspace): RoleConsoleView {
  return {
    metrics: workspace.metrics.map((item) => compactMetric(roleCode, item)),
    functions: workspace.functions.map((tab) => compactFunction(roleCode, tab)),
  };
}

export function roleVisualLabel(visual: RoleVisualId): string {
  return VISUAL_LABELS[visual];
}
