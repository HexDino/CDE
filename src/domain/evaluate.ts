import {
  DISCIPLINE_LABELS,
  GATES,
  GATE_MAP,
  KPI_MAP,
  KPI_ORDER,
  RETURN_REASON_LABELS,
  STATUS_LABELS,
} from './kpiDefinitions.ts';
import type {
  DashboardColumn,
  Discipline,
  DrillRow,
  DrilldownPayload,
  ExecKpiCell,
  ExecProjectRow,
  ExecutiveDashboardView,
  ExecutiveDataset,
  GateQueueBucket,
  IssueSummary,
  KpiId,
  KpiSnapshot,
  KpiView,
  MidpCurve,
  OnTimeRecord,
  OverdueTaskRecord,
  GateVisitRecord,
  KcsVisitRecord,
  PublishedRoundRecord,
  NamingSubmissionRecord,
  IfcCheckRecord,
  ProjectDashboardView,
  ProjectDataset,
  ReturnReasonRow,
  StatusLevel,
} from './types.ts';

/* ------------------------------------------------------------------ */
/* Định dạng số kiểu Việt Nam                                          */
/* ------------------------------------------------------------------ */

export function fmtNum(value: number, minFrac = 0, maxFrac = 1): string {
  const fixed = value.toFixed(maxFrac);
  const negative = fixed.startsWith('-');
  const digits = negative ? fixed.slice(1) : fixed;
  const [rawInt, rawFrac = ''] = digits.split('.');
  const intPart = rawInt.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  let frac = rawFrac.replace(/0+$/, '');
  if (frac.length < minFrac) frac = frac.padEnd(minFrac, '0');
  const body = frac ? `${intPart},${frac}` : intPart;
  return negative ? `-${body}` : body;
}

export function fmtInt(value: number): string {
  return fmtNum(value, 0, 0);
}

export function fmtPct(value: number | null): string {
  if (value === null) return '—';
  return `${Math.round(value)}%`;
}

export function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** '2026-12-04' -> '04/12/2026' */
export function fmtDate(iso: string | null): string {
  if (!iso) return '—';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function fmtDelta(points: number): string {
  if (points > 0) return `▲ ${points} điểm`;
  if (points < 0) return `▼ ${Math.abs(points)} điểm`;
  return '— 0 điểm';
}

/* ------------------------------------------------------------------ */
/* Thống kê                                                            */
/* ------------------------------------------------------------------ */

export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) return sorted[0];
  const rank = (sorted.length - 1) * p;
  const low = Math.floor(rank);
  const high = Math.ceil(rank);
  if (low === high) return sorted[low];
  return sorted[low] + (sorted[high] - sorted[low]) * (rank - low);
}

export function median(values: readonly number[]): number | null {
  return percentile(values, 0.5);
}

/* ------------------------------------------------------------------ */
/* Trạng thái theo ngưỡng                                              */
/* ------------------------------------------------------------------ */

export function statusFor(kpiId: KpiId, s: KpiSnapshot): StatusLevel {
  const v = s.value;
  switch (kpiId) {
    case 'on_time':
      if (v === null) return 'neutral';
      return v >= 90 ? 'ok' : v >= 75 ? 'warn' : 'danger';
    case 'cycle_time': {
      const p90 = s.p90 ?? v;
      if (p90 === null) return 'neutral';
      return p90 <= 3 ? 'ok' : p90 <= 6 ? 'warn' : 'danger';
    }
    case 'first_pass':
      return 'neutral';
    case 'revisions':
      if (v === null) return 'neutral';
      return v <= 1.5 ? 'ok' : v <= 2 ? 'warn' : 'danger';
    case 'overdue': {
      if (v === null) return 'neutral';
      if ((s.over10 ?? 0) > 0) return 'danger';
      return v > 0 ? 'warn' : 'ok';
    }
    case 'naming':
      if (v === null) return 'neutral';
      return v >= 95 ? 'ok' : v >= 90 ? 'warn' : 'danger';
    case 'ifc':
      return 'neutral';
  }
}

export function statusLabelFor(kpiId: KpiId, status: StatusLevel): string {
  if (status === 'neutral') return STATUS_LABELS.neutral;
  if (status === 'danger' && kpiId === 'cycle_time') return 'Vượt SLA';
  return STATUS_LABELS[status];
}

/** Đếm số chỉ số ở mức "vượt ngưỡng" (danger) — dùng cho ngưỡng "cần can thiệp". */
export function countDanger(cells: Record<KpiId, ExecKpiCell>): number {
  return KPI_ORDER.filter((id) => cells[id].status === 'danger').length;
}

/* ------------------------------------------------------------------ */
/* Dự báo MIDP                                                         */
/* ------------------------------------------------------------------ */

export interface ForecastResult {
  points: { weekIndex: number; value: number }[];
  completionWeekIndex: number;
  completionLabel: string;
}

export function weekLabel(weekIndex: number): string {
  if (weekIndex <= 52) return `Tuần ${weekIndex}/2026`;
  return `Tuần ${String(weekIndex - 52).padStart(2, '0')}/2027`;
}

