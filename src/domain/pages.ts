import { DISCIPLINE_LABELS, GATE_MAP, RETURN_REASON_LABELS } from './kpiDefinitions.ts';
import { fmtDate, fmtInt, fmtNum, median, statusFor, statusLabelFor } from './evaluate.ts';
import type {
  Discipline,
  DrillRow,
  DrilldownPayload,
  IfcCheckRecord,
  IssueSummary,
  ModelQualityDisciplineRow,
  ModelQualityRuleRow,
  ModelQualityView,
  MyTaskItem,
  MyTasksView,
  NamingSubmissionRecord,
  ProjectDataset,
  SearchRecord,
  SearchView,
  StatusLevel,
} from './types.ts';

/* ------------------------------------------------------------------ */
/* Hồ sơ người dùng minh họa (mã vị trí theo tài liệu: 24 mã vị trí)  */
/* ------------------------------------------------------------------ */

export const MOCK_USER = {
  roleCode: 'KS_TH',
  roleLabel: 'Kỹ sư thiết kế',
  unit: 'TT Cầu',
  discipline: 'CAU' as Discipline,
};

const DISCIPLINE_ORDER: Discipline[] = ['CAU', 'DUONG', 'HAM'];
const FC = 'Ngày làm việc theo lịch TEDI. Số liệu tính từ nhật ký workflow và audit trail bất biến.';

function gateLabel(gate: keyof typeof GATE_MAP): string {
  return `${gate} · ${GATE_MAP[gate].name}`;
}

function singleItemPayload(base: DrilldownPayload, row: DrillRow, title: string, subtitle: string): DrilldownPayload {
  return { ...base, key: `${base.key}:${row.id}`, title, subtitle, rows: [row] };
}

function daysSince(isoDate: string, reference: string): number {
  const target = Date.parse(`${reference}T00:00:00Z`);
  const from = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(target) || Number.isNaN(from)) return 0;
  return Math.max(0, Math.round((target - from) / 86_400_000));
}

function referenceDate(updatedAt: string): string {
  const match = updatedAt.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : '1970-01-01';
}

/* ------------------------------------------------------------------ */
/* Công việc của tôi (My Tasks)                                        */
/* ------------------------------------------------------------------ */

