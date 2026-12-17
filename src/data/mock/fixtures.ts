import type {
  CenterQueueRecord,
  Discipline,
  ExecutiveDataset,
  GateComplianceItem,
  GateId,
  GateQueueRecord,
  GateVisitRecord,
  IfcCheckRecord,
  IssueRecord,
  KcsVisitRecord,
  KpiSnapshot,
  MidpCurve,
  MidpPoint,
  NamingSubmissionRecord,
  OnTimeRecord,
  OverdueTaskRecord,
  PendingApprovalRecord,
  ProjectDataset,
  PublishedRoundRecord,
  ReturnEventRecord,
} from '../../domain/types.ts';
import { GATE_MAP } from '../../domain/kpiDefinitions.ts';

export const PERIOD_IDS = ['2026-T51', '2026-T50', '2026-T49'] as const;

interface PeriodMeta {
  id: string;
  label: string;
  prevLabel: string | null;
  updatedAt: string;
  currentWeekIndex: number;
}

export const PERIOD_META: Record<string, PeriodMeta> = {
  '2026-T51': {
    id: '2026-T51',
    label: 'Tuần 51/2026',
    prevLabel: 'Tuần 50/2026',
    updatedAt: '09:20 · 16/12/2026',
    currentWeekIndex: 51,
  },
  '2026-T50': {
    id: '2026-T50',
    label: 'Tuần 50/2026',
    prevLabel: 'Tuần 49/2026',
    updatedAt: '09:15 · 09/12/2026',
    currentWeekIndex: 50,
  },
  '2026-T49': {
    id: '2026-T49',
    label: 'Tuần 49/2026',
    prevLabel: null,
    updatedAt: '09:10 · 02/12/2026',
    currentWeekIndex: 49,
  },
};

const DISC_CYCLE: Discipline[] = ['CAU', 'CAU', 'DUONG', 'CAU', 'HAM'];

const TITLES: { title: string; discipline: Discipline }[] = [
  { title: 'Bản vẽ kết cấu trụ T3', discipline: 'CAU' },
  { title: 'Thuyết minh tính toán dầm Super-T', discipline: 'CAU' },
  { title: 'Bình đồ tuyến Km1+200 – Km2+000', discipline: 'DUONG' },
  { title: 'Trắc dọc nhánh rẽ', discipline: 'CAU' },
  { title: 'Báo cáo thủy văn cầu', discipline: 'HAM' },
  { title: 'Mô hình IFC kết cấu phần dưới', discipline: 'CAU' },
  { title: 'Bản vẽ cốt thép bệ trụ M1', discipline: 'CAU' },
  { title: 'Thuyết minh nền đường đoạn Km3', discipline: 'HAM' },
  { title: 'Bản vẽ thoát nước dọc Km0–Km2', discipline: 'DUONG' },
  { title: 'Báo cáo địa chất công trình', discipline: 'DUONG' },
  { title: 'Bản vẽ kết cấu nhịp cầu vượt', discipline: 'CAU' },
  { title: 'Hồ sơ an toàn giao thông đoạn Km2–Km4', discipline: 'CAU' },
  { title: 'Bản vẽ trắc ngang chi tiết', discipline: 'CAU' },
  { title: 'Thuyết minh biện pháp thi công', discipline: 'DUONG' },
  { title: 'Bản vẽ hệ thống chiếu sáng', discipline: 'DUONG' },
  { title: 'Hồ sơ PCCC cầu vượt', discipline: 'HAM' },
  { title: 'Bảng tính khối lượng phần cầu', discipline: 'CAU' },
  { title: 'Bản vẽ kết cấu mố M2', discipline: 'CAU' },
  { title: 'Thuyết minh tính toán bản mặt cầu', discipline: 'CAU' },
  { title: 'Bản vẽ kết cấu trụ T5', discipline: 'CAU' },
  { title: 'Báo cáo tính toán xử lý nền đất yếu', discipline: 'CAU' },
  { title: 'Bản vẽ bố trí chung cầu vượt N3', discipline: 'CAU' },
  { title: 'Bản vẽ cấu tạo gối cầu', discipline: 'CAU' },
  { title: 'Thuyết minh tính toán mố trụ', discipline: 'CAU' },
  { title: 'Bản vẽ rải nhựa mặt đường', discipline: 'DUONG' },
  { title: 'Báo cáo khảo sát địa hình', discipline: 'DUONG' },
  { title: 'Bản vẽ gia cố mái taluy', discipline: 'DUONG' },
  { title: 'Thiết kế hệ thống hầm chui', discipline: 'HAM' },
  { title: 'Báo cáo thông gió hầm', discipline: 'HAM' },
  { title: 'Bản vẽ kết cấu hầm', discipline: 'HAM' },
];