export function forecastFromMidp(curve: MidpCurve): ForecastResult {
  const { points, currentWeekIndex, endWeekIndex } = curve;
  const actualAt = (w: number): number | null => points.find((p) => p.weekIndex === w)?.actual ?? null;
  const current = actualAt(currentWeekIndex);
  if (current === null) {
    return { points: [], completionWeekIndex: endWeekIndex, completionLabel: weekLabel(endWeekIndex) };
  }
  let prevWeek = currentWeekIndex - 4;
  let prevValue = actualAt(prevWeek);
  while (prevValue === null && prevWeek < currentWeekIndex - 1) {
    prevWeek += 1;
    prevValue = actualAt(prevWeek);
  }
  if (prevValue === null || prevValue >= current) {
    return {
      points: [{ weekIndex: currentWeekIndex, value: current }],
      completionWeekIndex: endWeekIndex,
      completionLabel: weekLabel(endWeekIndex),
    };
  }
  const slope = (current - prevValue) / (currentWeekIndex - prevWeek);
  const remaining = Math.max(0, 100 - current);
  const weeksNeeded = remaining / slope;
  const completionWeekIndex = Math.max(
    currentWeekIndex,
    Math.min(endWeekIndex + 6, Math.ceil(currentWeekIndex + weeksNeeded - 1e-9)),
  );
  const out: { weekIndex: number; value: number }[] = [];
  for (let w = currentWeekIndex; w <= completionWeekIndex; w += 1) {
    const value = w === completionWeekIndex ? 100 : Math.min(100, roundTo(current + slope * (w - currentWeekIndex), 1));
    out.push({ weekIndex: w, value });
  }
  return { points: out, completionWeekIndex, completionLabel: weekLabel(completionWeekIndex) };
}

/* ------------------------------------------------------------------ */
/* Bộ lọc bộ môn                                                       */
/* ------------------------------------------------------------------ */

function filterDiscipline<T extends { discipline: Discipline }>(
  records: readonly T[],
  discipline: Discipline | 'ALL',
): T[] {
  if (discipline === 'ALL') return [...records];
  return records.filter((r) => r.discipline === discipline);
}

export function disciplineLabel(discipline: Discipline | 'ALL'): string {
  return discipline === 'ALL' ? 'Tất cả bộ môn' : DISCIPLINE_LABELS[discipline];
}

/* ------------------------------------------------------------------ */
/* Dựng view Dashboard Dự án                                           */
/* ------------------------------------------------------------------ */