export function buildMyTasksView(ds: ProjectDataset, periodLabel: string): MyTasksView {
  const role = MOCK_USER.roleCode;
  const disc = MOCK_USER.discipline;
  const refDate = referenceDate(ds.meta.updatedAt);

  const overdueRecs = ds.overdueTasks
    .filter((t) => t.holderRole === role)
    .slice()
    .sort((a, b) => b.daysOverdue - a.daysOverdue || a.id.localeCompare(b.id));
  const pendingRecs = ds.gateQueue
    .filter((g) => g.holderRole === role)
    .slice()
    .sort((a, b) => b.ageDays - a.ageDays || a.docId.localeCompare(b.docId));
  const returnedRecs = ds.returns
    .filter((r) => r.discipline === disc)
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const issueRecs = ds.issues
    .filter((i) => i.assignee === role)
    .slice()
    .sort((a, b) => b.ageDays - a.ageDays || a.id.localeCompare(b.id));

  /* Quá hạn --------------------------------------------------------- */
  const overdueColumns = [
    { key: 'id', label: 'Mã việc' },
    { key: 'title', label: 'Nội dung' },
    { key: 'doc', label: 'Hồ sơ' },
    { key: 'gate', label: 'Cổng đang giữ' },
    { key: 'discipline', label: 'Bộ môn' },
    { key: 'overdue', label: 'Quá hạn (ngày)', align: 'right' as const },
    { key: 'status', label: 'Trạng thái' },
  ];
  const overdueRows: DrillRow[] = overdueRecs.map((t) => ({
    id: t.id,
    tone: 'danger',
    cells: {
      id: t.id,
      title: t.title,
      doc: t.docId ?? '—',
      gate: t.gateLabel,
      discipline: DISCIPLINE_LABELS[t.discipline],
      overdue: fmtNum(t.daysOverdue, 0, 1),
      status: 'Quá hạn',
    },
  }));
  const overdueDrill: DrilldownPayload = {
    key: 'my:overdue',
    title: 'Việc quá hạn của tôi',
    subtitle: `${overdueRecs.length} việc quá hạn đang chờ ${role} · ${MOCK_USER.unit}`,
    columns: overdueColumns,
    rows: overdueRows,
    footnote: `Nguồn: Công việc của tôi (KPI-05) · vai trò ${role} · ${FC}`,
  };

  /* Chờ tôi xử lý tại cổng ----------------------------------------- */
  const pendingColumns = [
    { key: 'docId', label: 'Mã hồ sơ' },
    { key: 'title', label: 'Nội dung' },
    { key: 'gate', label: 'Cổng' },
    { key: 'discipline', label: 'Bộ môn' },
    { key: 'age', label: 'Tuổi tại cổng (ngày)', align: 'right' as const },
    { key: 'holder', label: 'Vị trí xử lý' },
    { key: 'status', label: 'Trạng thái' },
  ];
  const pendingRows: DrillRow[] = pendingRecs.map((r) => ({
    id: r.docId,
    cells: {
      docId: r.docId,
      title: r.title,
      gate: gateLabel(r.gate),
      discipline: DISCIPLINE_LABELS[r.discipline],
      age: fmtNum(r.ageDays, 1, 1),
      holder: `${r.holderRole} · ${r.holderUnit}`,
      status: 'Chờ xử lý',
    },
  }));
  const pendingDrill: DrilldownPayload = {
    key: 'my:pending',
    title: 'Hồ sơ đang chờ tôi xử lý',
    subtitle: `${pendingRecs.length} hồ sơ đang nằm tại ${gateLabel('C1')} · ${role} · ${MOCK_USER.unit}`,
    columns: pendingColumns,
    rows: pendingRows,
    footnote: `Nguồn: hàng đợi theo cổng · ${FC}`,
  };

  /* Bị trả lại ------------------------------------------------------ */
  const returnedColumns = [
    { key: 'docId', label: 'Mã hồ sơ' },
    { key: 'title', label: 'Nội dung' },
    { key: 'gate', label: 'Cổng trả lại' },
    { key: 'discipline', label: 'Bộ môn' },
    { key: 'date', label: 'Ngày trả lại', align: 'center' as const },
    { key: 'reason', label: 'Mã lý do trả lại' },
    { key: 'status', label: 'Trạng thái' },
  ];
  const returnedRows: DrillRow[] = returnedRecs.map((r) => ({
    id: r.id,
    tone: 'danger',
    cells: {
      docId: r.docId,
      title: r.title,
      gate: gateLabel(r.gate),
      discipline: DISCIPLINE_LABELS[r.discipline],
      date: fmtDate(r.date),
      reason: `${r.reasonCode} – ${RETURN_REASON_LABELS[r.reasonCode] ?? r.reasonCode}`,
      status: 'Bị trả lại',
    },
  }));
  const returnedDrill: DrilldownPayload = {
    key: 'my:returned',
    title: `Hồ sơ bị trả lại · bộ môn ${DISCIPLINE_LABELS[disc]}`,
    subtitle: `${returnedRecs.length} lượt trả lại trong 4 tuần thuộc bộ môn ${DISCIPLINE_LABELS[disc]}`,
    columns: returnedColumns,
    rows: returnedRows,
    footnote: `Nguồn: sự kiện trả lại kèm review response code · ${FC}`,
  };

  /* Issue được giao ------------------------------------------------- */
  const issueColumns = [
    { key: 'id', label: 'Mã vấn đề' },
    { key: 'title', label: 'Nội dung' },
    { key: 'discipline', label: 'Bộ môn' },
    { key: 'assignee', label: 'Người xử lý' },
    { key: 'opened', label: 'Mở ngày', align: 'center' as const },
    { key: 'age', label: 'Tuổi (ngày)', align: 'right' as const },
    { key: 'status', label: 'Trạng thái' },
  ];
  const issueRows: DrillRow[] = issueRecs.map((i) => ({
    id: i.id,
    tone: i.ageDays > 20 ? 'danger' : 'warn',
    cells: {
      id: i.id,
      title: i.title,
      discipline: DISCIPLINE_LABELS[i.discipline],
      assignee: i.assignee,
      opened: fmtDate(i.openedDate),
      age: fmtNum(i.ageDays, 0, 1),
      status: i.ageDays > 20 ? 'Quá hạn' : 'Đang mở',
    },
  }));
  const issueDrill: DrilldownPayload = {
    key: 'my:issue',
    title: 'Vấn đề được giao cho tôi',
    subtitle: `${issueRecs.length} vấn đề đang mở giao cho ${role}`,
    columns: issueColumns,
    rows: issueRows,
    footnote: `Nguồn: sổ vấn đề mở của dự án · ${FC}`,
  };

  /* Danh sách việc hợp nhất ---------------------------------------- */
  const items: MyTaskItem[] = [];

  overdueRecs.forEach((t) => {
    const row = overdueRows.find((r) => r.id === t.id) as DrillRow;
    items.push({
      id: `overdue:${t.id}`,
      category: 'overdue',
      categoryLabel: 'Quá hạn',
      code: t.docId ?? t.id,
      title: t.title,
      gate: t.gate,
      gateLabel: t.gateLabel,
      discipline: t.discipline,
      dueLabel: `${t.daysOverdue} ngày`,
      status: 'danger',
      statusLabel: 'Quá hạn',
      ageDays: t.daysOverdue,
      detail: singleItemPayload(overdueDrill, row, t.title, `${t.docId ?? t.id} · ${t.gateLabel}`),
    });
  });

  pendingRecs.forEach((r) => {
    const row = pendingRows.find((x) => x.id === r.docId) as DrillRow;
    items.push({
      id: `pending:${r.docId}`,
      category: 'pending',
      categoryLabel: 'Chờ xử lý',
      code: r.docId,
      title: r.title,
      gate: r.gate,
      gateLabel: gateLabel(r.gate),
      discipline: r.discipline,
      dueLabel: `${fmtNum(r.ageDays, 1, 1)} ngày tại cổng`,
      status: 'neutral',
      statusLabel: 'Chờ xử lý',
      ageDays: r.ageDays,
      detail: singleItemPayload(pendingDrill, row, r.title, `${r.docId} · ${gateLabel(r.gate)}`),
    });
  });

  returnedRecs.forEach((r) => {
    const row = returnedRows.find((x) => x.id === r.id) as DrillRow;
    items.push({
      id: `returned:${r.id}`,
      category: 'returned',
      categoryLabel: 'Bị trả lại',
      code: r.docId,
      title: r.title,
      gate: r.gate,
      gateLabel: gateLabel(r.gate),
      discipline: r.discipline,
      dueLabel: `Trả lại ${fmtDate(r.date)}`,
      status: 'danger',
      statusLabel: 'Bị trả lại',
      ageDays: daysSince(r.date, refDate),
      detail: singleItemPayload(returnedDrill, row, r.title, `${r.docId} · trả lại tại ${gateLabel(r.gate)}`),
    });
  });

  issueRecs.forEach((i) => {
    const row = issueRows.find((x) => x.id === i.id) as DrillRow;
    const status: StatusLevel = i.ageDays > 20 ? 'danger' : 'warn';
    items.push({
      id: `issue:${i.id}`,
      category: 'issue',
      categoryLabel: 'Vấn đề',
      code: i.id,
      title: i.title,
      gate: null,
      gateLabel: '—',
      discipline: i.discipline,
      dueLabel: `Mở ${i.ageDays} ngày`,
      status,
      statusLabel: i.ageDays > 20 ? 'Quá hạn' : 'Đang mở',
      ageDays: i.ageDays,
      detail: singleItemPayload(issueDrill, row, i.title, `${i.id} · giao cho ${i.assignee}`),
    });
  });

  return {
    meta: ds.meta,
    periodLabel,
    user: {
      roleCode: MOCK_USER.roleCode,
      roleLabel: MOCK_USER.roleLabel,
      unit: MOCK_USER.unit,
      disciplineLabel: DISCIPLINE_LABELS[disc],
    },
    summary: {
      overdue: overdueRecs.length,
      pending: pendingRecs.length,
      returned: returnedRecs.length,
      issue: issueRecs.length,
    },
    items,
    drill: {
      overdue: overdueDrill,
      pending: pendingDrill,
      returned: returnedDrill,
      issue: issueDrill,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Chất lượng mô hình (S9)                                            */
/* ------------------------------------------------------------------ */

function buildNamingDrill(naming: NamingSubmissionRecord[]): DrilldownPayload {
  const blocked = naming.filter((n) => !n.firstAttemptPassed).length;
  const rows: DrillRow[] = naming
    .slice()
    .sort((a, b) => Number(a.firstAttemptPassed) - Number(b.firstAttemptPassed) || a.docId.localeCompare(b.docId))
    .map((n) => ({
      id: n.id,
      tone: n.firstAttemptPassed ? undefined : 'danger',
      cells: {
        docId: n.docId,
        title: n.title,
        discipline: DISCIPLINE_LABELS[n.discipline],
        result: n.firstAttemptPassed ? 'Đạt ngay lần đầu' : 'Bị chặn',
        violation: n.violation ?? '—',
        submitted: n.submittedAt,
      },
    }));
  return {
    key: 'quality:naming',
    kpiCode: 'KPI-06',
    title: 'KPI-06 · Tuân thủ naming và metadata khi nộp',
    subtitle: `${naming.length - blocked}/${naming.length} hồ sơ chuyển Shared đạt ngay lần đầu · ${blocked} bị chặn`,
    columns: [
      { key: 'docId', label: 'Mã hồ sơ' },
      { key: 'title', label: 'Nội dung' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'result', label: 'Kiểm tra lần đầu' },
      { key: 'violation', label: 'Trường thiếu / vi phạm' },
      { key: 'submitted', label: 'Thời điểm nộp', align: 'center' },
    ],
    rows,
    footnote: `Đánh giá tại cổng nộp hồ sơ (WIP → Shared) theo bộ quy tắc đặt tên và metadata bắt buộc. ${FC}`,
  };
}

function buildIfcDrill(ifc: IfcCheckRecord[]): DrilldownPayload {
  const passed = ifc.filter((f) => f.passed).length;
  const totalObjects = ifc.reduce((s, f) => s + f.objects, 0);
  const totalErrors = ifc.reduce((s, f) => s + f.blockingErrors, 0);
  const errPer1k = totalObjects ? (totalErrors / totalObjects) * 1000 : null;
  const rows: DrillRow[] = ifc
    .slice()
    .sort((a, b) => b.blockingErrors - a.blockingErrors || a.file.localeCompare(b.file))
    .map((r) => ({
      id: r.id,
      tone: r.passed ? undefined : 'danger',
      cells: {
        file: r.file,
        discipline: DISCIPLINE_LABELS[r.discipline],
        rule: `${r.ruleSet} · ${r.ruleVersion}`,
        objects: fmtInt(r.objects),
        errors: fmtInt(r.blockingErrors),
        per1k: fmtNum(r.objects ? (r.blockingErrors / r.objects) * 1000 : 0, 1, 1),
        result: r.passed ? 'Đạt quy tắc' : 'Có lỗi mức chặn',
      },
    }));
  return {
    key: 'quality:ifc',
    kpiCode: 'KPI-07',
    title: 'KPI-07 · Mô hình IFC đạt quy tắc QA/QC TEDI-CS',
    subtitle: `${passed}/${ifc.length} file IFC đạt quy tắc · ${errPer1k === null ? '—' : `${fmtNum(errPer1k, 1, 1)} lỗi/1.000 đối tượng`}`,
    columns: [
      { key: 'file', label: 'File IFC' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'rule', label: 'Bộ quy tắc' },
      { key: 'objects', label: 'Số đối tượng', align: 'right' },
      { key: 'errors', label: 'Lỗi mức chặn', align: 'right' },
      { key: 'per1k', label: 'Lỗi/1.000 đối tượng', align: 'right' },
      { key: 'result', label: 'Kết quả' },
    ],
    rows,
    footnote: `Chỉ tính trên bản hiệu chỉnh mới nhất của mỗi file IFC. ${FC}`,
  };
}

function buildQualityIssuesDrill(ds: ProjectDataset): DrilldownPayload {
  const rows: DrillRow[] = ds.issues
    .slice()
    .sort((a, b) => b.ageDays - a.ageDays || a.id.localeCompare(b.id))
    .map((i) => ({
      id: i.id,
      tone: i.ageDays > 20 ? 'danger' : undefined,
      cells: {
        id: i.id,
        title: i.title,
        discipline: DISCIPLINE_LABELS[i.discipline],
        assignee: i.assignee,
        opened: fmtDate(i.openedDate),
        age: fmtNum(i.ageDays, 0, 1),
        status: i.ageDays > 20 ? 'Quá hạn' : 'Đang mở',
      },
    }));
  return {
    key: 'quality:issues',
    title: 'Vấn đề mở trên mô hình và hồ sơ',
    subtitle: `${ds.issues.length} vấn đề mở · ${ds.issues.filter((i) => i.ageDays > 20).length} vấn đề > 20 ngày`,
    columns: [
      { key: 'id', label: 'Mã vấn đề' },
      { key: 'title', label: 'Nội dung' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'assignee', label: 'Người xử lý' },
      { key: 'opened', label: 'Mở ngày', align: 'center' },
      { key: 'age', label: 'Tuổi (ngày)', align: 'right' },
      { key: 'status', label: 'Trạng thái' },
    ],
    rows,
    footnote: `Nguồn: sổ vấn đề mở của dự án · ${FC}`,
  };
}

export function buildModelQualityView(ds: ProjectDataset, periodLabel: string): ModelQualityView {
  const namingTotal = ds.naming.length;
  const namingPassed = ds.naming.filter((n) => n.firstAttemptPassed).length;
  const namingBlocked = namingTotal - namingPassed;
  const namingRate = namingTotal ? (namingPassed / namingTotal) * 100 : null;
  const namingStatus = statusFor('naming', { value: namingRate });

  const ifcTotal = ds.ifcChecks.length;
  const ifcPassed = ds.ifcChecks.filter((f) => f.passed).length;
  const ifcRate = ifcTotal ? (ifcPassed / ifcTotal) * 100 : null;
  const totalObjects = ds.ifcChecks.reduce((s, f) => s + f.objects, 0);
  const totalErrors = ds.ifcChecks.reduce((s, f) => s + f.blockingErrors, 0);
  const errorsPer1k = totalObjects ? (totalErrors / totalObjects) * 1000 : null;

  const issueAges = ds.issues.map((i) => i.ageDays);
  const issueSummary: IssueSummary = {
    open: ds.issues.length,
    medianAgeDays: median(issueAges) ?? 0,
    over20: ds.issues.filter((i) => i.ageDays > 20).length,
  };

  const byDiscipline: ModelQualityDisciplineRow[] = DISCIPLINE_ORDER.map((d) => {
    const naming = ds.naming.filter((n) => n.discipline === d);
    const named = naming.filter((n) => n.firstAttemptPassed).length;
    const ifc = ds.ifcChecks.filter((f) => f.discipline === d);
    const ifcOk = ifc.filter((f) => f.passed).length;
    const objects = ifc.reduce((s, f) => s + f.objects, 0);
    const errors = ifc.reduce((s, f) => s + f.blockingErrors, 0);
    const issues = ds.issues.filter((i) => i.discipline === d);
    return {
      discipline: d,
      label: DISCIPLINE_LABELS[d],
      namingTotal: naming.length,
      namingBlocked: naming.length - named,
      namingRate: naming.length ? (named / naming.length) * 100 : null,
      ifcTotal: ifc.length,
      ifcPassed: ifcOk,
      ifcRate: ifc.length ? (ifcOk / ifc.length) * 100 : null,
      errorsPer1k: objects ? (errors / objects) * 1000 : null,
      issuesOpen: issues.length,
      issuesOver20: issues.filter((i) => i.ageDays > 20).length,
    };
  });

  const ruleMap = new Map<string, ModelQualityRuleRow>();
  for (const f of ds.ifcChecks) {
    const key = `${f.ruleSet}|${f.ruleVersion}`;
    let row = ruleMap.get(key);
    if (!row) {
      row = {
        ruleSet: f.ruleSet,
        ruleVersion: f.ruleVersion,
        files: 0,
        passed: 0,
        failed: 0,
        objects: 0,
        blockingErrors: 0,
        errorsPer1k: null,
        status: 'neutral',
        statusLabel: statusLabelFor('ifc', 'neutral'),
      };
      ruleMap.set(key, row);
    }
    row.files += 1;
    row.passed += f.passed ? 1 : 0;
    row.failed += f.passed ? 0 : 1;
    row.objects += f.objects;
    row.blockingErrors += f.blockingErrors;
  }
  const rules = [...ruleMap.values()].map((r) => ({
    ...r,
    errorsPer1k: r.objects ? (r.blockingErrors / r.objects) * 1000 : null,
  }));

  const namingDrill = buildNamingDrill(ds.naming);
  const ifcDrill = buildIfcDrill(ds.ifcChecks);
  const issuesDrill = buildQualityIssuesDrill(ds);
  const failedIfcRows = ifcDrill.rows.filter((r) => r.tone === 'danger');
  const blockedNamingRows = namingDrill.rows.filter((r) => r.tone === 'danger');

  const drill = {
    naming: namingDrill,
    ifc: ifcDrill,
    issues: issuesDrill,
    failed_ifc: {
      ...ifcDrill,
      key: 'quality:failed_ifc',
      title: 'File IFC có lỗi mức chặn',
      subtitle: `${failedIfcRows.length}/${ifcTotal} file IFC không đạt quy tắc QA/QC TEDI-CS`,
      rows: failedIfcRows,
    },
    blocked_naming: {
      ...namingDrill,
      key: 'quality:blocked_naming',
      title: 'Hồ sơ bị chặn khi nộp',
      subtitle: `${namingBlocked}/${namingTotal} hồ sơ chưa đạt đặt tên và siêu dữ liệu ngay lần đầu`,
      rows: blockedNamingRows,
    },
  };

  return {
    meta: ds.meta,
    periodLabel,
    naming: {
      passed: namingPassed,
      blocked: namingBlocked,
      total: namingTotal,
      rate: namingRate,
      status: namingStatus,
      statusLabel: statusLabelFor('naming', namingStatus),
    },
    ifc: {
      passed: ifcPassed,
      total: ifcTotal,
      rate: ifcRate,
      objects: totalObjects,
      blockingErrors: totalErrors,
      errorsPer1k,
      status: 'neutral',
      statusLabel: statusLabelFor('ifc', 'neutral'),
    },
    issues: issueSummary,
    byDiscipline,
    rules,
    drill,
  };
}

/* ------------------------------------------------------------------ */
/* Tìm kiếm toàn cục                                                   */
/* ------------------------------------------------------------------ */

function makeSearchText(parts: Array<string | null | undefined>): string {
  return parts.filter(Boolean).join(' ').toLowerCase();
}

export function buildSearchView(ds: ProjectDataset, periodLabel: string): SearchView {
  const records: SearchRecord[] = [];

  for (const n of ds.naming) {
    const status: StatusLevel = n.firstAttemptPassed ? 'ok' : 'danger';
    const statusLabel = n.firstAttemptPassed ? 'Đạt khi nộp' : 'Bị chặn';
    const fields = [
      { label: 'Mã hồ sơ', value: n.docId },
      { label: 'Nội dung', value: n.title },
      { label: 'Bộ môn', value: DISCIPLINE_LABELS[n.discipline] },
      { label: 'Kiểm tra lần đầu', value: statusLabel },
      { label: 'Trường thiếu / vi phạm', value: n.violation ?? '—' },
      { label: 'Thời điểm nộp', value: n.submittedAt },
    ];
    records.push({
      id: `naming:${n.id}`,
      kind: 'document',
      kindLabel: 'Hồ sơ',
      code: n.docId,
      title: n.title,
      discipline: n.discipline,
      gate: null,
      gateLabel: '—',
      dateLabel: n.submittedAt.split(' ')[0] ? fmtDate(n.submittedAt.split(' ')[0]) : '—',
      status,
      statusLabel,
      searchText: makeSearchText([
        n.docId,
        n.title,
        DISCIPLINE_LABELS[n.discipline],
        statusLabel,
        n.violation,
        ...fields.map((f) => f.value),
      ]),
      fields,
    });
  }

  for (const r of ds.returns) {
    const reason = `${r.reasonCode} – ${RETURN_REASON_LABELS[r.reasonCode] ?? r.reasonCode}`;
    const fields = [
      { label: 'Mã hồ sơ', value: r.docId },
      { label: 'Nội dung', value: r.title },
      { label: 'Bộ môn', value: DISCIPLINE_LABELS[r.discipline] },
      { label: 'Cổng trả lại', value: gateLabel(r.gate) },
      { label: 'Mã lý do trả lại', value: reason },
      { label: 'Tuần', value: r.weekLabel },
      { label: 'Ngày trả lại', value: fmtDate(r.date) },
    ];
    records.push({
      id: `return:${r.id}`,
      kind: 'document',
      kindLabel: 'Hồ sơ',
      code: r.docId,
      title: r.title,
      discipline: r.discipline,
      gate: r.gate,
      gateLabel: gateLabel(r.gate),
      dateLabel: fmtDate(r.date),
      status: 'danger',
      statusLabel: 'Bị trả lại',
      searchText: makeSearchText([r.docId, r.title, DISCIPLINE_LABELS[r.discipline], gateLabel(r.gate), reason, r.weekLabel, 'Bị trả lại']),
      fields,
    });
  }

  for (const t of ds.overdueTasks.filter((x) => x.isDocument)) {
    const fields = [
      { label: 'Mã việc', value: t.id },
      { label: 'Mã hồ sơ', value: t.docId ?? '—' },
      { label: 'Nội dung', value: t.title },
      { label: 'Revision', value: t.revision ?? '—' },
      { label: 'Cổng đang giữ', value: t.gateLabel },
      { label: 'Vị trí xử lý', value: `${t.holderRole} · ${t.holderUnit}` },
      { label: 'Bộ môn', value: DISCIPLINE_LABELS[t.discipline] },
      { label: 'Quá hạn (ngày)', value: fmtNum(t.daysOverdue, 0, 1) },
    ];
    records.push({
      id: `overdue:${t.id}`,
      kind: 'document',
      kindLabel: 'Hồ sơ',
      code: t.docId ?? t.id,
      title: t.title,
      discipline: t.discipline,
      gate: t.gate,
      gateLabel: t.gateLabel,
      dateLabel: `${fmtNum(t.daysOverdue, 0, 1)} ngày quá hạn`,
      status: 'danger',
      statusLabel: 'Quá hạn',
      searchText: makeSearchText([
        t.id,
        t.docId,
        t.title,
        t.gateLabel,
        t.gate,
        t.holderRole,
        t.holderUnit,
        DISCIPLINE_LABELS[t.discipline],
        'Quá hạn',
      ]),
      fields,
    });
  }

  for (const f of ds.ifcChecks) {
    const status: StatusLevel = f.passed ? 'ok' : 'danger';
    const statusLabel = f.passed ? 'Đạt quy tắc' : 'Có lỗi mức chặn';
    const fields = [
      { label: 'File IFC', value: f.file },
      { label: 'Bộ môn', value: DISCIPLINE_LABELS[f.discipline] },
      { label: 'Bộ quy tắc', value: f.ruleSet },
      { label: 'Phiên bản quy tắc', value: f.ruleVersion },
      { label: 'Số đối tượng', value: fmtInt(f.objects) },
      { label: 'Lỗi mức chặn', value: fmtInt(f.blockingErrors) },
      { label: 'Lỗi/1.000 đối tượng', value: fmtNum(f.objects ? (f.blockingErrors / f.objects) * 1000 : 0, 1, 1) },
      { label: 'Kết quả', value: statusLabel },
    ];
    records.push({
      id: `model:${f.id}`,
      kind: 'model',
      kindLabel: 'Mô hình IFC',
      code: f.file,
      title: `${f.ruleSet} · ${f.ruleVersion}`,
      discipline: f.discipline,
      gate: null,
      gateLabel: '—',
      dateLabel: '—',
      status,
      statusLabel,
      searchText: makeSearchText([f.file, f.ruleSet, f.ruleVersion, DISCIPLINE_LABELS[f.discipline], statusLabel]),
      fields,
    });
  }

  for (const i of ds.issues) {
    const status: StatusLevel = i.ageDays > 20 ? 'danger' : 'warn';
    const statusLabel = i.ageDays > 20 ? 'Quá hạn' : 'Đang mở';
    const fields = [
      { label: 'Mã vấn đề', value: i.id },
      { label: 'Nội dung', value: i.title },
      { label: 'Bộ môn', value: DISCIPLINE_LABELS[i.discipline] },
      { label: 'Người xử lý', value: i.assignee },
      { label: 'Ngày mở', value: fmtDate(i.openedDate) },
      { label: 'Tuổi (ngày)', value: fmtNum(i.ageDays, 0, 1) },
      { label: 'Trạng thái', value: statusLabel },
    ];
    records.push({
      id: `issue:${i.id}`,
      kind: 'issue',
      kindLabel: 'Vấn đề',
      code: i.id,
      title: i.title,
      discipline: i.discipline,
      gate: null,
      gateLabel: '—',
      dateLabel: fmtDate(i.openedDate),
      status,
      statusLabel,
      searchText: makeSearchText([i.id, i.title, DISCIPLINE_LABELS[i.discipline], i.assignee, statusLabel, 'issue', 'vấn đề']),
      fields,
    });
  }

  return { meta: ds.meta, periodLabel, records };
}

export function searchRecordToDrill(record: SearchRecord): DrilldownPayload {
  return {
    key: `search:${record.id}`,
    title: `${record.kindLabel} · ${record.code}`,
    subtitle: record.title,
    columns: [
      { key: 'field', label: 'Trường' },
      { key: 'value', label: 'Giá trị' },
    ],
    rows: record.fields.map((field, index) => ({
      id: `${record.id}-${index}`,
      cells: { field: field.label, value: field.value },
      tone: field.label === 'Kết quả' || field.label === 'Trạng thái' || field.label === 'Kiểm tra lần đầu'
        ? record.status
        : undefined,
    })),
    footnote: `Bản ghi gốc theo yêu cầu UAT-12. ${FC}`,
  };
}