const CODE_BY_DISC: Record<Discipline, string> = { CAU: 'KC', DUONG: 'DU', HAM: 'HM' };
const TYPE_BY_INDEX = ['BV', 'TM', 'BC', 'MH', 'BV', 'TM'] as const;

function docId(base: number, i: number, disc: Discipline): string {
  const type = TYPE_BY_INDEX[i % TYPE_BY_INDEX.length];
  return `TEDI-${CODE_BY_DISC[disc]}-${type}-${String(base + i)}`;
}

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
}

/* ------------------------------------------------------------------ */
/* KPI-01 · Hồ sơ theo hạn phát hành                                   */
/* ------------------------------------------------------------------ */

const LATE_SPEC: Record<number, { daysLate: number; gate: GateId; role: string; unit: string }> = {
  2: { daysLate: 7, gate: 'C5', role: 'QLCL', unit: 'QLCL' },
  10: { daysLate: 4, gate: 'C1', role: 'KS_TH', unit: 'KS_TH' },
  15: { daysLate: 2, gate: 'C3', role: 'KCS_TT', unit: 'KCS_TT' },
  20: { daysLate: 1, gate: 'C2', role: 'CNKS', unit: 'CNKS' },
};

function buildOnTime(periodId: string): OnTimeRecord[] {
  const stillLate =
    periodId === '2026-T51' ? [2, 10, 15, 20] : periodId === '2026-T50' ? [2, 10, 15] : [2, 10];
  return TITLES.slice(0, 22).map((item, i) => {
    const plannedDate = addDays('2026-11-02', i * 2);
    const late = stillLate.includes(i) && LATE_SPEC[i] !== undefined;
    const spec = LATE_SPEC[i];
    const onTime = !late;
    const publishedDate = onTime ? addDays(plannedDate, -1) : addDays(plannedDate, spec.daysLate);
    return {
      id: docId(1000, i, item.discipline),
      title: item.title,
      discipline: item.discipline,
      plannedDate,
      publishedDate,
      onTime,
      daysLate: late ? spec.daysLate : 0,
      holdingGate: late ? spec.gate : null,
      holderRole: late ? spec.role : '—',
      holderUnit: late ? spec.unit : '—',
    };
  });
}

/* ------------------------------------------------------------------ */
/* KPI-02 · Lượt qua cổng nội bộ (thời gian chu trình)                  */
/* ------------------------------------------------------------------ */

const VISIT_DURATIONS = [1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 6, 7, 8, 9, 9, 9];
const VISIT_GATES: GateId[] = [
  'C2', 'C3', 'C4', 'C5', 'C6', 'C2', 'C3', 'C5', 'C2', 'C4',
  'C3', 'C5', 'C2', 'C3', 'C5', 'C6', 'C3', 'C5', 'C2', 'C3',
];
const VISIT_RETURNED = new Set([3, 11, 15, 19]);

function buildGateVisits(): GateVisitRecord[] {
  return VISIT_DURATIONS.map((workingDays, i) => {
    const discipline = DISC_CYCLE[i % DISC_CYCLE.length];
    const gate = VISIT_GATES[i];
    const item = TITLES[(i + 2) % TITLES.length];
    const enteredDate = addDays('2026-11-16', i);
    return {
      id: `GV-${String(i + 1).padStart(4, '0')}`,
      docId: docId(2000, i, discipline),
      title: item.title,
      discipline,
      gate,
      enteredDate,
      completedDate: addDays(enteredDate, Math.round(workingDays)),
      workingDays,
      result: VISIT_RETURNED.has(i) ? 'returned' : 'approved',
      slaDays: GATE_MAP[gate].slaDays,
    };
  });
}

/* ------------------------------------------------------------------ */
/* KPI-03 · Lượt qua cổng KCS                                          */
/* ------------------------------------------------------------------ */