function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function buildProjectView(
  ds: ProjectDataset,
  prev: ProjectDataset | null,
  discipline: Discipline | 'ALL',
): ProjectDashboardView {
  const onTime = filterDiscipline(ds.onTime, discipline);
  const prevOnTime = prev ? filterDiscipline(prev.onTime, discipline) : [];
  const kcs = filterDiscipline(ds.kcsVisits, discipline);
  const prevKcs = prev ? filterDiscipline(prev.kcsVisits, discipline) : [];
  const visits = filterDiscipline(ds.gateVisits, discipline);
  const published = filterDiscipline(ds.publishedRounds, discipline);
  const tasks = filterDiscipline(ds.overdueTasks, discipline);
  const naming = filterDiscipline(ds.naming, discipline);
  const ifc = filterDiscipline(ds.ifcChecks, discipline);
  const queue = filterDiscipline(ds.gateQueue, discipline);
  const returns = filterDiscipline(ds.returns, discipline);
  const issues = filterDiscipline(ds.issues, discipline);

  const kpis: KpiView[] = [];

  /* KPI-01 ---------------------------------------------------------- */
  {
    const total = onTime.length;
    const passed = onTime.filter((r) => r.onTime).length;
    const ratio = total ? (passed / total) * 100 : null;
    const rounded = ratio === null ? null : Math.round(ratio);
    const prevTotal = prevOnTime.length;
    const prevPassed = prevOnTime.filter((r) => r.onTime).length;
    const prevRounded = prevTotal ? Math.round((prevPassed / prevTotal) * 100) : null;
    const delta = rounded !== null && prevRounded !== null ? rounded - prevRounded : null;
    const status = statusFor('on_time', { value: rounded });
    const detail =
      delta === null ? 'Chưa có kỳ trước · ngưỡng 90%' : `${fmtDelta(delta)} · ngưỡng 90%`;
    kpis.push({
      id: 'on_time',
      code: 'KPI-01',
      label: KPI_MAP.on_time.shortName,
      valueText: rounded === null ? '—' : `${rounded}%`,
      detailText: detail,
      deltaDirection: delta === null || delta === 0 ? undefined : delta > 0 ? 'up' : 'down',
      deltaFavorable: delta === null || delta === 0 ? undefined : delta > 0,
      status,
      statusLabel: statusLabelFor('on_time', status),
      meter: {
        value: rounded ?? 0,
        max: 100,
        threshold: 90,
        higherIsBetter: true,
        caption: 'Ngưỡng 90%',
      },
    });
  }

  /* KPI-02 ---------------------------------------------------------- */
  {
    const durations = visits.map((v) => v.workingDays);
    const med = median(durations);
    const p90 = percentile(durations, 0.9);
    const status = statusFor('cycle_time', { value: med, p90: p90 ?? undefined });
    kpis.push({
      id: 'cycle_time',
      code: 'KPI-02',
      label: KPI_MAP.cycle_time.shortName,
      valueText: med === null ? '—' : `${fmtNum(med, 1, 1)} ngày`,
      detailText:
        p90 === null ? 'Chưa có lượt qua cổng' : `Trung vị · P90 ${fmtNum(p90, 0, 1)} ngày`,
      status,
      statusLabel: statusLabelFor('cycle_time', status),
      meter: {
        value: p90 ?? 0,
        max: 15,
        threshold: 6,
        higherIsBetter: false,
        caption: p90 === null ? 'Chưa có lượt qua cổng' : `P90 ${fmtNum(p90, 0, 1)} ngày · SLA 6 ngày`,
      },
    });
  }

  /* KPI-03 ---------------------------------------------------------- */
  {
    const total = kcs.length;
    const passed = kcs.filter((v) => v.firstPass).length;
    const ratio = total ? (passed / total) * 100 : null;
    const rounded = ratio === null ? null : Math.round(ratio);
    const prevTotal = prevKcs.length;
    const prevPassed = prevKcs.filter((v) => v.firstPass).length;
    const prevRounded = prevTotal ? Math.round((prevPassed / prevTotal) * 100) : null;
    const delta = rounded !== null && prevRounded !== null ? rounded - prevRounded : null;
    const status = statusFor('first_pass', { value: rounded });
    kpis.push({
      id: 'first_pass',
      code: 'KPI-03',
      label: KPI_MAP.first_pass.shortName,
      valueText: rounded === null ? '—' : `${rounded}%`,
      detailText: delta === null ? 'Kỳ đầu đo nền' : `${fmtDelta(delta)} so tuần trước`,
      deltaDirection: delta === null || delta === 0 ? undefined : delta > 0 ? 'up' : 'down',
      deltaFavorable: delta === null || delta === 0 ? undefined : delta > 0,
      status,
      statusLabel: statusLabelFor('first_pass', status),
      meter: {
        value: rounded ?? 0,
        max: 100,
        threshold: null,
        higherIsBetter: true,
        caption: 'Chưa đặt ngưỡng',
      },
    });
  }

  /* KPI-04 ---------------------------------------------------------- */
  {
    const avg = mean(published.map((r) => r.rounds));
    const avgRounded = avg === null ? null : roundTo(avg, 1);
    const many = published.filter((r) => r.rounds >= 3).length;
    const status = statusFor('revisions', { value: avgRounded });
    kpis.push({
      id: 'revisions',
      code: 'KPI-04',
      label: KPI_MAP.revisions.shortName,
      valueText: avgRounded === null ? '—' : fmtNum(avgRounded, 1, 1),
      detailText: `${many} hồ sơ ≥ 3 vòng · ngưỡng 1,5`,
      status,
      statusLabel: statusLabelFor('revisions', status),
      meter: {
        value: avgRounded ?? 0,
        max: 3,
        threshold: 1.5,
        higherIsBetter: false,
        caption: 'Ngưỡng 1,5 vòng',
      },
    });
  }

  /* KPI-05 ---------------------------------------------------------- */
  {
    const total = tasks.length;
    const over10 = tasks.filter((t) => t.daysOverdue > 10).length;
    const status = statusFor('overdue', { value: total, over10 });
    kpis.push({
      id: 'overdue',
      code: 'KPI-05',
      label: KPI_MAP.overdue.shortName,
      valueText: fmtInt(total),
      detailText: `${over10} việc > 10 ngày`,
      status,
      statusLabel: statusLabelFor('overdue', status),
      meter: {
        value: over10,
        max: 5,
        threshold: 0,
        higherIsBetter: false,
        caption: 'Tối đa 0 việc',
      },
    });
  }

  /* KPI-06 ---------------------------------------------------------- */
  {
    const total = naming.length;
    const passed = naming.filter((r) => r.firstAttemptPassed).length;
    const ratio = total ? (passed / total) * 100 : null;
    const rounded = ratio === null ? null : Math.round(ratio);
    const blocked = total - passed;
    const status = statusFor('naming', { value: rounded });
    kpis.push({
      id: 'naming',
      code: 'KPI-06',
      label: KPI_MAP.naming.shortName,
      valueText: rounded === null ? '—' : `${rounded}%`,
      detailText: `${blocked} bị chặn · ngưỡng 95%`,
      status,
      statusLabel: statusLabelFor('naming', status),
      meter: {
        value: rounded ?? 0,
        max: 100,
        threshold: 95,
        higherIsBetter: true,
        caption: 'Ngưỡng 95%',
      },
    });
  }

  /* KPI-07 ---------------------------------------------------------- */
  {
    const total = ifc.length;
    const passed = ifc.filter((r) => r.passed).length;
    const ratio = total ? (passed / total) * 100 : null;
    const rounded = ratio === null ? null : Math.round(ratio);
    const totalObjects = ifc.reduce((sum, r) => sum + r.objects, 0);
    const totalErrors = ifc.reduce((sum, r) => sum + r.blockingErrors, 0);
    const errPer1k = totalObjects ? (totalErrors / totalObjects) * 1000 : null;
    const status = statusFor('ifc', { value: rounded });
    kpis.push({
      id: 'ifc',
      code: 'KPI-07',
      label: KPI_MAP.ifc.shortName,
      valueText: rounded === null ? '—' : `${rounded}%`,
      detailText:
        errPer1k === null ? 'Chưa có file IFC' : `${fmtNum(errPer1k, 1, 1)} lỗi/1.000 đối tượng`,
      status,
      statusLabel: statusLabelFor('ifc', status),
      meter: {
        value: errPer1k ?? 0,
        max: 8,
        threshold: null,
        higherIsBetter: false,
        caption: errPer1k === null ? 'Chưa có file IFC' : `${fmtNum(errPer1k, 1, 1)} lỗi/1.000 đối tượng`,
      },
    });
  }

  /* MIDP + dự báo --------------------------------------------------- */
  const forecast = forecastFromMidp(ds.midp);
  const actualPoint = ds.midp.points.find((p) => p.weekIndex === ds.midp.currentWeekIndex);
  const planPoint = ds.midp.points.find((p) => p.weekIndex === ds.midp.currentWeekIndex);
  const midp: ProjectDashboardView['midp'] = {
    ...ds.midp,
    completionWeekIndex: forecast.completionWeekIndex,
    completionLabel: forecast.completionLabel,
    planAtCurrent: planPoint?.plan ?? 0,
    actualAtCurrent: actualPoint?.actual ?? 0,
  };

  /* Cổng kiểm soát + issue ----------------------------------------- */
  const issueAges = issues.map((i) => i.ageDays);
  const issueSummary: IssueSummary = {
    open: issues.length,
    medianAgeDays: median(issueAges) ?? 0,
    over20: issues.filter((i) => i.ageDays > 20).length,
  };

  /* Hồ sơ theo cổng ------------------------------------------------ */
  const gateQueue: GateQueueBucket[] = GATES.map((gate) => {
    const recs = queue
      .filter((r) => r.gate === gate.id)
      .sort((a, b) => b.ageDays - a.ageDays);
    const med = median(recs.map((r) => r.ageDays));
    const exceeded = !gate.external && gate.slaDays !== null && med !== null && med > gate.slaDays;
    const slaLabel = gate.external ? 'ngoài' : gate.slaDays === null ? '–' : String(gate.slaDays);
    return { gate, count: recs.length, medianAge: med, slaLabel, exceeded, records: recs };
  });

  /* Lý do trả lại -------------------------------------------------- */
  const reasonRows: ReturnReasonRow[] = Object.keys(RETURN_REASON_LABELS)
    .map((code) => {
      const recs = returns.filter((r) => r.reasonCode === code);
      return { code, label: RETURN_REASON_LABELS[code], count: recs.length, records: recs };
    })
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);
  const returnTotal = reasonRows.reduce((s, r) => s + r.count, 0);
  const returnWeeks = new Set(returns.map((r) => r.weekLabel)).size || 4;

  /* Ngoại lệ: hồ sơ cần xử lý ------------------------------------ */
  const exceptions = tasks
    .filter((t) => t.isDocument)
    .slice()
    .sort((a, b) => b.daysOverdue - a.daysOverdue);

  /* Drill-down ------------------------------------------------------ */
  const drill: Record<string, DrilldownPayload> = {};
  const fc = 'Ngày làm việc theo lịch TEDI. Số liệu tính từ nhật ký workflow và audit trail bất biến.';

  drill.on_time = buildOnTimeDrill(onTime, kpis[0].valueText, fc);
  drill.cycle_time = buildCycleDrill(visits, fc);
  drill.first_pass = buildFirstPassDrill(kcs, fc);
  drill.revisions = buildRevisionsDrill(published, fc);
  drill.overdue = buildOverdueDrill(tasks, fc);
  drill.naming = buildNamingDrill(naming, fc);
  drill.ifc = buildIfcDrill(ifc, fc);

  for (const bucket of gateQueue) {
    drill[`gate:${bucket.gate.id}`] = buildGateQueueDrill(bucket, fc);
  }
  for (const row of reasonRows) {
    drill[`reason:${row.code}`] = {
      key: `reason:${row.code}`,
      title: `Lý do trả lại · ${row.code} – ${row.label}`,
      subtitle: `${row.count} lượt trả lại trong ${returnWeeks} tuần`,
      summary: `${row.count} / ${returnTotal} lượt (${fmtPct((row.count / returnTotal) * 100)})`,
      columns: [
        { key: 'docId', label: 'Mã hồ sơ' },
        { key: 'title', label: 'Nội dung' },
        { key: 'gate', label: 'Cổng', align: 'center' },
        { key: 'discipline', label: 'Bộ môn' },
        { key: 'week', label: 'Tuần', align: 'center' },
        { key: 'date', label: 'Ngày trả lại', align: 'center' },
      ],
      rows: row.records.map((r) => ({
        id: r.id,
        cells: {
          docId: r.docId,
          title: r.title,
          gate: r.gate,
          discipline: DISCIPLINE_LABELS[r.discipline],
          week: r.weekLabel,
          date: fmtDate(r.date),
        },
        tone: 'danger',
      })),
      footnote: `Review response code bắt buộc khi trả lại hồ sơ · ${fc}`,
    };
  }

  drill.issues = {
    key: 'issues',
    title: 'Vấn đề mở trên dự án',
    subtitle: `${issueSummary.open} vấn đề mở · tuổi trung vị ${fmtNum(issueSummary.medianAgeDays, 0, 1)} ngày · ${issueSummary.over20} vấn đề > 20 ngày`,
    summary: `${issueSummary.open} vấn đề mở`,
    columns: [
      { key: 'id', label: 'Mã vấn đề' },
      { key: 'title', label: 'Nội dung' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'assignee', label: 'Người xử lý' },
      { key: 'opened', label: 'Mở ngày', align: 'center' },
      { key: 'age', label: 'Tuổi (ngày)', align: 'right' },
    ],
    rows: issues
      .slice()
      .sort((a, b) => b.ageDays - a.ageDays)
      .map((i) => ({
        id: i.id,
        cells: {
          id: i.id,
          title: i.title,
          discipline: DISCIPLINE_LABELS[i.discipline],
          assignee: i.assignee,
          opened: fmtDate(i.openedDate),
          age: fmtNum(i.ageDays, 0, 1),
        },
        tone: i.ageDays > 20 ? 'danger' : undefined,
      })),
    footnote: fc,
  };

  drill.gates = {
    key: 'gates',
    title: 'Cổng kiểm soát dự án G1 · G4 · G5 · G6',
    subtitle: 'Mức tuân thủ các cổng quản trị thông tin theo quy trình TEDI CDE',
    columns: [
      { key: 'code', label: 'Cổng', align: 'center' },
      { key: 'name', label: 'Nội dung' },
      { key: 'status', label: 'Trạng thái' },
      { key: 'detail', label: 'Chi tiết' },
    ],
    rows: ds.gateCompliance.map((g) => ({
      id: g.code,
      cells: {
        code: g.code,
        name: g.name,
        status: STATUS_LABELS[g.status],
        detail: g.detail,
      },
      tone: g.status,
    })),
    footnote:
      'G1: chốt đầu vào khảo sát trước khi thiết kế · G4: hồ sơ phát hành có mục đích (POI) · G5: khóa mốc cơ sở · G6: giám sát tác giả. Không thấy bao nhiêu dự án thiết kế khi chưa chốt đầu vào (G1) là khoảng trống được tài liệu phân tích cảnh báo.',
  };

  return {
    meta: ds.meta,
    periodLabel: ds.meta.periodLabel,
    disciplineLabel: disciplineLabel(discipline),
    kpis,
    midp,
    forecast: forecast.points,
    gates: ds.gateCompliance,
    issues: issueSummary,
    gateQueue,
    returns: { rows: reasonRows, total: returnTotal, weeksLabel: `${returnWeeks} tuần` },
    exceptions,
    drill,
  };
}

/* ------------------------------------------------------------------ */
/* Các builder drill-down                                              */
/* ------------------------------------------------------------------ */

function buildOnTimeDrill(
  records: OnTimeRecord[],
  valueText: string,
  footnote: string,
): DrilldownPayload {
  const total = records.length;
  const passed = records.filter((r) => r.onTime).length;
  const rows = records
    .slice()
    .sort((a, b) => Number(a.onTime) - Number(b.onTime) || b.daysLate - a.daysLate)
    .map((r) => ({
      id: r.id,
      tone: (r.onTime ? 'ok' : 'danger') as StatusLevel,
      cells: {
        docId: r.id,
        title: r.title,
        discipline: DISCIPLINE_LABELS[r.discipline],
        planned: fmtDate(r.plannedDate),
        published: fmtDate(r.publishedDate),
        late: r.onTime ? '0' : fmtInt(r.daysLate),
        gate: r.holdingGate ? `${r.holdingGate} · ${GATE_MAP[r.holdingGate].name}` : '—',
        holder: `${r.holderRole} · ${r.holderUnit}`,
        result: r.onTime ? 'Đúng hạn' : 'Trễ hạn',
      },
    }));
  return {
    key: 'on_time',
    kpiCode: 'KPI-01',
    title: 'KPI-01 · Tỷ lệ hồ sơ phát hành đúng hạn',
    subtitle: `${valueText} · ${passed}/${total} hồ sơ đến hạn phát hành đúng hạn · ${total - passed} hồ sơ trễ`,
    summary: `${passed}/${total} đúng hạn trong kỳ`,
    columns: [
      { key: 'docId', label: 'Mã hồ sơ' },
      { key: 'title', label: 'Nội dung' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'planned', label: 'Hạn kế hoạch', align: 'center' },
      { key: 'published', label: 'Ngày phát hành', align: 'center' },
      { key: 'late', label: 'Trễ (ngày)', align: 'right' },
      { key: 'gate', label: 'Cổng đang giữ' },
      { key: 'holder', label: 'Người / đơn vị giữ' },
      { key: 'result', label: 'Kết quả' },
    ],
    rows,
    footnote: `Hạn chuẩn là hạn MIDP/TIDP; chưa có MIDP thì dùng hạn thư mục và đánh dấu “nguồn hạn tạm”. ${footnote}`,
  };
}