const KCS_PERIOD_SPEC: Record<string, { total: number; failed: number[] }> = {
  '2026-T51': { total: 25, failed: [4, 8, 12, 16, 18, 20, 22, 24] },
  '2026-T50': { total: 26, failed: [4, 8, 12, 16, 18, 20, 22, 24, 25] },
  '2026-T49': { total: 25, failed: [4, 8, 12, 16, 18, 20, 22] },
};

const KCS_REASON_CYCLE = ['R01', 'R01', 'R02', 'R03', 'R01', 'R04', 'R02', 'R05', 'R01'];

function buildKcsVisits(periodId: string): KcsVisitRecord[] {
  const spec = KCS_PERIOD_SPEC[periodId] ?? KCS_PERIOD_SPEC['2026-T51'];
  const out: KcsVisitRecord[] = [];
  let failOrder = 0;
  for (let i = 0; i < spec.total; i += 1) {
    const discipline = DISC_CYCLE[i % DISC_CYCLE.length];
    const item = TITLES[(i + 5) % TITLES.length];
    const failed = spec.failed.includes(i);
    const reasonCode = failed ? KCS_REASON_CYCLE[failOrder % KCS_REASON_CYCLE.length] : null;
    if (failed) failOrder += 1;
    out.push({
      id: `KCS-${periodId}-${String(i + 1).padStart(3, '0')}`,
      docId: docId(3000, i, discipline),
      title: item.title,
      discipline,
      gate: i % 2 === 0 ? 'C3' : 'C5',
      firstPass: !failed,
      reasonCode,
      date: addDays('2026-11-18', i),
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* KPI-04 · Số vòng trình duyệt                                         */
/* ------------------------------------------------------------------ */

function buildPublishedRounds(): PublishedRoundRecord[] {
  return Array.from({ length: 25 }, (_, i) => {
    const discipline = DISC_CYCLE[i % DISC_CYCLE.length];
    const item = TITLES[i % TITLES.length];
    const rounds = i < 17 ? 1 : i === 17 ? 2 : 3;
    return {
      id: `PUB-${String(i + 1).padStart(3, '0')}`,
      docId: docId(4000, i, discipline),
      title: item.title,
      discipline,
      rounds,
      publishedDate: addDays('2026-11-20', i),
    };
  });
}

/* ------------------------------------------------------------------ */
/* KPI-05 · Việc quá hạn đang tồn                                      */
/* ------------------------------------------------------------------ */

const DOC_TASKS: OverdueTaskRecord[] = [
  {
    id: 'T-DOC-01',
    title: 'Bản vẽ kết cấu trụ T3',
    docId: 'TEDI-KC-BV-0112',
    revision: 'P03',
    gate: 'C5',
    gateLabel: 'C5 · KCS TCT',
    holderRole: 'QLCL',
    holderUnit: 'QLCL',
    discipline: 'CAU',
    daysOverdue: 12,
    isDocument: true,
  },
  {
    id: 'T-DOC-02',
    title: 'Thuyết minh tính toán dầm Super-T',
    docId: 'TEDI-KC-TM-0004',
    revision: 'P02',
    gate: 'C5',
    gateLabel: 'C5 · KCS TCT',
    holderRole: 'QLCL',
    holderUnit: 'QLCL',
    discipline: 'CAU',
    daysOverdue: 11,
    isDocument: true,
  },
  {
    id: 'T-DOC-03',
    title: 'Bình đồ tuyến Km1+200 – Km2+000',
    docId: 'TEDI-DU-BV-0031',
    revision: 'P04',
    gate: 'C1',
    gateLabel: 'C1 · Sửa sau trả lại',
    holderRole: 'KS_TH',
    holderUnit: 'KS_TH',
    discipline: 'DUONG',
    daysOverdue: 10,
    isDocument: true,
  },
  {
    id: 'T-DOC-04',
    title: 'Mô hình IFC kết cấu phần dưới',
    docId: 'TEDI-KC-MH-0002',
    revision: 'P01',
    gate: 'C3',
    gateLabel: 'C3 · KCS TT',
    holderRole: 'KCS_TT',
    holderUnit: 'KCS_TT',
    discipline: 'CAU',
    daysOverdue: 6,
    isDocument: true,
  },
  {
    id: 'T-DOC-05',
    title: 'Báo cáo thủy văn cầu',
    docId: 'TEDI-TN-BC-0007',
    revision: 'P02',
    gate: 'C2',
    gateLabel: 'C2 · Chủ trì',
    holderRole: 'CNKS',
    holderUnit: 'CNKS',
    discipline: 'CAU',
    daysOverdue: 4,
    isDocument: true,
  },
  {
    id: 'T-DOC-06',
    title: 'Trắc dọc nhánh rẽ',
    docId: 'TEDI-DU-BV-0045',
    revision: 'P01',
    gate: 'C4',
    gateLabel: 'C4 · LĐ trung tâm',
    holderRole: 'LĐ TT',
    holderUnit: 'LĐ TT',
    discipline: 'DUONG',
    daysOverdue: 2,
    isDocument: true,
  },
];

const OTHER_TASKS_BASE: Array<{ title: string; role: string; unit: string; disc: Discipline; days: number }> = [
  { title: 'Cập nhật danh mục MIDP gói thầu', role: 'CN_DA', unit: 'TT Cầu', disc: 'CAU', days: 14 },
  { title: 'Hoàn thiện báo cáo xung đột mô hình', role: 'CNTK', unit: 'TT Cầu', disc: 'CAU', days: 9 },
  { title: 'Rà soát mã TEDI-CS cho cấu kiện dầm', role: 'BIM_MGR', unit: 'CoreBIM', disc: 'CAU', days: 5 },
  { title: 'Bổ sung hồ sơ khảo sát địa hình', role: 'CNKS', unit: 'TT Đường', disc: 'DUONG', days: 3 },
  { title: 'Cập nhật biên bản họp KCS', role: 'QLCL', unit: 'QLCL', disc: 'CAU', days: 2 },
  { title: 'Đính chính bảng khối lượng cầu', role: 'KS_TH', unit: 'TT Cầu', disc: 'CAU', days: 1 },
  { title: 'Kiểm tra lại metadata phiên bản P04', role: 'KS_TH', unit: 'TT Hầm', disc: 'HAM', days: 1 },
  { title: 'Phản hồi góp ý thẩm tra', role: 'CNTK', unit: 'TT Cầu', disc: 'CAU', days: 1 },
];

function buildOverdueTasks(periodId: string): OverdueTaskRecord[] {
  let others = [...OTHER_TASKS_BASE];
  if (periodId === '2026-T50') {
    others = [
      ...others,
      { title: 'Chuẩn hóa tên tệp theo quy ước', role: 'KS_TH', unit: 'TT Đường', disc: 'DUONG', days: 2 },
      { title: 'Cập nhật trạng thái hồ sơ trên Công việc của tôi', role: 'KS_TH', unit: 'TT Cầu', disc: 'CAU', days: 1 },
    ];
  } else if (periodId === '2026-T49') {
    others = others.filter((_, i) => i < 6);
  }
  const otherRecords: OverdueTaskRecord[] = others.map((t, i) => ({
    id: `TASK-${periodId}-${String(i + 1).padStart(2, '0')}`,
    title: t.title,
    docId: null,
    revision: null,
    gate: null,
    gateLabel: '—',
    holderRole: t.role,
    holderUnit: t.unit,
    discipline: t.disc,
    daysOverdue: t.days,
    isDocument: false,
  }));
  return [...DOC_TASKS, ...otherRecords];
}

/* ------------------------------------------------------------------ */
/* KPI-06 · Tuân thủ naming / metadata khi nộp                          */
/* ------------------------------------------------------------------ */

const BLOCKED_INDICES = new Set([3, 17, 44, 71, 98]);
const VIOLATIONS = [
  'Thiếu trường Mã dự án',
  'Tên tệp sai quy tắc đặt tên',
  'Thiếu mã bộ môn (ROLE)',
  'Thiếu trường Rev.',
  'Thiếu trường Cấp phê duyệt',
];

function buildNamingSubmissions(): NamingSubmissionRecord[] {
  const out: NamingSubmissionRecord[] = [];
  let blockedOrder = 0;
  for (let i = 0; i < 125; i += 1) {
    const disc = DISC_CYCLE[i % DISC_CYCLE.length];
    const item = TITLES[(i + 1) % TITLES.length];
    const blocked = BLOCKED_INDICES.has(i);
    const violation = blocked ? VIOLATIONS[blockedOrder % VIOLATIONS.length] : null;
    if (blocked) blockedOrder += 1;
    const day = addDays('2026-12-01', i % 15);
    const hh = String(8 + (i % 9)).padStart(2, '0');
    const mm = String((i * 7) % 60).padStart(2, '0');
    out.push({
      id: `SUB-${String(i + 1).padStart(3, '0')}`,
      docId: docId(5000, i, disc),
      title: item.title,
      discipline: disc,
      firstAttemptPassed: !blocked,
      violation,
      submittedAt: `${day} ${hh}:${mm}`,
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* KPI-07 · Kiểm tra QA/QC IFC                                           */
/* ------------------------------------------------------------------ */

const IFC_FAIL_FAILS = [
  { objects: 4200, errors: 62 },
  { objects: 3800, errors: 48 },
  { objects: 3600, errors: 40 },
  { objects: 3400, errors: 35 },
  { objects: 3200, errors: 30 },
  { objects: 3000, errors: 25 },
  { objects: 2900, errors: 18 },
  { objects: 3400, errors: 12 },
];

function buildIfcChecks(): IfcCheckRecord[] {
  const out: IfcCheckRecord[] = [];
  for (let i = 0; i < 8; i += 1) {
    const disc = DISC_CYCLE[i % DISC_CYCLE.length];
    out.push({
      id: `IFC-${String(i + 1).padStart(3, '0')}`,
      file: `TEDI-${CODE_BY_DISC[disc]}-MH-${String(2000 + i)}.ifc`,
      discipline: disc,
      ruleSet: 'TEDI-CS QA/QC IFC',
      ruleVersion: 'v2.4',
      objects: IFC_FAIL_FAILS[i].objects,
      blockingErrors: IFC_FAIL_FAILS[i].errors,
      passed: false,
    });
  }
  for (let i = 8; i < 31; i += 1) {
    const disc = DISC_CYCLE[i % DISC_CYCLE.length];
    out.push({
      id: `IFC-${String(i + 1).padStart(3, '0')}`,
      file: `TEDI-${CODE_BY_DISC[disc]}-MH-${String(2000 + i)}.ifc`,
      discipline: disc,
      ruleSet: 'TEDI-CS QA/QC IFC',
      ruleVersion: 'v2.4',
      objects: 3000,
      blockingErrors: 0,
      passed: true,
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Hồ sơ đang nằm ở từng cổng                                          */
/* ------------------------------------------------------------------ */

const GATE_AGES: Record<GateId, number[]> = {
  C1: [1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 4],
  C2: [1, 1, 1, 1, 1.5, 2, 2, 2, 2],
  C3: [1, 1, 1.5, 2, 2, 2, 3, 3, 3, 3, 4, 4],
  C4: [1, 1, 1, 1],
  C5: [5, 6, 6, 6.5, 7, 7, 8],
  C6: [0.5, 0.5],
  C7: [7, 7, 8, 8, 9, 9],
  C8: [10, 12, 14],
  C9: [4],
};

const GATE_HOLDER: Record<GateId, { role: string; unit: string }> = {
  C1: { role: 'KS_TH', unit: 'TT Cầu' },
  C2: { role: 'CTTK', unit: 'TT Cầu' },
  C3: { role: 'KCS_TT', unit: 'TT Cầu' },
  C4: { role: 'LĐ TT', unit: 'TT Cầu' },
  C5: { role: 'QLCL', unit: 'QLCL' },
  C6: { role: 'QLCL', unit: 'QLCL' },
  C7: { role: 'THAM_TRA', unit: 'Tư vấn thẩm tra' },
  C8: { role: 'THAM_DINH', unit: 'Cơ quan thẩm định' },
  C9: { role: 'CHU_DAU_TU', unit: 'Chủ đầu tư' },
};

function buildGateQueue(): GateQueueRecord[] {
  const out: GateQueueRecord[] = [];
  (Object.keys(GATE_AGES) as GateId[]).forEach((gateId, gateIdx) => {
    GATE_AGES[gateId].forEach((ageDays, j) => {
      const disc = DISC_CYCLE[(j + gateIdx) % DISC_CYCLE.length];
      const item = TITLES[(j + gateIdx * 3) % TITLES.length];
      const holder = GATE_HOLDER[gateId];
      out.push({
        docId: `TEDI-${CODE_BY_DISC[disc]}-${TYPE_BY_INDEX[(j + gateIdx) % TYPE_BY_INDEX.length]}-${gateId}${String(j + 1).padStart(2, '0')}`,
        title: item.title,
        discipline: disc,
        gate: gateId,
        ageDays,
        holderRole: holder.role,
        holderUnit: holder.unit,
      });
    });
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* Lý do trả lại (4 tuần)                                              */
/* ------------------------------------------------------------------ */

const REASON_COUNTS: Array<[string, number]> = [
  ['R01', 11],
  ['R02', 8],
  ['R03', 6],
  ['R04', 4],
  ['R05', 3],
];

const RETURN_GATES: GateId[] = ['C2', 'C3', 'C5', 'C4', 'C1'];
const RETURN_WEEKS = ['T48/2026', 'T49/2026', 'T50/2026', 'T51/2026'];

function buildReturns(): ReturnEventRecord[] {
  const out: ReturnEventRecord[] = [];
  let idx = 0;
  for (const [code, count] of REASON_COUNTS) {
    for (let j = 0; j < count; j += 1) {
      const disc = DISC_CYCLE[idx % DISC_CYCLE.length];
      const item = TITLES[(idx + 3) % TITLES.length];
      out.push({
        id: `RET-${String(idx + 1).padStart(3, '0')}`,
        docId: docId(6000, idx, disc),
        title: item.title,
        discipline: disc,
        gate: RETURN_GATES[idx % RETURN_GATES.length],
        reasonCode: code,
        weekLabel: RETURN_WEEKS[idx % RETURN_WEEKS.length],
        date: addDays('2026-11-23', idx % 28),
      });
      idx += 1;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Issue mở                                                            */
/* ------------------------------------------------------------------ */

const ISSUE_AGES = [1, 2, 2, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 7, 8, 9, 10, 12, 14, 21, 22, 24, 26];
const ISSUE_TITLES = [
  'Xung đột kết cấu trụ T3 với mặt cắt ngang',
  'Thiếu thông tin gối cầu trong mô hình IFC',
  'Mô hình IFC sai gốc tọa độ VN-2000',
  'Chưa gắn mã TEDI-CS cho cấu kiện dầm',
  'Bản vẽ trắc dọc thiếu lý trình Km2+400',
  'Trùng lặp tim tuyến giữa bình đồ và mô hình',
  'Khe hở bản mặt cầu chưa đúng cấu tạo',
  'Thuyết minh thủy văn thiếu phụ lục tính toán',
  'Cao độ đáy dầm lệch với trắc dọc',
  'Bố trí trụ T5 chưa khớp địa chất lỗ khoan',
];
const ISSUE_ASSIGNEES = ['BIM_COORD', 'CTTK', 'KS_TH', 'KCS_TT'];

function buildIssues(): IssueRecord[] {
  return ISSUE_AGES.map((ageDays, i) => {
    const disc = DISC_CYCLE[i % DISC_CYCLE.length];
    return {
      id: `ISS-${String(i + 1).padStart(3, '0')}`,
      title: ISSUE_TITLES[i % ISSUE_TITLES.length],
      discipline: disc,
      assignee: ISSUE_ASSIGNEES[i % ISSUE_ASSIGNEES.length],
      ageDays,
      openedDate: addDays('2026-12-16', -ageDays),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Cổng G1/G4/G5/G6 + S-curve MIDP                                     */
/* ------------------------------------------------------------------ */

const GATE_COMPLIANCE: GateComplianceItem[] = [
  {
    code: 'G1',
    name: 'Đầu vào khảo sát, thỏa thuận',
    status: 'ok',
    valueLabel: 'Đạt',
    detail: 'Đã chốt biên bản thỏa thuận đầu vào khảo sát',
  },
  {
    code: 'G4',
    name: 'Phiếu phát hành có mục đích',
    status: 'warn',
    valueLabel: '2 gói thiếu',
    detail: '2 gói hồ sơ phát hành thiếu mã mục đích phát hành (POI)',
  },
  {
    code: 'G5',
    name: 'Khóa mốc cơ sở',
    status: 'ok',
    valueLabel: 'Đã khóa 02/12',
    detail: 'Mốc cơ sở thiết kế đã khóa ngày 02/12/2026',
  },
  {
    code: 'G6',
    name: 'Giám sát tác giả',
    status: 'neutral',
    valueLabel: 'Chưa đến giai đoạn',
    detail: 'Dự án chưa bước vào giai đoạn giám sát tác giả',
  },
];

const PLAN_BY_WEEK: number[] = [30, 35, 40, 45, 50, 55, 60, 65, 69, 73, 77, 82, 86, 89, 92, 95, 97, 98.5, 100];
const ACTUAL_BY_WEEK: number[] = [30, 36, 41, 45, 48, 51, 54, 59, 62.5, 66, 70, 74];

function buildMidp(currentWeekIndex: number): MidpCurve {
  const points: MidpPoint[] = [];
  for (let w = 40; w <= 58; w += 1) {
    const idx = w - 40;
    const shortLabel = w <= 52 ? `T${w}` : `T${String(w - 52).padStart(2, '0')}/27`;
    points.push({
      weekIndex: w,
      shortLabel,
      plan: PLAN_BY_WEEK[idx] ?? null,
      actual: w <= 51 ? (ACTUAL_BY_WEEK[w - 40] ?? null) : null,
    });
  }
  return {
    points,
    currentWeekIndex,
    endWeekIndex: 58,
    completionWeekIndex: 58,
    completionLabel: 'Tuần 06/2027',
  };
}

/* ------------------------------------------------------------------ */
/* Bộ dữ liệu dự án theo kỳ                                            */
/* ------------------------------------------------------------------ */

export function buildProjectDataset(periodId: string): ProjectDataset {
  const meta = PERIOD_META[periodId] ?? PERIOD_META['2026-T51'];
  return {
    meta: {
      projectId: 'DEMO',
      projectName: '[TÊN DỰ ÁN MẪU]',
      center: 'TT Cầu',
      periodId: meta.id,
      periodLabel: meta.label,
      prevPeriodLabel: meta.prevLabel,
      updatedAt: meta.updatedAt,
      source: 'Nhật ký workflow, audit trail, QA/QC IFC',
      demo: true,
    },
    onTime: buildOnTime(meta.id),
    gateVisits: buildGateVisits(),
    kcsVisits: buildKcsVisits(meta.id),
    publishedRounds: buildPublishedRounds(),
    overdueTasks: buildOverdueTasks(meta.id),
    naming: buildNamingSubmissions(),
    ifcChecks: buildIfcChecks(),
    gateQueue: buildGateQueue(),
    returns: buildReturns(),
    issues: buildIssues(),
    gateCompliance: GATE_COMPLIANCE,
    midp: buildMidp(meta.currentWeekIndex),
  };
}

/* ------------------------------------------------------------------ */
/* Bộ dữ liệu Dashboard Điều hành Tổng công ty                         */
/* ------------------------------------------------------------------ */

function snap(value: number | null, extra?: Partial<KpiSnapshot>): KpiSnapshot {
  return { value, ...extra };
}

const EXEC_PROJECTS: ExecutiveDataset['projects'] = [
  {
    id: 'A',
    name: '[TÊN DỰ ÁN MẪU]',
    center: 'TT Cầu',
    isSample: true,
    snapshot: {
      on_time: snap(82),
      cycle_time: snap(3.5, { p90: 9 }),
      first_pass: snap(68),
      revisions: snap(1.6),
      overdue: snap(14, { over10: 3 }),
      naming: snap(96),
      ifc: snap(74),
    },
  },
  {
    id: 'B',
    name: '[Dự án B]',
    center: 'TT Đường',
    isSample: false,
    snapshot: {
      on_time: snap(93),
      cycle_time: snap(2.1, { p90: 4 }),
      first_pass: snap(79),
      revisions: snap(1.3),
      overdue: snap(3, { over10: 0 }),
      naming: snap(98),
      ifc: snap(88),
    },
  },
  {
    id: 'C',
    name: '[Dự án C]',
    center: 'TT Cầu',
    isSample: false,
    snapshot: {
      on_time: snap(71),
      cycle_time: snap(5.8, { p90: 14 }),
      first_pass: snap(55),
      revisions: snap(2.2),
      overdue: snap(21, { over10: 5 }),
      naming: snap(91),
      ifc: snap(61),
    },
  },
  {
    id: 'D',
    name: '[Dự án D]',
    center: 'TT Hầm',
    isSample: false,
    snapshot: {
      on_time: snap(90),
      cycle_time: snap(3.0, { p90: 5 }),
      first_pass: snap(76),
      revisions: snap(1.4),
      overdue: snap(7, { over10: 0 }),
      naming: snap(97),
      ifc: snap(79),
    },
  },
  {
    id: 'E',
    name: '[Dự án E]',
    center: 'TT Đường',
    isSample: false,
    snapshot: {
      on_time: snap(95),
      cycle_time: snap(1.8, { p90: 3 }),
      first_pass: snap(70),
      revisions: snap(1.5),
      overdue: snap(2, { over10: 0 }),
      naming: snap(93),
      ifc: snap(null),
    },
  },
  {
    id: 'F',
    name: '[Dự án F]',
    center: 'TT Cầu',
    isSample: false,
    snapshot: {
      on_time: snap(86),
      cycle_time: snap(2.4, { p90: 5 }),
      first_pass: snap(81),
      revisions: snap(1.2),
      overdue: snap(6, { over10: 0 }),
      naming: snap(99),
      ifc: snap(90),
    },
  },
];

const PENDING_GATE_POOL: GateId[] = ['C2', 'C3', 'C4', 'C6'];

function buildCenterQueueRecords(): ExecutiveDataset['centerQueue'] {
  const groups: Array<{ center: string; count: number }> = [
    { center: 'TT Cầu', count: 68 },
    { center: 'TT Đường', count: 42 },
    { center: 'TT Hầm', count: 24 },
    { center: 'KCS TCT', count: 31 },
  ];
  return groups.map((g, gi) => {
    const records: CenterQueueRecord[] = [];
    for (let j = 0; j < g.count; j += 1) {
      const item = TITLES[(j + gi * 5) % TITLES.length];
      const gate: GateId = g.center === 'KCS TCT' ? 'C5' : PENDING_GATE_POOL[(j + gi) % PENDING_GATE_POOL.length];
      records.push({
        id: `CQ-${gi + 1}-${String(j + 1).padStart(3, '0')}`,
        title: item.title,
        center: g.center,
        gate,
        ageDays: 1 + ((j * 5) % 23),
      });
    }
    return { center: g.center, count: g.count, records };
  });
}

export function buildExecutiveDataset(periodId: string): ExecutiveDataset {
  const meta = PERIOD_META[periodId] ?? PERIOD_META['2026-T51'];
  const centerQueue = buildCenterQueueRecords();
  const centerDiscipline: Record<string, Discipline> = {
    'TT Cầu': 'CAU',
    'TT Đường': 'DUONG',
    'TT Hầm': 'HAM',
    'KCS TCT': 'CAU',
  };
  const pendingRecords: PendingApprovalRecord[] = centerQueue.flatMap((group) =>
    group.records.map((record) => ({
      id: record.id,
      title: record.title,
      discipline: centerDiscipline[group.center] ?? 'CAU',
      center: group.center,
      gate: record.gate,
      ageDays: record.ageDays,
      holderRole: record.gate === 'C5' ? 'QLCL' : 'CNTK',
    })),
  );
  return {
    meta: {
      periodId: meta.id,
      periodLabel: meta.label,
      updatedAt: meta.updatedAt,
      source: 'Nhật ký workflow, audit trail, QA/QC IFC',
      demo: true,
    },
    projects: EXEC_PROJECTS,
    pendingApproval: {
      total: centerQueue.reduce((sum, group) => sum + group.count, 0),
      atKcsTct: centerQueue.find((group) => group.center === 'KCS TCT')?.count ?? 0,
      records: pendingRecords,
    },
    orgFirstPass: { value: 71, delta: 2 },
    orgOnTime: { value: 86 },
    centerQueue,
    kcsMedianDays: 6.1,
    kcsSlaDays: 3,
    trend: [
      { week: 'T44', onTime: 78, firstPass: 66 },
      { week: 'T45', onTime: 79, firstPass: 67 },
      { week: 'T46', onTime: 80, firstPass: 66 },
      { week: 'T47', onTime: 81, firstPass: 68 },
      { week: 'T48', onTime: 83, firstPass: 68 },
      { week: 'T49', onTime: 84, firstPass: 69 },
      { week: 'T50', onTime: 85, firstPass: 70 },
      { week: 'T51', onTime: 86, firstPass: 71 },
    ],
  };
}