function buildCycleDrill(records: GateVisitRecord[], footnote: string): DrilldownPayload {
  const durations = records.map((r) => r.workingDays);
  const med = median(durations);
  const p90 = percentile(durations, 0.9);
  const rows = records
    .slice()
    .sort((a, b) => b.workingDays - a.workingDays)
    .map((r) => {
      const over = r.slaDays !== null && r.workingDays > r.slaDays;
      return {
        id: r.id,
        tone: (over ? 'danger' : undefined) as StatusLevel | undefined,
        cells: {
          docId: r.docId,
          gate: `${r.gate} · ${GATE_MAP[r.gate].name}`,
          discipline: DISCIPLINE_LABELS[r.discipline],
          entered: fmtDate(r.enteredDate),
          completed: fmtDate(r.completedDate),
          days: fmtNum(r.workingDays, 0, 1),
          sla: r.slaDays === null ? '–' : String(r.slaDays),
          result: r.result === 'approved' ? 'Duyệt' : 'Trả lại',
          flag: over ? 'Vượt SLA' : 'Trong SLA',
        },
      };
    });
  return {
    key: 'cycle_time',
    kpiCode: 'KPI-02',
    title: 'KPI-02 · Thời gian chu trình duyệt theo cổng',
    subtitle: `${fmtNum(med ?? 0, 1, 1)} ngày (trung vị) · P90 ${fmtNum(p90 ?? 0, 0, 1)} ngày · ${records.length} lượt qua cổng nội bộ`,
    summary: `Trung vị ${fmtNum(med ?? 0, 1, 1)} ngày · P90 ${fmtNum(p90 ?? 0, 0, 1)} ngày`,
    columns: [
      { key: 'docId', label: 'Mã hồ sơ' },
      { key: 'gate', label: 'Cổng' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'entered', label: 'Vào cổng', align: 'center' },
      { key: 'completed', label: 'Ra cổng', align: 'center' },
      { key: 'days', label: 'Ngày làm việc', align: 'right' },
      { key: 'sla', label: 'SLA (ngày)', align: 'right' },
      { key: 'result', label: 'Kết quả' },
      { key: 'flag', label: 'Cờ' },
    ],
    rows,
    footnote: `Cổng song song tính theo nhánh lâu hơn; trả lại ở bất kỳ nhánh nào tính là không đạt lần đầu. P90 > 6 ngày làm việc là vượt SLA. ${footnote}`,
  };
}

function buildFirstPassDrill(records: KcsVisitRecord[], footnote: string): DrilldownPayload {
  const total = records.length;
  const passed = records.filter((r) => r.firstPass).length;
  const rows = records
    .slice()
    .sort((a, b) => Number(a.firstPass) - Number(b.firstPass))
    .map((r) => ({
      id: r.id,
      tone: (r.firstPass ? 'ok' : 'danger') as StatusLevel,
      cells: {
        docId: r.docId,
        title: r.title,
        gate: `${r.gate} · ${GATE_MAP[r.gate].name}`,
        discipline: DISCIPLINE_LABELS[r.discipline],
        date: fmtDate(r.date),
        result: r.firstPass ? 'Đạt lần đầu' : 'Bị trả lại',
        reason: r.reasonCode ? `${r.reasonCode} – ${RETURN_REASON_LABELS[r.reasonCode] ?? r.reasonCode}` : '—',
      },
    }));
  return {
    key: 'first_pass',
    kpiCode: 'KPI-03',
    title: 'KPI-03 · Tỷ lệ đạt lần đầu tại kiểm soát nội bộ',
    subtitle: `${fmtPct(total ? (passed / total) * 100 : null)} · ${passed}/${total} lượt qua cổng KCS không bị trả lại`,
    summary: `${passed}/${total} lượt đạt lần đầu`,
    columns: [
      { key: 'docId', label: 'Mã hồ sơ' },
      { key: 'title', label: 'Nội dung' },
      { key: 'gate', label: 'Cổng KCS' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'date', label: 'Ngày', align: 'center' },
      { key: 'result', label: 'Kết quả' },
      { key: 'reason', label: 'Mã lý do trả lại' },
    ],
    rows,
    footnote: `Phạm vi cổng: ${KPI_MAP.first_pass.scope ?? ''}. ${footnote}`,
  };
}

function buildRevisionsDrill(records: PublishedRoundRecord[], footnote: string): DrilldownPayload {
  const avg = mean(records.map((r) => r.rounds));
  const many = records.filter((r) => r.rounds >= 3).length;
  const rows = records
    .slice()
    .sort((a, b) => b.rounds - a.rounds)
    .map((r) => ({
      id: r.id,
      tone: (r.rounds >= 3 ? 'warn' : undefined) as StatusLevel | undefined,
      cells: {
        docId: r.docId,
        title: r.title,
        discipline: DISCIPLINE_LABELS[r.discipline],
        rounds: String(r.rounds),
        published: fmtDate(r.publishedDate),
        flag: r.rounds >= 3 ? '≥ 3 vòng' : 'Đạt',
      },
    }));
  return {
    key: 'revisions',
    kpiCode: 'KPI-04',
    title: 'KPI-04 · Số vòng trình duyệt đến phát hành',
    subtitle: `Trung bình ${avg === null ? '—' : fmtNum(avg, 1, 1)} vòng/hồ sơ · ${many} hồ sơ ≥ 3 vòng trên ${records.length} hồ sơ đã phát hành`,
    summary: `${many} hồ sơ ≥ 3 vòng`,
    columns: [
      { key: 'docId', label: 'Mã hồ sơ' },
      { key: 'title', label: 'Nội dung' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'rounds', label: 'Số vòng', align: 'right' },
      { key: 'published', label: 'Ngày phát hành', align: 'center' },
      { key: 'flag', label: 'Cảnh báo' },
    ],
    rows,
    footnote: `Số lần nộp lại trên mỗi hồ sơ đã phát hành (UAT-19). ${footnote}`,
  };
}

function buildOverdueDrill(records: OverdueTaskRecord[], footnote: string): DrilldownPayload {
  const total = records.length;
  const over10 = records.filter((t) => t.daysOverdue > 10).length;
  const rows = records
    .slice()
    .sort((a, b) => b.daysOverdue - a.daysOverdue)
    .map((t) => ({
      id: t.id,
      tone: (t.daysOverdue > 10 ? 'danger' : 'warn') as StatusLevel,
      cells: {
        id: t.docId ?? t.id,
        title: t.title,
        doc: t.docId ?? '—',
        gate: t.gateLabel,
        holder: `${t.holderRole} · ${t.holderUnit}`,
        discipline: DISCIPLINE_LABELS[t.discipline],
        overdue: fmtNum(t.daysOverdue, 0, 1),
      },
    }));
  return {
    key: 'overdue',
    kpiCode: 'KPI-05',
    title: 'KPI-05 · Việc quá hạn đang tồn',
    subtitle: `${total} việc quá hạn · ${over10} việc quá hạn > 10 ngày`,
    summary: `${total} việc quá hạn`,
    columns: [
      { key: 'id', label: 'Mã việc' },
      { key: 'title', label: 'Nội dung' },
      { key: 'doc', label: 'Hồ sơ' },
      { key: 'gate', label: 'Cổng' },
      { key: 'holder', label: 'Người / đơn vị giữ' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'overdue', label: 'Quá hạn (ngày)', align: 'right' },
    ],
    rows,
    footnote: `Việc quá hạn là việc trong Công việc của tôi đã quá hạn, theo cổng và theo tổ chức. Ngưỡng: không việc nào quá hạn > 10 ngày. ${footnote}`,
  };
}

function buildNamingDrill(records: NamingSubmissionRecord[], footnote: string): DrilldownPayload {
  const total = records.length;
  const blocked = records.filter((r) => !r.firstAttemptPassed).length;
  const passed = total - blocked;
  const rows = records
    .slice()
    .sort((a, b) => Number(a.firstAttemptPassed) - Number(b.firstAttemptPassed))
    .map((r) => ({
      id: r.id,
      tone: (r.firstAttemptPassed ? 'ok' : 'danger') as StatusLevel,
      cells: {
        docId: r.docId,
        title: r.title,
        discipline: DISCIPLINE_LABELS[r.discipline],
        result: r.firstAttemptPassed ? 'Đạt ngay lần đầu' : 'Bị chặn',
        violation: r.violation ?? '—',
        submitted: r.submittedAt,
      },
    }));
  return {
    key: 'naming',
    kpiCode: 'KPI-06',
    title: 'KPI-06 · Tỷ lệ tuân thủ naming và metadata khi nộp',
    subtitle: `${fmtPct(total ? (passed / total) * 100 : null)} · ${passed}/${total} hồ sơ chuyển Shared đạt ngay lần đầu · ${blocked} bị chặn`,
    summary: `${blocked} hồ sơ bị chặn`,
    columns: [
      { key: 'docId', label: 'Mã hồ sơ' },
      { key: 'title', label: 'Nội dung' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'result', label: 'Kiểm tra lần đầu' },
      { key: 'violation', label: 'Trường thiếu / vi phạm' },
      { key: 'submitted', label: 'Thời điểm nộp', align: 'center' },
    ],
    rows,
    footnote: `Đánh giá tại cổng nộp hồ sơ (WIP → Shared) theo bộ quy tắc đặt tên và metadata bắt buộc. ${footnote}`,
  };
}

function buildIfcDrill(records: IfcCheckRecord[], footnote: string): DrilldownPayload {
  const total = records.length;
  const passed = records.filter((r) => r.passed).length;
  const totalObjects = records.reduce((s, r) => s + r.objects, 0);
  const totalErrors = records.reduce((s, r) => s + r.blockingErrors, 0);
  const errPer1k = totalObjects ? (totalErrors / totalObjects) * 1000 : null;
  const rows = records
    .slice()
    .sort((a, b) => b.blockingErrors - a.blockingErrors || a.file.localeCompare(b.file))
    .map((r) => ({
      id: r.id,
      tone: (r.passed ? undefined : 'danger') as StatusLevel | undefined,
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
    key: 'ifc',
    kpiCode: 'KPI-07',
    title: 'KPI-07 · Tỷ lệ mô hình IFC đạt quy tắc QA/QC TEDI-CS',
    subtitle: `${fmtPct(total ? (passed / total) * 100 : null)} · ${passed}/${total} file IFC không có lỗi mức chặn · ${errPer1k === null ? '—' : fmtNum(errPer1k, 1, 1)} lỗi/1.000 đối tượng`,
    summary: `${passed}/${total} file IFC đạt quy tắc`,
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
    footnote: `Chỉ tính trên bản hiệu chỉnh mới nhất của mỗi file IFC. ${footnote}`,
  };
}

function buildGateQueueDrill(bucket: GateQueueBucket, footnote: string): DrilldownPayload {
  const gate = bucket.gate;
  const columns: DashboardColumn[] = [
    { key: 'docId', label: 'Mã hồ sơ' },
    { key: 'title', label: 'Nội dung' },
    { key: 'discipline', label: 'Bộ môn' },
    { key: 'age', label: 'Tuổi tại cổng (ngày)', align: 'right' },
    { key: 'holder', label: 'Người / đơn vị giữ' },
    { key: 'sla', label: 'SLA', align: 'center' },
  ];
  const rows: DrillRow[] = bucket.records.map((r) => {
    const over = !gate.external && gate.slaDays !== null && r.ageDays > gate.slaDays;
    return {
      id: `${gate.id}-${r.docId}`,
      tone: over ? 'danger' : undefined,
      cells: {
        docId: r.docId,
        title: r.title,
        discipline: DISCIPLINE_LABELS[r.discipline],
        age: fmtNum(r.ageDays, 1, 1),
        holder: `${r.holderRole} · ${r.holderUnit}`,
        sla: bucket.slaLabel,
      },
    };
  });
  return {
    key: `gate:${gate.id}`,
    title: `Cổng ${gate.id} · ${gate.name}`,
    subtitle: `${bucket.count} hồ sơ đang nằm tại cổng · tuổi trung vị ${bucket.medianAge === null ? '—' : fmtNum(bucket.medianAge, 1, 1)} ngày làm việc · SLA ${bucket.slaLabel}`,
    summary: `${bucket.count} hồ sơ`,
    columns,
    rows,
    footnote: gate.external
      ? `Cổng ${gate.id} là thời gian chờ bên ngoài, không tính vào chỉ số đúng hạn nội bộ. ${footnote}`
      : `SLA bước theo workflow profile đang gán: ${bucket.slaLabel} ngày làm việc. ${footnote}`,
  };
}

/* ------------------------------------------------------------------ */
/* Dựng view Dashboard Điều hành Tổng công ty                          */
/* ------------------------------------------------------------------ */

function formatExecValue(kpiId: KpiId, snapshot: KpiSnapshot): string {
  const v = snapshot.value;
  if (v === null) return 'Chưa có IFC';
  switch (kpiId) {
    case 'on_time':
    case 'first_pass':
    case 'naming':
    case 'ifc':
      return `${Math.round(v)}%`;
    case 'cycle_time':
      return fmtNum(v, 1, 1);
    case 'revisions':
      return fmtNum(v, 1, 1);
    case 'overdue':
      return fmtInt(v);
  }
}

export function buildExecutiveView(ds: ExecutiveDataset): ExecutiveDashboardView {
  const rows: ExecProjectRow[] = ds.projects.map((p) => {
    const cells = {} as Record<KpiId, ExecKpiCell>;
    for (const id of KPI_ORDER) {
      const snapshot = p.snapshot[id];
      const status = statusFor(id, snapshot);
      cells[id] = {
        kpiId: id,
        value: snapshot.value,
        status,
        statusLabel: statusLabelFor(id, status),
        display: formatExecValue(id, snapshot),
      };
    }
    return { id: p.id, name: p.name, center: p.center, isSample: p.isSample, cells };
  });

  const interventionProjects = rows.filter((r) => countDanger(r.cells) >= 2);

  const drill: Record<string, DrilldownPayload> = {};

  drill.pending = {
    key: 'pending',
    title: 'Hồ sơ đang chờ duyệt',
    subtitle: `${ds.pendingApproval.total} hồ sơ đang chờ duyệt trên toàn Tổng công ty · ${ds.pendingApproval.atKcsTct} tại KCS Tổng công ty`,
    summary: `${ds.pendingApproval.total} hồ sơ`,
    columns: [
      { key: 'docId', label: 'Mã hồ sơ' },
      { key: 'title', label: 'Nội dung' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'center', label: 'Trung tâm' },
      { key: 'gate', label: 'Cổng đang giữ' },
      { key: 'holder', label: 'Người / đơn vị giữ' },
      { key: 'age', label: 'Tuổi (ngày)', align: 'right' },
    ],
    rows: ds.pendingApproval.records
      .slice()
      .sort((a, b) => b.ageDays - a.ageDays)
      .map((r) => ({
        id: r.id,
        tone: r.gate === 'C5' ? 'warn' : undefined,
        cells: {
          docId: r.id,
          title: r.title,
          discipline: DISCIPLINE_LABELS[r.discipline],
          center: r.center,
          gate: `${r.gate} · ${GATE_MAP[r.gate].name}`,
          holder: r.holderRole,
          age: fmtNum(r.ageDays, 0, 1),
        },
      })),
    footnote:
      'KCS Tổng công ty phục vụ mọi trung tâm nên tính riêng. Ngày làm việc theo lịch TEDI.',
  };

  drill.projects = {
    key: 'projects',
    title: 'Dự án trên CDE',
    subtitle: `${rows.length} dự án đang theo dõi trên TEDI CDE · ${interventionProjects.length} dự án cần can thiệp`,
    summary: `${rows.length} dự án`,
    columns: [
      { key: 'project', label: 'Dự án' },
      { key: 'center', label: 'Trung tâm' },
      { key: 'danger', label: 'Số chỉ số vượt ngưỡng', align: 'right' },
      { key: 'state', label: 'Trạng thái' },
    ],
    rows: rows.map((r) => {
      const dangerCount = countDanger(r.cells);
      return {
        id: r.id,
        tone: dangerCount >= 2 ? ('warn' as StatusLevel) : undefined,
        cells: {
          project: r.name,
          center: r.center,
          danger: String(dangerCount),
          state: dangerCount >= 2 ? 'Cần can thiệp' : 'Theo dõi',
        },
      };
    }),
    footnote: 'Thí điểm giai đoạn 2026. Dự án cần can thiệp khi có ≥ 2 chỉ số vận hành vượt ngưỡng.',
  };

  drill.intervention = {
    key: 'intervention',
    title: 'Dự án cần can thiệp',
    subtitle: `${interventionProjects.length} dự án có ≥ 2 chỉ số ở mức vượt ngưỡng`,
    summary: `${interventionProjects.length} dự án`,
    columns: [
      { key: 'project', label: 'Dự án' },
      { key: 'center', label: 'Trung tâm' },
      { key: 'danger', label: 'Số chỉ số vượt ngưỡng', align: 'right' },
      { key: 'items', label: 'Chỉ số vượt ngưỡng' },
    ],
    rows: interventionProjects.map((r) => {
      const dangerIds = KPI_ORDER.filter((id) => r.cells[id].status === 'danger');
      return {
        id: r.id,
        tone: 'danger' as StatusLevel,
        cells: {
          project: r.name,
          center: r.center,
          danger: String(dangerIds.length),
          items: dangerIds.map((id) => `${KPI_MAP[id].code} ${KPI_MAP[id].shortName}`).join('; '),
        },
      };
    }),
    footnote: 'Ngưỡng can thiệp: ≥ 2 chỉ số vận hành vượt ngưỡng trong 07 chỉ số. Chỉ số đo theo dự án, trung tâm – không xếp hạng cá nhân.',
  };

  drill.firstpass = {
    key: 'firstpass',
    title: 'Đạt lần đầu KCS (TCT)',
    subtitle: `${ds.orgFirstPass.value}% · ${ds.orgFirstPass.delta >= 0 ? '▲' : '▼'} ${Math.abs(ds.orgFirstPass.delta)} điểm so tuần trước`,
    columns: [
      { key: 'project', label: 'Dự án' },
      { key: 'center', label: 'Trung tâm' },
      { key: 'value', label: 'Đạt lần đầu', align: 'right' },
      { key: 'status', label: 'Trạng thái' },
    ],
    rows: rows.map((r) => ({
      id: r.id,
      cells: {
        project: r.name,
        center: r.center,
        value: r.cells.first_pass.display,
        status: r.cells.first_pass.statusLabel,
      },
    })),
    footnote: 'KPI-03 đang đo nền trong thí điểm (S11–S12), chưa đặt ngưỡng. Chỉ số theo dự án, trung tâm.',
  };

  for (const cq of ds.centerQueue) {
    drill[`center:${cq.center}`] = {
      key: `center:${cq.center}`,
      title: `Hồ sơ chờ duyệt · ${cq.center}`,
      subtitle: `${cq.count} hồ sơ đang chờ duyệt`,
      summary: `${cq.count} hồ sơ`,
      columns: [
        { key: 'docId', label: 'Mã hồ sơ' },
        { key: 'title', label: 'Nội dung' },
        { key: 'gate', label: 'Cổng đang giữ' },
        { key: 'age', label: 'Tuổi (ngày)', align: 'right' },
      ],
      rows: cq.records
        .slice()
        .sort((a, b) => b.ageDays - a.ageDays)
        .map((r) => ({
          id: r.id,
          cells: {
            docId: r.id,
            title: r.title,
            gate: `${r.gate} · ${GATE_MAP[r.gate].name}`,
            age: fmtNum(r.ageDays, 0, 1),
          },
        })),
      footnote:
        cq.center === 'KCS TCT'
          ? 'KCS Tổng công ty phục vụ mọi trung tâm nên tính riêng. Ngày làm việc theo lịch TEDI.'
          : 'Ngày làm việc theo lịch TEDI. Số liệu tổng hợp, không hiển thị cá nhân.',
    };
  }

  return {
    meta: ds.meta,
    summary: {
      projectCount: rows.length,
      interventionCount: interventionProjects.length,
      pendingCount: ds.pendingApproval.total,
      pendingAtKcsTct: ds.pendingApproval.atKcsTct,
      firstPassValue: ds.orgFirstPass.value,
      firstPassDelta: ds.orgFirstPass.delta,
    },
    rows,
    centerQueue: ds.centerQueue.map((c) => ({ center: c.center, count: c.count })),
    kcsMedianDays: ds.kcsMedianDays,
    kcsSlaDays: ds.kcsSlaDays,
    trend: ds.trend,
    drill,
  };
}
