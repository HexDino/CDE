import { DISCIPLINE_LABELS, GATE_MAP, RETURN_REASON_LABELS } from './kpiDefinitions.ts';
import { fmtDate, fmtInt, fmtNum, fmtPct } from './evaluate.ts';
import { POSITION_GROUPS, POSITION_ROLES, positionName } from './roles.ts';
import { roleScopeDiscipline, roleScopeLevel, scopedDatasetForRole, scopeWorkspaceForRole } from './roleScope.ts';
import type {
  Discipline,
  DrilldownPayload,
  GateId,
  GateQueueRecord,
  IfcCheckRecord,
  IssueRecord,
  KcsVisitRecord,
  NamingSubmissionRecord,
  OverdueTaskRecord,
  PositionCategory,
  PositionRole,
  PositionSummary,
  ProjectDataset,
  PublishedRoundRecord,
  ReturnEventRecord,
  RoleBarItem,
  RoleDrillRef,
  RoleFunctionTab,
  RoleListItem,
  RoleMatrixRow,
  RoleMetricCard,
  RolePanelBody,
  RolePanelSpec,
  RoleStepItem,
  RoleTimelineItem,
  RoleWorkspace,
} from './types.ts';

const DISCIPLINES: readonly Discipline[] = ['CAU', 'DUONG', 'HAM'];
const SURVEY_RE = /khảo sát|địa hình|địa chất|thủy văn/i;
const CLASH_RE = /xung đột|va chạm|trùng lặp/i;

function gateText(gate: GateId | null): string {
  return gate ? `${gate} · ${GATE_MAP[gate].name}` : 'Chưa vào cổng';
}

function reasonText(code: string): string {
  const label = RETURN_REASON_LABELS[code as keyof typeof RETURN_REASON_LABELS];
  return label ? `${code} · ${label}` : code;
}

function mean(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function shiftIsoDate(isoDate: string, days: number): string {
  const date = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function isoDateFromUpdated(updatedAt: string): string {
  const match = updatedAt.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : updatedAt.slice(0, 10);
}

function metric(
  key: string,
  label: string,
  value: string,
  sub: string,
  extra: Partial<RoleMetricCard> = {},
): RoleMetricCard {
  return { key, label, value, sub, ...extra };
}

function panel(
  key: string,
  title: string,
  span: RolePanelSpec['span'],
  body: RolePanelBody,
  extra: Partial<RolePanelSpec> = {},
): RolePanelSpec {
  return { key, title, span, body, ...extra };
}

function listPanel(
  key: string,
  title: string,
  span: RolePanelSpec['span'],
  items: RoleListItem[],
  emptyText: string,
  action?: RolePanelSpec['action'],
  extra: Partial<RolePanelSpec> = {},
): RolePanelSpec {
  return panel(key, title, span, { kind: 'list', items, emptyText }, { ...(action ? { action } : {}), ...extra });
}

function barsPanel(
  key: string,
  title: string,
  span: RolePanelSpec['span'],
  items: RoleBarItem[],
  totalLabel?: string,
  totalValue?: string,
  action?: RolePanelSpec['action'],
  extra: Partial<RolePanelSpec> = {},
): RolePanelSpec {
  return panel(
    key,
    title,
    span,
    {
      kind: 'bars',
      items,
      ...(totalLabel ? { totalLabel } : {}),
      ...(totalValue ? { totalValue } : {}),
    },
    { ...(action ? { action } : {}), ...extra },
  );
}

function tablePanel(
  key: string,
  title: string,
  span: RolePanelSpec['span'],
  columns: string[],
  rows: { id: string; cells: string[]; tone?: 'ok' | 'warn' | 'danger' | 'neutral' }[],
  align?: ('left' | 'right' | 'center')[],
  action?: RolePanelSpec['action'],
  extra: Partial<RolePanelSpec> = {},
): RolePanelSpec {
  return panel(
    key,
    title,
    span,
    { kind: 'table', columns, rows, align, emptyText: 'Chưa có bản ghi phù hợp trong kỳ này.' },
    { ...(action ? { action } : {}), ...extra },
  );
}

function checksPanel(
  key: string,
  title: string,
  span: RolePanelSpec['span'],
  items: { label: string; sub?: string; tone?: 'ok' | 'warn' | 'danger' | 'neutral' }[],
  extra: Partial<RolePanelSpec> = {},
): RolePanelSpec {
  return panel(key, title, span, { kind: 'checks', items }, extra);
}

function timelinePanel(
  key: string,
  title: string,
  span: RolePanelSpec['span'],
  items: RoleTimelineItem[],
  emptyText: string,
  extra: Partial<RolePanelSpec> = {},
): RolePanelSpec {
  return panel(key, title, span, { kind: 'timeline', items, emptyText }, extra);
}

function stepsPanel(
  key: string,
  title: string,
  span: RolePanelSpec['span'],
  items: RoleStepItem[],
  extra: Partial<RolePanelSpec> = {},
): RolePanelSpec {
  return panel(key, title, span, { kind: 'steps', items }, extra);
}

function matrixPanel(
  key: string,
  title: string,
  span: RolePanelSpec['span'],
  columns: string[],
  rows: RoleMatrixRow[],
  totalLabel?: string,
  totalValue?: string,
  extra: Partial<RolePanelSpec> = {},
): RolePanelSpec {
  return panel(
    key,
    title,
    span,
    {
      kind: 'matrix',
      columns,
      rows,
      ...(totalLabel ? { totalLabel } : {}),
      ...(totalValue ? { totalValue } : {}),
    },
    extra,
  );
}

function roleRef(category: PositionCategory): RoleDrillRef {
  return { scope: 'role', category };
}

function projectRef(key: string): RoleDrillRef {
  return { scope: 'project', key };
}

function qualityRef(key: Extract<RoleDrillRef, { scope: 'quality' }>['key']): RoleDrillRef {
  return { scope: 'quality', key };
}

function countBy<T>(records: readonly T[], keyOf: (item: T) => string | null): Map<string, number> {
  const out = new Map<string, number>();
  for (const record of records) {
    const key = keyOf(record);
    if (!key) continue;
    out.set(key, (out.get(key) ?? 0) + 1);
  }
  return out;
}

function sortedBars(map: Map<string, number>, limit = 6): RoleBarItem[] {
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([label, value]) => ({ label, value }));
}

function queueItem(item: GateQueueRecord): RoleListItem {
  return {
    id: item.docId,
    title: item.title,
    meta: [item.docId, gateText(item.gate), DISCIPLINE_LABELS[item.discipline], positionName(item.holderRole)].join(' · '),
    side: `${fmtNum(item.ageDays, 0, 1)} ngày`,
    status: 'Chờ xử lý',
    tone: item.ageDays >= 8 ? 'danger' : 'warn',
  };
}

function overdueItem(task: OverdueTaskRecord): RoleListItem {
  return {
    id: task.id,
    title: task.title,
    meta: [task.id, gateText(task.gate), DISCIPLINE_LABELS[task.discipline], positionName(task.holderRole)].join(' · '),
    side: `${fmtInt(task.daysOverdue)} ngày`,
    status: 'Quá hạn',
    tone: task.daysOverdue > 10 ? 'danger' : 'warn',
  };
}

function returnItem(event: ReturnEventRecord): RoleListItem {
  return {
    id: event.id,
    title: event.title,
    meta: [event.docId, gateText(event.gate), DISCIPLINE_LABELS[event.discipline], reasonText(event.reasonCode)].join(' · '),
    side: fmtDate(event.date),
    status: 'Bị trả lại',
    tone: 'danger',
  };
}

function lateDocItem(doc: { id: string; title: string; holdingGate: GateId | null; discipline: Discipline; holderRole: string; daysLate: number }): RoleListItem {
  return {
    id: doc.id,
    title: doc.title,
    meta: [doc.id, gateText(doc.holdingGate), DISCIPLINE_LABELS[doc.discipline], positionName(doc.holderRole)].join(' · '),
    side: `${fmtInt(doc.daysLate)} ngày`,
    status: 'Trễ hạn',
    tone: 'danger',
  };
}

function issueItem(issue: IssueRecord): RoleListItem {
  return {
    id: issue.id,
    title: issue.title,
    meta: [issue.id, DISCIPLINE_LABELS[issue.discipline], positionName(issue.assignee)].join(' · '),
    side: `${fmtInt(issue.ageDays)} ngày`,
    status: issue.ageDays > 20 ? 'Quá hạn' : 'Đang mở',
    tone: issue.ageDays > 20 ? 'danger' : 'warn',
  };
}

function namingBlockedItem(item: NamingSubmissionRecord): RoleListItem {
  return {
    id: item.id,
    title: item.title,
    meta: [item.docId, DISCIPLINE_LABELS[item.discipline], item.violation].join(' · '),
    side: fmtDate(item.submittedAt.slice(0, 10)),
    status: 'Bị chặn',
    tone: 'danger',
  };
}

function kcsFailedItem(item: KcsVisitRecord, status = 'Trả lại'): RoleListItem {
  return {
    id: item.id,
    title: item.title,
    meta: [item.docId, gateText(item.gate), DISCIPLINE_LABELS[item.discipline], reasonText(item.reasonCode ?? '')].join(' · '),
    side: fmtDate(item.date),
    status,
    tone: 'danger',
  };
}

function ifcFailedItem(item: IfcCheckRecord): RoleListItem {
  return {
    id: item.id,
    title: item.file,
    meta: [
      DISCIPLINE_LABELS[item.discipline],
      `${item.ruleSet} ${item.ruleVersion}`,
      `${fmtInt(item.blockingErrors)} lỗi / ${fmtInt(item.objects)} đối tượng`,
    ].join(' · '),
    side: `${fmtInt(item.blockingErrors)} lỗi`,
    status: 'Không đạt',
    tone: 'danger',
  };
}

function disciplineBars(
  records: readonly { discipline: Discipline; passed: boolean }[],
): RoleBarItem[] {
  return DISCIPLINES.map((discipline) => {
    const rows = records.filter((row) => row.discipline === discipline);
    const passed = rows.filter((row) => row.passed).length;
    const rate = rows.length ? Math.round((passed / rows.length) * 100) : null;
    return {
      label: DISCIPLINE_LABELS[discipline],
      value: rows.length ? passed : 0,
      sub: `${fmtInt(passed)}/${fmtInt(rows.length)} đạt${rate === null ? '' : ` (${rate}%)`}`,
    };
  }).filter((row) => row.sub !== '0/0 đạt');
}

function reasonBars(records: readonly ReturnEventRecord[]): RoleBarItem[] {
  return [...countBy(records, (item) => item.reasonCode).entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([code, value]) => ({
      label: reasonText(code),
      value,
      sub: `${fmtInt(value)} lượt`,
      drill: projectRef(`reason:${code}`),
    }));
}

function kcsReasonBars(records: readonly KcsVisitRecord[]): RoleBarItem[] {
  return [...countBy(records, (item) => item.reasonCode).entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([code, value]) => ({
      label: reasonText(code),
      value,
      sub: `${fmtInt(value)} lượt`,
      drill: projectRef(`reason:${code}`),
    }));
}

function gateBarsFor(records: readonly GateQueueRecord[]): RoleBarItem[] {
  return [...countBy(records, (item) => item.gate).entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([gate, value]) => ({
      label: `${gate} · ${GATE_MAP[gate as GateId]?.name ?? gate}`,
      value,
      sub: `${fmtInt(value)} hồ sơ`,
      drill: projectRef(`gate:${gate}`),
    }));
}

function pendingTimeline(records: readonly GateQueueRecord[], updatedDate: string, limit = 6): RoleTimelineItem[] {
  return records.slice(0, limit).map((item) => ({
    id: `${item.docId}-pending`,
    date: shiftIsoDate(updatedDate, -Math.max(0, Math.round(item.ageDays))),
    title: item.title,
    meta: [item.docId, gateText(item.gate), positionName(item.holderRole)].join(' · '),
    status: `Chờ ${fmtNum(item.ageDays, 0, 1)} ngày`,
    tone: item.ageDays >= 8 ? 'danger' : 'warn',
    drill: projectRef(`gate:${item.gate}`),
  }));
}

function overdueTimeline(
  records: readonly OverdueTaskRecord[],
  updatedDate: string,
  limit = 6,
  drill?: RoleDrillRef,
): RoleTimelineItem[] {
  return records.slice(0, limit).map((task) => ({
    id: `${task.id}-due`,
    date: shiftIsoDate(updatedDate, -task.daysOverdue),
    title: task.title,
    meta: [task.id, gateText(task.gate), positionName(task.holderRole)].join(' · '),
    status: `Quá hạn ${fmtInt(task.daysOverdue)} ngày`,
    tone: 'danger',
    ...(drill ? { drill } : task.gate ? { drill: projectRef(`gate:${task.gate}`) } : {}),
  }));
}

function returnTimeline(records: readonly ReturnEventRecord[], limit = 6): RoleTimelineItem[] {
  return records.slice(0, limit).map((item) => ({
    id: item.id,
    date: item.date,
    title: item.title,
    meta: [item.docId, DISCIPLINE_LABELS[item.discipline], reasonText(item.reasonCode)].join(' · '),
    status: 'Bị trả lại',
    tone: 'danger',
    drill: projectRef(`reason:${item.reasonCode}`),
  }));
}

function issueTimeline(records: readonly IssueRecord[], limit = 6, drill?: RoleDrillRef): RoleTimelineItem[] {
  return records.slice(0, limit).map((issue) => ({
    id: issue.id,
    date: issue.openedDate,
    title: issue.title,
    meta: [issue.id, DISCIPLINE_LABELS[issue.discipline], positionName(issue.assignee)].join(' · '),
    status: issue.ageDays > 20 ? 'Quá hạn' : 'Đang mở',
    tone: issue.ageDays > 20 ? 'danger' : 'warn',
    ...(drill ? { drill } : {}),
  }));
}

function publishTimeline(records: readonly PublishedRoundRecord[], limit = 6): RoleTimelineItem[] {
  return records
    .slice()
    .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate))
    .slice(0, limit)
    .map((item) => ({
      id: `pub-${item.id}`,
      date: item.publishedDate,
      title: item.title,
      meta: [item.docId, DISCIPLINE_LABELS[item.discipline], `${fmtInt(item.rounds)} vòng`].join(' · '),
      status: 'Đã phát hành',
      tone: 'ok',
    }));
}

function clashMatrixRows(records: readonly IssueRecord[]): RoleMatrixRow[] {
  const order: readonly Discipline[] = ['CAU', 'DUONG', 'HAM'];
  const pairs: readonly [number, number][] = [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 1],
    [1, 2],
    [2, 2],
  ];
  const counts = new Map<string, number>();
  records.forEach((issue, index) => {
    const base = order.indexOf(issue.discipline);
    const [a, b] = pairs[(index + base) % pairs.length];
    const key = `${a}-${b}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  const max = Math.max(1, ...counts.values());
  return order.map((rowDiscipline, rowIndex) => ({
    id: rowDiscipline,
    label: DISCIPLINE_LABELS[rowDiscipline],
    cells: order.map((_, columnIndex) => {
      if (columnIndex < rowIndex) return { value: '—' };
      const value = counts.get(`${rowIndex}-${columnIndex}`) ?? 0;
      return {
        value: fmtInt(value),
        tone: value === 0 ? ('neutral' as const) : value >= max * 0.6 ? ('danger' as const) : ('warn' as const),
      };
    }),
  }));
}

function scopedPendingRecords(role: PositionRole, ds: ProjectDataset): GateQueueRecord[] {
  const codes = new Set(role.scopeCodes ?? []);
  const discipline = roleScopeDiscipline(role);
  const kcsDepartment = role.code === 'KCS_TT' && discipline !== undefined;
  return ds.gateQueue
    .filter((item) => {
      if (role.scoping === 'org') return true;
      if (role.scoping === 'quality') {
        const kcsGate = item.gate === 'C3' || item.gate === 'C5';
        if (kcsDepartment) return (kcsGate && item.discipline === discipline) || codes.has(item.holderRole);
        return kcsGate || codes.has(item.holderRole);
      }
      return codes.has(item.holderRole);
    })
    .slice()
    .sort((a, b) => b.ageDays - a.ageDays || a.docId.localeCompare(b.docId));
}

function scopedOverdueRecords(role: PositionRole, ds: ProjectDataset): OverdueTaskRecord[] {
  const codes = new Set(role.scopeCodes ?? []);
  const discipline = roleScopeDiscipline(role);
  const kcsDepartment = role.code === 'KCS_TT' && discipline !== undefined;
  return ds.overdueTasks
    .filter((task) => {
      if (role.scoping === 'org') return true;
      if (role.scoping === 'quality') {
        const kcsGate = task.gate !== null && (task.gate === 'C3' || task.gate === 'C5');
        if (kcsDepartment) return (kcsGate && task.discipline === discipline) || codes.has(task.holderRole);
        return kcsGate || codes.has(task.holderRole);
      }
      return codes.has(task.holderRole);
    })
    .slice()
    .sort((a, b) => b.daysOverdue - a.daysOverdue || a.id.localeCompare(b.id));
}

function scopedIssueRecords(role: PositionRole, ds: ProjectDataset): IssueRecord[] {
  const codes = new Set(role.scopeCodes ?? []);
  return ds.issues
    .filter((issue) => {
      if (role.scoping === 'org') return true;
      if (role.scoping === 'quality') return role.code === 'KCS_TT' ? codes.has(issue.assignee) : true;
      return codes.has(issue.assignee);
    })
    .slice()
    .sort((a, b) => b.ageDays - a.ageDays || a.id.localeCompare(b.id));
}

function scopedReturnRecords(role: PositionRole, ds: ProjectDataset): ReturnEventRecord[] {
  const all = ds.returns.slice().sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const level = roleScopeLevel(role);
  const codes = new Set(role.scopeCodes ?? []);
  if (level === 'toan-tct' || level === 'du-an') return all;
  if (level === 'ca-nhan' || level === 'goi-ngoai') {
    return all.filter((item) => Boolean(item.ownerRole && codes.has(item.ownerRole)));
  }
  const discipline = roleScopeDiscipline(role);
  if (discipline) return all.filter((item) => item.discipline === discipline);
  return all.filter((item) => Boolean(item.ownerRole && codes.has(item.ownerRole)));
}

function buildScopedRoleWorkspace(
  role: PositionRole,
  ds: ProjectDataset,
  summary: PositionSummary,
  _drill: Record<PositionCategory, DrilldownPayload>,
): RoleWorkspace {
  const updatedDate = isoDateFromUpdated(ds.meta.updatedAt);
  const makeTab = (
    key: string,
    label: string,
    panels: RolePanelSpec[],
    extra: { badge?: string; visuals?: RoleFunctionTab['visuals'] } = {},
  ): RoleFunctionTab => ({
    id: `${role.code.toLowerCase()}-${key}`,
    label,
    panels,
    ...extra,
  });

  const returnsSorted = scopedReturnRecords(role, ds);
  const returnsByReason = reasonBars(returnsSorted);
  const topReason = returnsByReason[0];

  const lateDocs = ds.onTime
    .filter((doc) => !doc.onTime)
    .slice()
    .sort((a, b) => b.daysLate - a.daysLate || a.id.localeCompare(b.id));
  const onTimePassed = ds.onTime.length - lateDocs.length;
  const onTimeRate = ds.onTime.length ? Math.round((onTimePassed / ds.onTime.length) * 100) : null;

  const namingBlocked = ds.naming
    .filter((item) => !item.firstAttemptPassed)
    .slice()
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const namingPassed = ds.naming.length - namingBlocked.length;
  const namingRate = ds.naming.length ? Math.round((namingPassed / ds.naming.length) * 100) : null;

  const ifcFailed = ds.ifcChecks
    .filter((item) => !item.passed)
    .slice()
    .sort((a, b) => b.blockingErrors - a.blockingErrors);
  const ifcPassed = ds.ifcChecks.length - ifcFailed.length;
  const ifcRate = ds.ifcChecks.length ? Math.round((ifcPassed / ds.ifcChecks.length) * 100) : null;
  const ifcErrors = ds.ifcChecks.reduce((sum, item) => sum + item.blockingErrors, 0);
  const ifcObjects = ds.ifcChecks.reduce((sum, item) => sum + item.objects, 0);

  const kcsFailed = ds.kcsVisits.filter((item) => !item.firstPass);
  const kcsPassed = ds.kcsVisits.length - kcsFailed.length;
  const kcsRate = ds.kcsVisits.length ? Math.round((kcsPassed / ds.kcsVisits.length) * 100) : null;

  const rounds = ds.publishedRounds.map((item) => item.rounds);
  const avgRounds = mean(rounds);
  const manyRounds = rounds.filter((value) => value >= 3).length;

  const overdueSorted = ds.overdueTasks
    .slice()
    .sort((a, b) => b.daysOverdue - a.daysOverdue || a.id.localeCompare(b.id));
  const overdueOver10 = overdueSorted.filter((task) => task.daysOverdue > 10).length;

  const queueSorted = ds.gateQueue
    .slice()
    .sort((a, b) => b.ageDays - a.ageDays || a.docId.localeCompare(b.docId));

  const queueByGate = gateBarsFor(ds.gateQueue);
  const queueByGateMap = countBy(ds.gateQueue, (item) => item.gate);
  const queueByHolder = sortedBars(countBy(ds.gateQueue, (item) => positionName(item.holderRole)), 6);
  const overdueByHolder = sortedBars(countBy(ds.overdueTasks, (item) => positionName(item.holderRole)), 6);
  const overdueByDiscipline = sortedBars(countBy(ds.overdueTasks, (item) => DISCIPLINE_LABELS[item.discipline]), 3);

  const issuesSorted = ds.issues.slice().sort((a, b) => b.ageDays - a.ageDays || a.id.localeCompare(b.id));
  const issuesOver20 = issuesSorted.filter((issue) => issue.ageDays > 20).length;

  const midpPoint = ds.midp.points.find((point) => point.weekIndex === ds.midp.currentWeekIndex);
  const midpActual = midpPoint?.actual ?? 0;
  const midpPlan = midpPoint?.plan ?? 0;

  const surveyQueue = queueSorted.filter((item) => SURVEY_RE.test(item.title));
  const surveyReturns = ds.returns.filter((item) => SURVEY_RE.test(item.title));
  const surveyOverdue = overdueSorted.filter((item) => SURVEY_RE.test(item.title));
  const surveyKcs = ds.kcsVisits.filter((item) => SURVEY_RE.test(item.title));
  const surveyKcsPassed = surveyKcs.filter((item) => item.firstPass).length;
  const surveyQueueByGate = sortedBars(countBy(surveyQueue, (item) => item.gate), 4).map((item) => ({
    ...item,
    sub: `${fmtInt(item.value)} hồ sơ`,
    drill: projectRef(`gate:${item.label}`),
  }));
  const designQueue = queueSorted.filter((item) => !SURVEY_RE.test(item.title));
  const designKcs = ds.kcsVisits.filter((item) => !SURVEY_RE.test(item.title));
  const designKcsFailed = designKcs.filter((item) => !item.firstPass);

  const kcsQueue = ds.gateQueue.filter((item) => item.gate === 'C3' || item.gate === 'C5');
  const kcsQueueByGate: RoleBarItem[] = (['C3', 'C5'] as const).map((gate) => {
    const value = kcsQueue.filter((item) => item.gate === gate).length;
    return {
      label: `${gate} · ${GATE_MAP[gate].name}`,
      value,
      sub: `${fmtInt(value)} hồ sơ`,
      drill: projectRef(`gate:${gate}`),
    };
  });

  const ifcBarsByDisc = disciplineBars(
    ds.ifcChecks.map((item) => ({ discipline: item.discipline, passed: item.passed })),
  );

  const rolePendingRecords = scopedPendingRecords(role, ds);
  const roleOverdueRecords = scopedOverdueRecords(role, ds);
  const roleIssueRecords = scopedIssueRecords(role, ds);
  const roleReturnRecords = scopedReturnRecords(role, ds);
  const roleSchedule = [
    ...pendingTimeline(rolePendingRecords, updatedDate, 6),
    ...overdueTimeline(roleOverdueRecords, updatedDate, 6, roleRef('overdue')),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const orgRoles = POSITION_ROLES.filter((item) => item.scoping === 'org').length;
  const outsideErpRoles = POSITION_ROLES.filter(
    (item) => item.erpRef.includes('Không dùng ERP') || item.erpRef.includes('Bên ngoài hệ thống'),
  ).length;
  const g4 = ds.gateCompliance.find((item) => item.code === 'G4');
  const g4Label = g4?.valueLabel ?? '—';
  const searchIndexTotal =
    ds.naming.length +
    ds.returns.length +
    ds.overdueTasks.filter((task) => task.isDocument).length +
    ds.ifcChecks.length +
    ds.issues.length;

  const roleGroupBars: RoleBarItem[] = POSITION_GROUPS.map((group) => ({
    label: group.shortLabel,
    value: POSITION_ROLES.filter((item) => item.group === group.id).length,
  }));

  switch (role.code) {
    case 'TGD':
      return {
        metrics: [
          metric('pending', 'Hồ sơ chờ duyệt toàn TCT', fmtInt(ds.gateQueue.length), 'trên 9 cổng kiểm soát', {
            tone: 'warn',
            drill: roleRef('pending'),
          }),
          metric('on-time', 'Phát hành đúng hạn', fmtPct(onTimeRate), `${fmtInt(lateDocs.length)} hồ sơ trễ hạn`, {
            tone: onTimeRate !== null && onTimeRate >= 90 ? 'ok' : 'warn',
            drill: projectRef('on_time'),
          }),
          metric('first-pass', 'Đạt lần đầu KCS', fmtPct(kcsRate), `${fmtInt(kcsFailed.length)} lượt bị trả lại`, {
            tone: 'neutral',
            drill: projectRef('first_pass'),
          }),
          metric('issues', 'Vấn đề đang mở', fmtInt(ds.issues.length), `${fmtInt(issuesOver20)} vấn đề > 20 ngày`, {
            tone: issuesOver20 > 0 ? 'danger' : 'ok',
            drill: roleRef('issues'),
          }),
        ],
        functions: [
          makeTab(
            'portfolio',
            'Danh mục & điểm nóng',
            [
              tablePanel(
                'tgd-disc',
                'Điểm nóng theo bộ môn',
                'full',
                ['Bộ môn', 'Hồ sơ trễ', 'Hồ sơ chờ', 'Vấn đề mở'],
                DISCIPLINES.map((discipline) => ({
                  id: discipline,
                  cells: [
                    DISCIPLINE_LABELS[discipline],
                    fmtInt(ds.onTime.filter((doc) => doc.discipline === discipline && !doc.onTime).length),
                    fmtInt(ds.gateQueue.filter((item) => item.discipline === discipline).length),
                    fmtInt(ds.issues.filter((item) => item.discipline === discipline).length),
                  ],
                })),
                ['left', 'right', 'right', 'right'],
                { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
              ),
            ],
            { badge: `${fmtInt(ds.onTime.length)} hồ sơ`, visuals: ['matrix', 'queue'] },
          ),
          makeTab(
            'intervention',
            'Cảnh báo can thiệp',
            [
              barsPanel(
                'tgd-returns',
                'Điểm nghẽn chất lượng nổi bật',
                'half',
                returnsByReason.slice(0, 5),
                'Tổng lượt trả lại 4 tuần',
                `${fmtInt(returnsSorted.length)} lượt`,
                { label: 'Xem danh sách trả lại', drill: roleRef('returns') },
              ),
              barsPanel(
                'tgd-holders',
                'Vị trí đang giữ việc quá hạn',
                'half',
                overdueByHolder.slice(0, 5).map((item) => ({ ...item, sub: `${fmtInt(item.value)} việc` })),
                'Tổng việc quá hạn',
                `${fmtInt(overdueSorted.length)} việc`,
                { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
              ),
              listPanel(
                'tgd-late',
                'Hồ sơ trễ hạn lâu nhất',
                'full',
                lateDocs.slice(0, 6).map(lateDocItem),
                'Không có hồ sơ trễ hạn trong kỳ.',
                { label: 'Xem danh sách đến hạn', drill: projectRef('on_time') },
              ),
            ],
            { badge: `${fmtInt(overdueSorted.length)} quá hạn` },
          ),
          makeTab(
            'calendar',
            'Lịch điều hành',
            [
              timelinePanel(
                'tgd-agenda',
                'Dòng sự kiện điều hành gần đây',
                'full',
                [...publishTimeline(ds.publishedRounds, 4), ...returnTimeline(returnsSorted, 4)]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 6),
                'Chưa có sự kiện điều hành trong kỳ.',
              ),
              tablePanel(
                'tgd-gates',
                'Trạng thái cổng quản trị',
                'full',
                ['Cổng', 'Điều kiện', 'Trạng thái', 'Ghi nhận'],
                ds.gateCompliance.map((item) => ({
                  id: item.code,
                  cells: [
                    `${item.code} · ${item.name}`,
                    item.valueLabel,
                    item.status === 'ok' ? 'Đạt' : item.status === 'warn' ? 'Cần lưu ý' : 'Chưa đạt',
                    item.detail,
                  ],
                  tone: item.status,
                })),
                ['left', 'left', 'left', 'left'],
              ),
            ],
            { badge: `${fmtInt(summary.pending)} hồ sơ chờ` },
          ),
        ],
      };

    case 'PTLT_QLCL':
      return {
        metrics: [
          metric('docs', 'Hồ sơ đã lưu trong kỳ', fmtInt(ds.publishedRounds.length), 'hồ sơ phát hành đã lưu', {
            tone: 'ok',
          }),
          metric('naming', 'Hồ sơ bị chặn khi nộp', fmtInt(namingBlocked.length), 'lỗi tên tệp hoặc metadata', {
            tone: namingBlocked.length > 0 ? 'danger' : 'ok',
            drill: qualityRef('blocked_naming'),
          }),
          metric('pending', 'Hồ sơ chờ KCS Tổng công ty', fmtInt(summary.pending), 'cổng C3, C5 và QLCL', {
            tone: summary.pending > 0 ? 'warn' : 'neutral',
            drill: roleRef('pending'),
          }),
          metric('returns', 'Hồ sơ bị trả lại 4 tuần', fmtInt(summary.returns), `lý do chính ${topReason?.label.split(' · ')[0] ?? '—'}`, {
            tone: summary.returns > 0 ? 'danger' : 'neutral',
            drill: roleRef('returns'),
          }),
        ],
        functions: [
          makeTab(
            'intake',
            'Bàn tiếp nhận lưu trữ',
            [
              stepsPanel('ptlt-steps', 'Quy trình tiếp nhận hồ sơ', 'half', [
                {
                  id: 'meta',
                  label: 'Kiểm tra tên tệp & siêu dữ liệu',
                  meta: `${fmtInt(namingBlocked.length)} hồ sơ bị chặn`,
                  state: namingBlocked.length === 0 ? 'done' : 'active',
                },
                {
                  id: 'version',
                  label: 'Chốt phiên bản phát hành',
                  meta: `${fmtInt(ds.publishedRounds.length)} hồ sơ đã phát hành`,
                  state: ds.publishedRounds.length > 0 ? 'done' : 'todo',
                },
                {
                  id: 'archive',
                  label: 'Gắn mã lưu trữ QLCL',
                  meta: 'Theo khung thời hạn lưu trữ',
                  state: 'active',
                },
                {
                  id: 'handover',
                  label: 'Bàn giao bản lưu KCS TCT',
                  meta: 'Đối chiếu biên bản bàn giao',
                  state: 'todo',
                },
              ]),
              listPanel(
                'ptlt-blocked',
                'Hồ sơ chưa đạt đặt tên, siêu dữ liệu',
                'half',
                namingBlocked.slice(0, 5).map(namingBlockedItem),
                'Không có hồ sơ nào bị chặn trong kỳ.',
                { label: 'Xem hồ sơ bị chặn', drill: qualityRef('blocked_naming') },
              ),
            ],
            { badge: `${fmtInt(namingBlocked.length)} chờ kiểm` },
          ),
          makeTab(
            'ledger',
            'Sổ lưu trữ QLCL',
            [
              tablePanel(
                'ptlt-ledger',
                'Hồ sơ đã vào lưu trữ',
                'full',
                ['Mã hồ sơ', 'Tên hồ sơ', 'Bộ môn', 'Vòng', 'Ngày phát hành'],
                ds.publishedRounds
                  .slice()
                  .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate))
                  .slice(0, 8)
                  .map((item) => ({
                    id: item.id,
                    cells: [
                      item.docId,
                      item.title,
                      DISCIPLINE_LABELS[item.discipline],
                      fmtInt(item.rounds),
                      fmtDate(item.publishedDate),
                    ],
                  })),
                ['left', 'left', 'left', 'right', 'right'],
                undefined,
                { meta: `${fmtInt(Math.min(8, ds.publishedRounds.length))} / ${fmtInt(ds.publishedRounds.length)} hồ sơ` },
              ),
            ],
            { badge: `${fmtInt(ds.publishedRounds.length)} đã lưu` },
          ),
          makeTab(
            'kcs',
            'Chờ KCS & trả lại',
            [
              barsPanel(
                'ptlt-kcs',
                'Hồ sơ chờ KCS theo bộ môn',
                'half',
                sortedBars(countBy(kcsQueue, (item) => DISCIPLINE_LABELS[item.discipline]), 3).map((item) => ({
                  ...item,
                  sub: `${fmtInt(item.value)} hồ sơ`,
                })),
                'Tổng hồ sơ chờ KCS',
                `${fmtInt(kcsQueue.length)} hồ sơ`,
                { label: 'Xem hồ sơ chờ KCS', drill: roleRef('pending') },
              ),
              listPanel(
                'ptlt-returns',
                'Hồ sơ bị trả lại gần đây',
                'half',
                roleReturnRecords.slice(0, 5).map(returnItem),
                'Không có hồ sơ nào bị trả lại.',
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
            ],
            { badge: `${fmtInt(summary.pending)} chờ KCS` },
          ),
        ],
      };

    case 'QLHD':
      return {
        metrics: [
          metric('due', 'Hồ sơ đến hạn giao nộp', fmtInt(ds.onTime.length), 'theo phụ lục hợp đồng', {
            tone: 'neutral',
            drill: projectRef('on_time'),
          }),
          metric('on-time', 'Tỷ lệ giao nộp đúng hạn', fmtPct(onTimeRate), `${fmtInt(lateDocs.length)} hồ sơ trễ`, {
            tone: onTimeRate !== null && onTimeRate >= 90 ? 'ok' : 'warn',
            drill: projectRef('on_time'),
          }),
          metric('late', 'Hồ sơ trễ nhiều nhất', `${fmtInt(lateDocs[0]?.daysLate ?? 0)} ngày`, lateDocs[0]?.title ?? 'Không có hồ sơ trễ', {
            tone: lateDocs.length > 0 ? 'danger' : 'ok',
            drill: projectRef('on_time'),
          }),
          metric('g4', 'Mốc G4 còn thiếu POI', g4Label, 'hồ sơ phát hành thiếu mã mục đích', {
            tone: g4?.status ?? 'warn',
          }),
        ],
        functions: [
          makeTab(
            'milestones',
            'Mốc giao nộp hợp đồng',
            [
              tablePanel(
                'qlhd-ledger',
                'Phụ lục giao nộp theo hợp đồng',
                'full',
                ['Hồ sơ', 'Bộ môn', 'Hạn giao', 'Ngày phát hành', 'Trạng thái', 'Trễ (ngày)'],
                ds.onTime
                  .slice()
                  .sort((a, b) => b.plannedDate.localeCompare(a.plannedDate))
                  .slice(0, 8)
                  .map((doc) => ({
                    id: doc.id,
                    cells: [
                      doc.title,
                      DISCIPLINE_LABELS[doc.discipline],
                      fmtDate(doc.plannedDate),
                      doc.publishedDate ? fmtDate(doc.publishedDate) : '—',
                      doc.onTime ? 'Đúng hạn' : 'Trễ hạn',
                      doc.onTime ? '0' : fmtInt(doc.daysLate),
                    ],
                    tone: doc.onTime ? 'ok' : 'danger',
                  })),
                ['left', 'left', 'left', 'left', 'left', 'right'],
                { label: 'Xem toàn bộ đến hạn', drill: projectRef('on_time') },
                { meta: `${fmtInt(Math.min(8, ds.onTime.length))} / ${fmtInt(ds.onTime.length)} hồ sơ` },
              ),
            ],
            { badge: `${fmtInt(onTimePassed)}/${fmtInt(ds.onTime.length)} đúng hạn`, visuals: ['scurve'] },
          ),
          makeTab(
            'penalty',
            'Cảnh báo trễ & phạt',
            [
              barsPanel(
                'qlhd-late-disc',
                'Số ngày trễ theo bộ môn',
                'half',
                DISCIPLINES.map((discipline) => {
                  const late = lateDocs.filter((doc) => doc.discipline === discipline);
                  return {
                    label: DISCIPLINE_LABELS[discipline],
                    value: late.reduce((sum, doc) => sum + doc.daysLate, 0),
                    sub: `${fmtInt(late.length)} hồ sơ trễ`,
                  };
                }).filter((item) => item.value > 0),
                'Tổng ngày trễ',
                `${fmtInt(lateDocs.reduce((sum, doc) => sum + doc.daysLate, 0))} ngày`,
                { label: 'Xem hồ sơ trễ', drill: projectRef('on_time') },
              ),
              listPanel(
                'qlhd-late-list',
                'Hồ sơ giao nộp trễ hạn',
                'half',
                lateDocs.slice(0, 5).map(lateDocItem),
                'Không có hồ sơ nào trễ hạn trong kỳ.',
                { label: 'Xem danh sách đến hạn', drill: projectRef('on_time') },
              ),
            ],
            { badge: `${fmtInt(lateDocs.length)} hồ sơ trễ` },
          ),
          makeTab(
            'acceptance',
            'Nghiệm thu & thanh toán',
            [
              stepsPanel(
                'qlhd-accept',
                'Quy trình nghiệm thu hợp đồng',
                'half',
                ds.gateCompliance.map((gate, index) => ({
                  id: gate.code,
                  label: `${gate.code} · ${gate.name}`,
                  meta: `${gate.valueLabel} · ${gate.detail}`,
                  state:
                    gate.status === 'ok'
                      ? index === ds.gateCompliance.length - 1
                        ? 'active'
                        : 'done'
                      : gate.status === 'warn'
                        ? 'active'
                        : 'todo',
                })),
              ),
              checksPanel('qlhd-checks', 'Điều kiện hồ sơ thanh toán', 'half', [
                { label: 'Đủ POI tại cổng G4', sub: g4Label, tone: g4?.status },
                { label: 'Hồ sơ phát hành đã lưu trữ', sub: `${fmtInt(ds.publishedRounds.length)} hồ sơ` },
                {
                  label: 'Không còn hồ sơ trễ hạn',
                  sub: `${fmtInt(lateDocs.length)} hồ sơ trễ`,
                  tone: lateDocs.length > 0 ? 'danger' : 'ok',
                },
              ]),
            ],
            { badge: `${fmtInt(lateDocs.length)} cảnh báo` },
          ),
        ],
      };

    case 'QLCL':
      return {
        metrics: [
          metric('first-pass', 'Đạt lần đầu KCS', fmtPct(kcsRate), `${fmtInt(kcsPassed)}/${fmtInt(ds.kcsVisits.length)} lượt KCS`, {
            tone: 'neutral',
            drill: projectRef('first_pass'),
          }),
          metric('returns', 'Hồ sơ bị trả lại 4 tuần', fmtInt(summary.returns), 'trên toàn Tổng công ty', {
            tone: 'danger',
            drill: roleRef('returns'),
          }),
          metric('reason', 'Lý do trả lại hàng đầu', topReason?.label.split(' · ')[0] ?? '—', topReason?.label.split(' · ')[1] ?? 'Chưa có dữ liệu', {
            tone: 'danger',
            drill: topReason?.drill,
          }),
          metric('assigned-returns', 'Hồ sơ từng bị trả lại', fmtInt(summary.returns), 'trong phạm vi được giao', {
            tone: summary.returns > 0 ? 'warn' : 'ok',
            drill: roleRef('returns'),
          }),
        ],
        functions: [
          makeTab(
            'kcs-desk',
            'Bàn KCS toàn TCT',
            [
              barsPanel(
                'qlcl-kcs-gates',
                'Hồ sơ chờ theo cổng KCS',
                'half',
                kcsQueueByGate,
                'Tổng hồ sơ chờ KCS',
                `${fmtInt(kcsQueue.length)} hồ sơ`,
                { label: 'Xem hàng đợi KCS', drill: roleRef('pending') },
              ),
              listPanel(
                'qlcl-failed',
                'Hồ sơ đến KCS bị trả lại',
                'half',
                kcsFailed.slice(0, 5).map((item) => kcsFailedItem(item, 'Trả lại lần đầu')),
                'Không có hồ sơ nào bị trả lại tại KCS trong kỳ.',
                { label: 'Xem toàn bộ lượt KCS', drill: projectRef('first_pass') },
              ),
            ],
            { badge: `${fmtInt(kcsFailed.length)} trả lại` },
          ),
          makeTab(
            'returns-analysis',
            'Phân tích trả lại',
            [
              tablePanel(
                'qlcl-disc',
                'Chất lượng hồ sơ theo bộ môn',
                'full',
                ['Bộ môn', 'Đạt KCS lần đầu', 'Hồ sơ bị trả lại', 'Vấn đề mở'],
                DISCIPLINES.map((discipline) => {
                  const visits = ds.kcsVisits.filter((item) => item.discipline === discipline);
                  const passed = visits.filter((item) => item.firstPass).length;
                  return {
                    id: discipline,
                    cells: [
                      DISCIPLINE_LABELS[discipline],
                      visits.length ? `${Math.round((passed / visits.length) * 100)}% (${passed}/${visits.length})` : '—',
                      fmtInt(ds.returns.filter((item) => item.discipline === discipline).length),
                      fmtInt(ds.issues.filter((item) => item.discipline === discipline).length),
                    ],
                  };
                }),
                ['left', 'right', 'right', 'right'],
                { label: 'Xem chỉ số đạt lần đầu', drill: projectRef('first_pass') },
              ),
            ],
            { badge: `${fmtInt(summary.returns)} lượt trả lại`, visuals: ['returns'] },
          ),
          makeTab(
            'sampling',
            'Mẫu & quy trình KCS',
            [
              stepsPanel('qlcl-steps', 'Quy trình kiểm soát chất lượng', 'half', [
                {
                  id: 'receive',
                  label: 'Tiếp nhận hồ sơ tại C3/C5',
                  meta: `${fmtInt(kcsQueue.length)} hồ sơ đang chờ`,
                  state: kcsQueue.length > 0 ? 'active' : 'done',
                },
                {
                  id: 'first-pass',
                  label: 'Đánh giá đạt lần đầu',
                  meta: `${fmtPct(kcsRate)} trên ${fmtInt(ds.kcsVisits.length)} lượt`,
                  state: 'active',
                },
                {
                  id: 'return',
                  label: 'Trả lại kèm lý do',
                  meta: `${fmtInt(kcsFailed.length)} lượt bị trả lại`,
                  state: kcsFailed.length > 0 ? 'active' : 'done',
                },
                {
                  id: 'resubmit',
                  label: 'Theo dõi nộp lại',
                  meta: `${fmtInt(manyRounds)} hồ sơ ≥ 3 vòng`,
                  state: 'todo',
                },
              ]),
              checksPanel('qlcl-rules', 'Tiêu chí chốt mẫu KCS', 'half', [
                {
                  label: 'Tỷ lệ đạt lần đầu đạt ngưỡng',
                  sub: `${fmtPct(kcsRate)} · mục tiêu ≥ 85%`,
                  tone: kcsRate !== null && kcsRate >= 85 ? 'ok' : 'warn',
                },
                {
                  label: 'Lý do trả lại phổ biến nhất',
                  sub: topReason?.label ?? 'Chưa có dữ liệu',
                  tone: topReason ? 'warn' : 'ok',
                },
                {
                  label: 'Hồ sơ phải trình lại ≥ 3 vòng',
                  sub: `${fmtInt(manyRounds)} hồ sơ`,
                  tone: manyRounds > 0 ? 'warn' : 'ok',
                },
              ]),
            ],
            { badge: `${fmtNum(avgRounds, 1, 1)} vòng TB` },
          ),
        ],
      };

    case 'GDDH':
      return {
        metrics: [
          metric('pending', 'Hồ sơ chờ duyệt', fmtInt(summary.pending), 'tồn đọng trên toàn dự án', {
            tone: 'warn',
            drill: roleRef('pending'),
          }),
          metric('overdue', 'Việc quá hạn', fmtInt(summary.overdue), `${fmtInt(overdueOver10)} việc > 10 ngày`, {
            tone: 'danger',
            drill: roleRef('overdue'),
          }),
          metric('returns', 'Hồ sơ trả lại 4 tuần', fmtInt(summary.returns), `tập trung ở ${topReason?.label.split(' · ')[0] ?? '—'}`, {
            tone: 'danger',
            drill: roleRef('returns'),
          }),
          metric('g4', 'Cổng G4 còn thiếu POI', g4Label, 'chưa đạt điều kiện cổng quản trị', {
            tone: g4?.status ?? 'warn',
          }),
        ],
        functions: [
          makeTab(
            'progress',
            'Điều hành tiến độ',
            [
              listPanel(
                'gddh-priority',
                'Điểm tắc ưu tiên xử lý',
                'full',
                roleOverdueRecords.slice(0, 6).map(overdueItem),
                'Không có việc quá hạn trong kỳ.',
                { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
              ),
            ],
            { badge: `${fmtInt(summary.overdue)} quá hạn`, visuals: ['trends'] },
          ),
          makeTab(
            'gates',
            'Phê duyệt & cổng',
            [
              barsPanel(
                'gddh-gates',
                'Hàng đợi theo cổng kiểm soát',
                'half',
                queueByGate.slice(0, 6),
                'Tổng hồ sơ đang chờ',
                `${fmtInt(ds.gateQueue.length)} hồ sơ`,
                { label: 'Xem hàng đợi', drill: roleRef('pending') },
              ),
              checksPanel(
                'gddh-gate-checks',
                'Điều kiện cổng quản trị',
                'half',
                ds.gateCompliance.map((gate) => ({
                  label: `${gate.code} · ${gate.name}`,
                  sub: `${gate.valueLabel} · ${gate.detail}`,
                  tone: gate.status,
                })),
              ),
            ],
            { badge: `${fmtInt(ds.gateQueue.length)} chờ duyệt` },
          ),
          makeTab(
            'risks',
            'Rủi ro & phối hợp',
            [
              barsPanel(
                'gddh-discipline',
                'Việc quá hạn theo bộ môn',
                'half',
                overdueByDiscipline.map((item) => ({ ...item, sub: `${fmtInt(item.value)} việc` })),
                'Tổng việc quá hạn',
                `${fmtInt(overdueSorted.length)} việc`,
                { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
              ),
              listPanel(
                'gddh-issues',
                'Vấn đề mở cần điều phối',
                'half',
                roleIssueRecords.slice(0, 5).map(issueItem),
                'Không có vấn đề nào đang mở.',
                { label: 'Xem vấn đề', drill: roleRef('issues') },
              ),
            ],
            { badge: `${fmtInt(summary.issues)} vấn đề` },
          ),
        ],
      };

    case 'CN_DA':
      return {
        metrics: [
          metric('midp', 'Tiến độ MIDP thực tế', fmtPct(midpActual), `kế hoạch ${fmtPct(midpPlan)}`, {
            tone: midpActual >= midpPlan ? 'ok' : 'warn',
          }),
          metric('c1', 'Hồ sơ chờ cổng C1', fmtInt(queueByGateMap.get('C1') ?? 0), 'Soạn / sửa hồ sơ', {
            tone: 'warn',
            drill: projectRef('gate:C1'),
          }),
          metric('c3', 'Hồ sơ chờ cổng C3', fmtInt(queueByGateMap.get('C3') ?? 0), 'CN_DA song song KCS trung tâm', {
            tone: 'warn',
            drill: projectRef('gate:C3'),
          }),
          metric('overdue', 'Việc quá hạn của dự án', fmtInt(overdueSorted.length), `${fmtInt(overdueOver10)} việc > 10 ngày`, {
            tone: 'danger',
            drill: projectRef('overdue'),
          }),
        ],
        functions: [
          makeTab(
            'midp',
            'Tiến độ MIDP',
            [
              checksPanel('cnda-midp', 'Mốc MIDP kỳ hiện tại', 'half', [
                { label: 'Kế hoạch lũy kế', sub: fmtPct(midpPlan) },
                { label: 'Thực tế lũy kế', sub: fmtPct(midpActual), tone: midpActual >= midpPlan ? 'ok' : 'warn' },
                {
                  label: 'Độ lệch thực tế so kế hoạch',
                  sub: `${midpActual - midpPlan >= 0 ? '+' : ''}${fmtNum(midpActual - midpPlan, 1, 1)} điểm %`,
                  tone: midpActual >= midpPlan ? 'ok' : 'danger',
                },
              ]),
              listPanel(
                'cnda-midp-due',
                'Hồ sơ trễ hạn theo MIDP',
                'half',
                lateDocs.slice(0, 5).map(lateDocItem),
                'Không có hồ sơ nào trễ hạn.',
                { label: 'Xem chỉ số đúng hạn', drill: projectRef('on_time') },
              ),
            ],
            { badge: `${fmtNum(midpActual, 1, 1)}% MIDP`, visuals: ['scurve'] },
          ),
          makeTab(
            'gates',
            'Điều phối cổng',
            [
              barsPanel(
                'cnda-gates',
                'Hàng đợi theo cổng kiểm soát',
                'half',
                queueByGate.slice(0, 6),
                'Tổng hồ sơ chờ',
                `${fmtInt(ds.gateQueue.length)} hồ sơ`,
                { label: 'Xem hồ sơ chờ cổng C1', drill: projectRef('gate:C1') },
              ),
              listPanel(
                'cnda-oldest',
                'Hồ sơ chờ lâu nhất tại cổng',
                'half',
                queueSorted.slice(0, 5).map((item) => ({ ...queueItem(item), drill: projectRef(`gate:${item.gate}`) })),
                'Không có hồ sơ nào đang chờ tại cổng.',
                { label: 'Xem hồ sơ chờ cổng C1', drill: projectRef('gate:C1') },
              ),
            ],
            { badge: `${fmtInt(queueByGateMap.get('C1') ?? 0)} chờ C1` },
          ),
          makeTab(
            'blockers',
            'Cam kết & vướng mắc',
            [
              barsPanel(
                'cnda-overdue-holder',
                'Việc quá hạn theo người giữ',
                'half',
                overdueByHolder.slice(0, 6).map((item) => ({ ...item, sub: `${fmtInt(item.value)} việc` })),
                'Tổng việc quá hạn',
                `${fmtInt(overdueSorted.length)} việc`,
                { label: 'Xem việc quá hạn', drill: projectRef('overdue') },
              ),
              listPanel(
                'cnda-issues',
                'Vấn đề mở của dự án',
                'half',
                roleIssueRecords.slice(0, 5).map(issueItem),
                'Không có vấn đề nào đang mở.',
                { label: 'Xem vấn đề', drill: roleRef('issues') },
              ),
            ],
            { badge: `${fmtInt(roleIssueRecords.length)} vấn đề` },
          ),
        ],
      };

    case 'CNKS':
      return {
        metrics: [
          metric('overdue', 'Việc khảo sát quá hạn', fmtInt(summary.overdue), 'trong bộ môn khảo sát', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
          metric('returns', 'Hồ sơ khảo sát bị trả lại', fmtInt(surveyReturns.length), 'báo cáo thủy văn, địa chất, địa hình', {
            tone: surveyReturns.length > 0 ? 'danger' : 'ok',
          }),
          metric('queue', 'Hồ sơ khảo sát chờ cổng', fmtInt(surveyQueue.length), 'đang dừng chờ xử lý', {
            tone: surveyQueue.length > 0 ? 'warn' : 'neutral',
          }),
        ],
        functions: [
          makeTab(
            'survey-docs',
            'Hồ sơ khảo sát',
            [
              barsPanel(
                'cnks-gates',
                'Hồ sơ khảo sát theo cổng',
                'half',
                surveyQueueByGate,
                'Tổng hồ sơ khảo sát chờ',
                `${fmtInt(surveyQueue.length)} hồ sơ`,
              ),
              listPanel(
                'cnks-queue',
                'Hồ sơ khảo sát chờ nộp',
                'half',
                surveyQueue.slice(0, 5).map(queueItem),
                'Không có hồ sơ khảo sát nào đang chờ.',
                { label: 'Xem hồ sơ chờ xử lý', drill: roleRef('pending') },
              ),
            ],
            { badge: `${fmtInt(surveyQueue.length)} hồ sơ` },
          ),
          makeTab(
            'survey-returns',
            'Trả lại khảo sát',
            [
              barsPanel(
                'cnks-reasons',
                'Lý do trả lại hồ sơ khảo sát',
                'half',
                reasonBars(surveyReturns),
                'Tổng lượt trả lại khảo sát',
                `${fmtInt(surveyReturns.length)} lượt`,
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
              listPanel(
                'cnks-returns',
                'Hồ sơ khảo sát bị trả lại',
                'half',
                surveyReturns.slice(0, 5).map(returnItem),
                'Không có hồ sơ khảo sát nào bị trả lại.',
              ),
            ],
            { badge: `${fmtInt(surveyReturns.length)} trả lại` },
          ),
          makeTab(
            'survey-progress',
            'Tiến độ khảo sát',
            [
              tablePanel(
                'cnks-kcs',
                'Lượt KCS hồ sơ khảo sát',
                'half',
                ['Hồ sơ', 'Cổng', 'Kết quả', 'Ngày'],
                surveyKcs.slice(0, 6).map((visit) => ({
                  id: visit.id,
                  cells: [
                    visit.title,
                    `${visit.gate} · ${GATE_MAP[visit.gate].name}`,
                    visit.firstPass ? 'Đạt' : 'Trả lại',
                    fmtDate(visit.date),
                  ],
                  tone: visit.firstPass ? 'ok' : 'danger',
                })),
                ['left', 'left', 'left', 'right'],
                undefined,
                { meta: `${fmtInt(surveyKcsPassed)}/${fmtInt(surveyKcs.length)} lượt đạt` },
              ),
              listPanel(
                'cnks-overdue',
                'Việc khảo sát quá hạn',
                'half',
                surveyOverdue.slice(0, 5).map(overdueItem),
                'Không có việc khảo sát quá hạn.',
                { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
              ),
            ],
            { badge: `${fmtInt(surveyKcs.filter((item) => !item.firstPass).length)} lỗi KCS` },
          ),
        ],
      };

    case 'CNTK':
      return {
        metrics: [
          metric('overdue', 'Việc thiết kế quá hạn', fmtInt(summary.overdue), 'trong Chương thiết kế', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
          metric('returns', 'Hồ sơ bộ môn bị trả lại', fmtInt(summary.returns), '4 tuần gần nhất', {
            tone: 'danger',
            drill: roleRef('returns'),
          }),
          metric('r01', 'Trả lại do sai số liệu', fmtInt(returnsByReason.find((item) => item.label.startsWith('R01'))?.value ?? 0), 'lý do R01', {
            tone: 'danger',
            drill: projectRef('reason:R01'),
          }),
        ],
        functions: [
          makeTab(
            'design-docs',
            'Hồ sơ thiết kế',
            [
              barsPanel(
                'cntk-queue-gates',
                'Hồ sơ thiết kế theo cổng',
                'half',
                gateBarsFor(designQueue).slice(0, 5),
                'Tổng hồ sơ thiết kế chờ',
                `${fmtInt(designQueue.length)} hồ sơ`,
                { label: 'Xem chỉ số đến hạn', drill: projectRef('on_time') },
              ),
              listPanel(
                'cntk-design-queue',
                'Hồ sơ thiết kế chờ cổng',
                'half',
                designQueue.slice(0, 5).map((item) => ({ ...queueItem(item), drill: projectRef(`gate:${item.gate}`) })),
                'Không có hồ sơ thiết kế nào đang chờ.',
                { label: 'Xem chỉ số đến hạn', drill: projectRef('on_time') },
              ),
            ],
            { badge: `${fmtInt(designQueue.length)} chờ cổng` },
          ),
          makeTab(
            'design-quality',
            'Chất lượng thiết kế',
            [
              tablePanel(
                'cntk-quality',
                'Đạt KCS lần đầu theo bộ môn',
                'half',
                ['Bộ môn', 'Lượt KCS', 'Đạt lần đầu', 'Tỷ lệ'],
                DISCIPLINES.map((discipline) => {
                  const visits = designKcs.filter((item) => item.discipline === discipline);
                  const passed = visits.filter((item) => item.firstPass).length;
                  return {
                    id: discipline,
                    cells: [
                      DISCIPLINE_LABELS[discipline],
                      fmtInt(visits.length),
                      fmtInt(passed),
                      visits.length ? `${Math.round((passed / visits.length) * 100)}%` : '—',
                    ],
                  };
                }),
                ['left', 'right', 'right', 'right'],
                { label: 'Xem lượt KCS', drill: projectRef('first_pass') },
              ),
              listPanel(
                'cntk-kcs-failed',
                'Hồ sơ thiết kế bị KCS trả lại',
                'half',
                designKcsFailed.slice(0, 5).map((item) => kcsFailedItem(item)),
                'Không có hồ sơ thiết kế nào bị KCS trả lại.',
                { label: 'Xem lượt KCS', drill: projectRef('first_pass') },
              ),
            ],
            { badge: `${fmtInt(designKcsFailed.length)} trả lại` },
          ),
          makeTab(
            'design-issues',
            'Vướng mắc thiết kế',
            [
              barsPanel(
                'cntk-overdue-disc',
                'Việc quá hạn theo bộ môn',
                'half',
                overdueByDiscipline.map((item) => ({ ...item, sub: `${fmtInt(item.value)} việc` })),
                'Tổng việc quá hạn',
                `${fmtInt(overdueSorted.length)} việc`,
                { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
              ),
              listPanel(
                'cntk-issues',
                'Vấn đề thiết kế đang mở',
                'half',
                roleIssueRecords.slice(0, 5).map(issueItem),
                'Không có vấn đề nào đang mở.',
                { label: 'Xem vấn đề', drill: roleRef('issues') },
              ),
            ],
            { badge: `${fmtInt(roleIssueRecords.length)} vấn đề` },
          ),
        ],
      };

    case 'BIM_MGR': {
      const ruleGroups = [...countBy(ds.ifcChecks, (item) => `${item.ruleSet}|${item.ruleVersion}`).entries()].map(
        ([key, files]) => {
          const [ruleSet, ruleVersion] = key.split('|');
          const rows = ds.ifcChecks.filter((item) => item.ruleSet === ruleSet && item.ruleVersion === ruleVersion);
          return {
            id: key,
            ruleSet,
            ruleVersion,
            files,
            passed: rows.filter((item) => item.passed).length,
            failed: rows.filter((item) => !item.passed).length,
            errors: rows.reduce((sum, item) => sum + item.blockingErrors, 0),
          };
        },
      );
      return {
        metrics: [
          metric('ifc', 'Mô hình IFC đạt quy tắc', fmtPct(ifcRate), `${fmtInt(ifcPassed)}/${fmtInt(ds.ifcChecks.length)} mô hình`, {
            tone: 'neutral',
            drill: qualityRef('ifc'),
          }),
          metric('ifc-failed', 'File IFC có lỗi chặn', fmtInt(ifcFailed.length), `${fmtInt(ifcErrors)} lỗi / ${fmtInt(ifcObjects)} đối tượng`, {
            tone: ifcFailed.length > 0 ? 'danger' : 'ok',
            drill: qualityRef('failed_ifc'),
          }),
          metric('naming', 'Hồ sơ đạt đặt tên', fmtPct(namingRate), `${fmtInt(namingBlocked.length)} hồ sơ bị chặn`, {
            tone: namingRate !== null && namingRate >= 95 ? 'ok' : 'warn',
            drill: qualityRef('naming'),
          }),
          metric('issues', 'Vấn đề BIM đang mở', fmtInt(ds.issues.length), `${fmtInt(issuesOver20)} vấn đề > 20 ngày`, {
            tone: 'warn',
            drill: qualityRef('issues'),
          }),
        ],
        functions: [
          makeTab(
            'ifc-compliance',
            'Tuân thủ IFC',
            [
              barsPanel(
                'bimmgr-discipline',
                'Mô hình IFC theo bộ môn',
                'half',
                ifcBarsByDisc.map((item) => ({ ...item, drill: qualityRef('ifc') })),
                'Tổng mô hình đã kiểm',
                `${fmtInt(ds.ifcChecks.length)} file`,
                { label: 'Xem chất lượng mô hình', drill: qualityRef('ifc') },
              ),
              checksPanel(
                'bimmgr-rules',
                'Bộ quy tắc IFC đang áp dụng',
                'half',
                ruleGroups.map((rule) => ({
                  label: `${rule.ruleSet} · ${rule.ruleVersion}`,
                  sub: `${fmtInt(rule.files)} file · ${fmtInt(rule.failed)} lỗi · ${fmtInt(rule.errors)} lỗi chặn`,
                  tone: rule.failed > 0 ? 'danger' : 'ok',
                })),
              ),
            ],
            { badge: `${fmtInt(ifcFailed.length)} file lỗi`, visuals: ['rules'] },
          ),
          makeTab(
            'ifc-failed',
            'Mô hình lỗi',
            [
              listPanel(
                'bimmgr-failed',
                'File IFC cần sửa',
                'half',
                ifcFailed.slice(0, 5).map(ifcFailedItem),
                'Không có file IFC nào không đạt quy tắc.',
                { label: 'Xem file lỗi', drill: qualityRef('failed_ifc') },
              ),
              tablePanel(
                'bimmgr-rule-table',
                'Lỗi chặn theo bộ quy tắc',
                'half',
                ['Bộ quy tắc', 'File', 'Đạt', 'Lỗi chặn'],
                ruleGroups.map((rule) => ({
                  id: rule.id,
                  cells: [
                    `${rule.ruleSet} ${rule.ruleVersion}`,
                    fmtInt(rule.files),
                    fmtInt(rule.passed),
                    fmtInt(rule.errors),
                  ],
                  tone: rule.failed > 0 ? 'danger' : 'ok',
                })),
                ['left', 'right', 'right', 'right'],
                { label: 'Xem file lỗi', drill: qualityRef('failed_ifc') },
              ),
            ],
            { badge: `${fmtInt(ifcErrors)} lỗi chặn` },
          ),
          makeTab(
            'bim-coordination',
            'Điều phối BIM',
            [
              matrixPanel(
                'bimmgr-clash',
                'Ma trận va chạm theo bộ môn',
                'half',
                DISCIPLINES.map((discipline) => DISCIPLINE_LABELS[discipline]),
                clashMatrixRows(issuesSorted),
                'Tổng vấn đề đang mở',
                `${fmtInt(ds.issues.length)} vấn đề`,
                { action: { label: 'Xem vấn đề BIM', drill: qualityRef('issues') } },
              ),
              listPanel(
                'bimmgr-issues',
                'Vấn đề điều phối cần xử lý',
                'half',
                issuesSorted.slice(0, 5).map(issueItem),
                'Không có vấn đề điều phối nào.',
                { label: 'Xem vấn đề BIM', drill: qualityRef('issues') },
              ),
            ],
            { badge: `${fmtInt(ds.issues.length)} vấn đề` },
          ),
        ],
      };
    }

    case 'LD_DVSX':
      return {
        metrics: [
          metric('pending', 'Hồ sơ lãnh đạo trung tâm giữ', fmtInt(summary.pending), 'đang chờ duyệt tại cổng', {
            tone: summary.pending > 0 ? 'warn' : 'neutral',
            drill: roleRef('pending'),
          }),
          metric('overdue', 'Việc quá hạn của đơn vị', fmtInt(summary.overdue), 'trong kỳ báo cáo', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
          metric('returns', 'Hồ sơ bộ môn bị trả lại', fmtInt(summary.returns), '4 tuần gần nhất', {
            tone: summary.returns > 0 ? 'danger' : 'neutral',
            drill: roleRef('returns'),
          }),
          metric('issues', 'Vấn đề trong đơn vị', fmtInt(summary.issues), 'vấn đề đang mở', {
            tone: summary.issues > 0 ? 'warn' : 'neutral',
            drill: roleRef('issues'),
          }),
        ],
        functions: [
          makeTab(
            'unit-progress',
            'Tiến độ trung tâm',
            [
              barsPanel(
                'lddvsx-week',
                'Hồ sơ bị trả lại theo tuần',
                'half',
                sortedBars(
                  countBy(
                    roleReturnRecords.filter((item) => item.discipline === role.discipline),
                    (item) => item.weekLabel,
                  ),
                  6,
                ).map((item) => ({ ...item, sub: `${fmtInt(item.value)} lượt`, drill: roleRef('returns') })),
                'Tổng lượt trả lại 4 tuần',
                `${fmtInt(summary.returns)} lượt`,
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
              listPanel(
                'lddvsx-overdue',
                'Việc quá hạn theo người giữ',
                'half',
                roleOverdueRecords.slice(0, 5).map(overdueItem),
                'Không có việc quá hạn.',
                { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
              ),
            ],
            { badge: `${fmtInt(summary.overdue)} quá hạn` },
          ),
          makeTab(
            'unit-approval',
            'Hàng đợi & phê duyệt',
            [
              listPanel(
                'lddvsx-pending',
                'Hồ sơ lãnh đạo trung tâm giữ',
                'half',
                rolePendingRecords.slice(0, 5).map(queueItem),
                'Không có hồ sơ nào đang chờ duyệt.',
                { label: 'Xem hàng đợi', drill: roleRef('pending') },
              ),
              barsPanel(
                'lddvsx-gates',
                'Hàng đợi theo cổng kiểm soát',
                'half',
                queueByGate.slice(0, 6),
                'Tổng hồ sơ đang chờ',
                `${fmtInt(ds.gateQueue.length)} hồ sơ`,
                { label: 'Xem hàng đợi', drill: roleRef('pending') },
              ),
            ],
            { badge: `${fmtInt(summary.pending)} chờ duyệt`, visuals: ['queue'] },
          ),
          makeTab(
            'unit-quality',
            'Chất lượng & rủi ro',
            [
              barsPanel(
                'lddvsx-reasons',
                'Lý do trả lại của bộ môn',
                'half',
                returnsByReason,
                'Tổng lượt trả lại 4 tuần',
                `${fmtInt(roleReturnRecords.length)} lượt`,
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
              listPanel(
                'lddvsx-issues',
                'Vấn đề trong đơn vị',
                'half',
                roleIssueRecords.slice(0, 5).map(issueItem),
                'Không có vấn đề nào đang mở.',
                { label: 'Xem vấn đề', drill: roleRef('issues') },
              ),
            ],
            { badge: `${fmtInt(summary.issues)} vấn đề` },
          ),
        ],
      };

    case 'TP_DVSX':
      return {
        metrics: [
          metric('c1', 'Hồ sơ chờ cổng C1', fmtInt(queueByGateMap.get('C1') ?? 0), 'Soạn / sửa hồ sơ', {
            tone: 'warn',
            drill: projectRef('gate:C1'),
          }),
          metric('c2', 'Hồ sơ chờ cổng C2', fmtInt(queueByGateMap.get('C2') ?? 0), 'Chủ trì kiểm tra', {
            tone: 'warn',
            drill: projectRef('gate:C2'),
          }),
          metric('returns', 'Hồ sơ bộ môn bị trả lại', fmtInt(summary.returns), '4 tuần gần nhất', {
            tone: summary.returns > 0 ? 'danger' : 'neutral',
            drill: roleRef('returns'),
          }),
          metric('overdue', 'Việc quá hạn trong phòng', fmtInt(summary.overdue), summary.overdue === 0 ? 'không có việc quá hạn' : 'trong phòng sản xuất', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
        ],
        functions: [
          makeTab(
            'floor-queue',
            'Hàng đợi sản xuất',
            [
              listPanel(
                'tpdvsx-queue',
                'Hồ sơ chờ lâu nhất tại cổng',
                'half',
                queueSorted.slice(0, 5).map((item) => ({
                  ...queueItem(item),
                  drill: projectRef(`gate:${item.gate}`),
                })),
                'Không có hồ sơ đang chờ tại cổng.',
                { label: 'Xem hồ sơ chờ cổng C1', drill: projectRef('gate:C1') },
              ),
              barsPanel(
                'tpdvsx-queue-gates',
                'Hồ sơ chờ theo cổng',
                'half',
                queueByGate.slice(0, 6),
                'Tổng hồ sơ đang chờ',
                `${fmtInt(ds.gateQueue.length)} hồ sơ`,
                { label: 'Xem hàng đợi C1', drill: projectRef('gate:C1') },
              ),
            ],
            { badge: `${fmtInt(ds.gateQueue.length)} hồ sơ chờ`, visuals: ['gates'] },
          ),
          makeTab(
            'assignment',
            'Phân công trong phòng',
            [
              barsPanel(
                'tpdvsx-holders',
                'Hồ sơ chờ theo người giữ',
                'half',
                queueByHolder.map((item) => ({ ...item, sub: `${fmtInt(item.value)} hồ sơ` })),
                'Tổng hồ sơ đang chờ',
                `${fmtInt(ds.gateQueue.length)} hồ sơ`,
                { label: 'Xem hàng đợi C1', drill: projectRef('gate:C1') },
              ),
              barsPanel(
                'tpdvsx-overdue-holders',
                'Việc quá hạn theo người giữ',
                'half',
                overdueByHolder.map((item) => ({ ...item, sub: `${fmtInt(item.value)} việc` })),
                'Tổng việc quá hạn',
                `${fmtInt(overdueSorted.length)} việc`,
                { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
              ),
            ],
            { badge: `${fmtInt(overdueSorted.length)} quá hạn` },
          ),
          makeTab(
            'submission-quality',
            'Chất lượng nộp hồ sơ',
            [
              listPanel(
                'tpdvsx-blocked',
                'Hồ sơ bị chặn khi nộp',
                'half',
                namingBlocked.slice(0, 5).map(namingBlockedItem),
                'Không có hồ sơ nào bị chặn.',
                { label: 'Xem hồ sơ bị chặn', drill: qualityRef('blocked_naming') },
              ),
              listPanel(
                'tpdvsx-returns',
                'Hồ sơ bộ môn bị trả lại',
                'half',
                roleReturnRecords.slice(0, 5).map(returnItem),
                'Không có hồ sơ nào bị trả lại.',
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
            ],
            { badge: `${fmtInt(namingBlocked.length)} bị chặn` },
          ),
        ],
      };

    case 'KCS_TT':
      return {
        metrics: [
          metric('pending', 'Hồ sơ chờ KCS duyệt', fmtInt(summary.pending), 'tại cổng C3 và C5', {
            tone: summary.pending > 0 ? 'warn' : 'ok',
            drill: roleRef('pending'),
          }),
          metric('overdue', 'Việc KCS quá hạn', fmtInt(summary.overdue), 'hồ sơ quá hạn tại KCS', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
          metric('first-pass', 'Hồ sơ trả lại lần đầu', fmtInt(kcsFailed.length), `trên ${fmtInt(ds.kcsVisits.length)} lượt kiểm`, {
            tone: 'danger',
            drill: projectRef('first_pass'),
          }),
        ],
        functions: [
          makeTab(
            'kcs-check',
            'Bàn kiểm tra KCS',
            [
              barsPanel(
                'kcstt-gates',
                'Hồ sơ chờ theo cổng KCS',
                'half',
                kcsQueueByGate,
                'Tổng hồ sơ chờ KCS',
                `${fmtInt(kcsQueue.length)} hồ sơ`,
                { label: 'Xem hàng đợi KCS', drill: roleRef('pending') },
              ),
              listPanel(
                'kcstt-failed',
                'Hồ sơ KCS bị trả lại',
                'half',
                kcsFailed.slice(0, 5).map((item) => kcsFailedItem(item, 'Trả lại')),
                'Không có hồ sơ nào bị KCS trả lại.',
                { label: 'Xem lượt KCS', drill: projectRef('first_pass') },
              ),
            ],
            { badge: `${fmtInt(kcsFailed.length)} trả lại` },
          ),
          makeTab(
            'kcs-backlog',
            'Tồn đọng KCS',
            [
              listPanel(
                'kcstt-pending',
                'Hồ sơ đang chờ KCS duyệt',
                'half',
                rolePendingRecords.slice(0, 5).map(queueItem),
                'Không có hồ sơ nào đang chờ duyệt.',
                { label: 'Xem hồ sơ chờ KCS', drill: roleRef('pending') },
              ),
              listPanel(
                'kcstt-overdue',
                'Việc KCS quá hạn xử lý',
                'half',
                roleOverdueRecords.slice(0, 5).map(overdueItem),
                'Không có việc KCS nào quá hạn.',
                { label: 'Xem việc KCS quá hạn', drill: roleRef('overdue') },
              ),
            ],
            { badge: `${fmtInt(summary.pending)} chờ duyệt` },
          ),
          makeTab(
            'kcs-issues',
            'Lỗi & vấn đề KCS',
            [
              barsPanel(
                'kcstt-reasons',
                'Lý do trả lại tại KCS',
                'half',
                kcsReasonBars(kcsFailed),
                'Tổng lượt trả lại',
                `${fmtInt(kcsFailed.length)} lượt`,
                { label: 'Xem lượt KCS', drill: projectRef('first_pass') },
              ),
              listPanel(
                'kcstt-issues',
                'Vấn đề KCS đang mở',
                'half',
                roleIssueRecords.slice(0, 5).map(issueItem),
                'Không có vấn đề nào đang mở.',
                { label: 'Xem vấn đề', drill: roleRef('issues') },
              ),
            ],
            { badge: `${fmtInt(summary.issues)} vấn đề` },
          ),
        ],
      };

    case 'PTLT_DVSX':
      return {
        metrics: [
          metric('naming', 'Hồ sơ đạt tên, metadata', fmtPct(namingRate), `${fmtInt(namingBlocked.length)} hồ sơ bị chặn`, {
            tone: namingRate !== null && namingRate >= 95 ? 'ok' : 'warn',
            drill: qualityRef('naming'),
          }),
          metric('blocked', 'Hồ sơ bị chặn khi nộp', fmtInt(namingBlocked.length), 'lỗi tên tệp hoặc metadata', {
            tone: 'danger',
            drill: qualityRef('blocked_naming'),
          }),
          metric('returns', 'Hồ sơ bộ môn bị trả lại', fmtInt(summary.returns), '4 tuần gần nhất', {
            tone: 'danger',
            drill: roleRef('returns'),
          }),
        ],
        functions: [
          makeTab(
            'submission-desk',
            'Kiểm soát nộp hồ sơ',
            [
              checksPanel('ptltdvsx-checks', 'Kiểm tra trước khi nộp hồ sơ', 'half', [
                { label: 'Tên tệp theo quy tắc TEDI', sub: 'Mã dự án, bộ môn, loại hồ sơ, Rev.' },
                { label: 'Siêu dữ liệu đầy đủ', sub: 'Rev., cấp phê duyệt, mã bộ môn' },
                { label: 'Gắn mã TEDI-CS cho mô hình', sub: 'Áp dụng cho hồ sơ IFC' },
                { label: 'Đối chiếu lý do trả lại gần nhất', sub: `${fmtInt(summary.returns)} lượt trong 4 tuần` },
              ]),
              listPanel(
                'ptltdvsx-blocked',
                'Hồ sơ chưa đạt khi nộp',
                'half',
                namingBlocked.slice(0, 5).map(namingBlockedItem),
                'Không có hồ sơ nào bị chặn.',
                { label: 'Xem hồ sơ bị chặn', drill: qualityRef('blocked_naming') },
              ),
            ],
            { badge: `${fmtInt(namingBlocked.length)} bị chặn` },
          ),
          makeTab(
            'unit-ledger',
            'Sổ phát hành đơn vị',
            [
              tablePanel(
                'ptltdvsx-ledger',
                'Hồ sơ phát hành đã lưu',
                'full',
                ['Mã hồ sơ', 'Tên hồ sơ', 'Bộ môn', 'Số vòng', 'Ngày phát hành'],
                ds.publishedRounds
                  .slice()
                  .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate))
                  .slice(0, 8)
                  .map((item) => ({
                    id: item.id,
                    cells: [
                      item.docId,
                      item.title,
                      DISCIPLINE_LABELS[item.discipline],
                      fmtInt(item.rounds),
                      fmtDate(item.publishedDate),
                    ],
                  })),
                ['left', 'left', 'left', 'right', 'right'],
                undefined,
                { meta: `${fmtInt(Math.min(8, ds.publishedRounds.length))} / ${fmtInt(ds.publishedRounds.length)} hồ sơ` },
              ),
              stepsPanel('ptltdvsx-archive', 'Đối chiếu trước khi lưu', 'full', [
                {
                  id: 'metadata',
                  label: 'Đối chiếu tên tệp & metadata',
                  meta: `${fmtInt(namingBlocked.length)} hồ sơ cần sửa`,
                  state: namingBlocked.length === 0 ? 'done' : 'active',
                },
                {
                  id: 'round',
                  label: 'Chốt số vòng phát hành',
                  meta: `${fmtNum(avgRounds, 1, 1)} vòng trung bình`,
                  state: 'active',
                },
                {
                  id: 'storage',
                  label: 'Lưu bản phát hành vào kho đơn vị',
                  meta: `${fmtInt(ds.publishedRounds.length)} hồ sơ đã phát hành`,
                  state: 'todo',
                },
              ]),
            ],
            { badge: `${fmtInt(ds.publishedRounds.length)} đã phát hành` },
          ),
          makeTab(
            'unit-returns',
            'Trả lại & lưu bổ sung',
            [
              listPanel(
                'ptltdvsx-returns',
                'Hồ sơ bộ môn bị trả lại',
                'half',
                roleReturnRecords.slice(0, 5).map(returnItem),
                'Không có hồ sơ nào bị trả lại.',
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
              barsPanel(
                'ptltdvsx-reasons',
                'Lý do trả lại theo bộ môn',
                'half',
                returnsByReason,
                'Tổng lượt trả lại 4 tuần',
                `${fmtInt(roleReturnRecords.length)} lượt`,
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
            ],
            { badge: `${fmtInt(summary.returns)} lượt trả lại` },
          ),
        ],
      };

    case 'CTTK':
      return {
        metrics: [
          metric('pending', 'Hồ sơ chờ tôi trình duyệt', fmtInt(summary.pending), 'tại cổng chủ trì', {
            tone: summary.pending > 0 ? 'warn' : 'ok',
            drill: roleRef('pending'),
          }),
          metric('issues', 'Vấn đề trong Chương', fmtInt(summary.issues), 'vấn đề đang mở', {
            tone: summary.issues > 0 ? 'warn' : 'neutral',
            drill: roleRef('issues'),
          }),
          metric('returns', 'Hồ sơ bộ môn bị trả lại', fmtInt(summary.returns), '4 tuần gần nhất', {
            tone: 'danger',
            drill: roleRef('returns'),
          }),
          metric('overdue', 'Hồ sơ quá hạn', fmtInt(summary.overdue), summary.overdue === 0 ? 'không có việc quá hạn' : 'trong Chương phụ trách', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
        ],
        functions: [
          makeTab(
            'chapter-docs',
            'Hồ sơ trong Chương',
            [
              listPanel(
                'cttk-queue',
                'Hồ sơ chờ trình duyệt',
                'half',
                rolePendingRecords.slice(0, 5).map(queueItem),
                'Không có hồ sơ nào chờ trình duyệt.',
                { label: 'Xem hồ sơ chờ duyệt', drill: roleRef('pending') },
              ),
              listPanel(
                'cttk-overdue',
                'Hồ sơ quá hạn trong Chương',
                'half',
                roleOverdueRecords.slice(0, 5).map(overdueItem),
                'Không có hồ sơ nào quá hạn.',
                { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
              ),
            ],
            { badge: `${fmtInt(summary.pending)} chờ trình` },
          ),
          makeTab(
            'chapter-lead',
            'Chủ trì xử lý',
            [
              listPanel(
                'cttk-issues',
                'Vấn đề chủ trì cần xử lý',
                'half',
                roleIssueRecords.slice(0, 5).map(issueItem),
                'Không có vấn đề nào trong Chương.',
                { label: 'Xem vấn đề', drill: roleRef('issues') },
              ),
              listPanel(
                'cttk-returns',
                'Hồ sơ bộ môn bị trả lại',
                'half',
                roleReturnRecords.slice(0, 5).map(returnItem),
                'Không có hồ sơ nào bị trả lại.',
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
            ],
            { badge: `${fmtInt(summary.issues)} vấn đề` },
          ),
          makeTab(
            'chapter-gates',
            'Tiến độ & chất lượng',
            [
              barsPanel(
                'cttk-reasons',
                'Lý do trả lại trong Chương',
                'half',
                returnsByReason,
                'Tổng lượt trả lại',
                `${fmtInt(roleReturnRecords.length)} lượt`,
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
              checksPanel('cttk-checks', 'Điều kiện trình duyệt Chương', 'half', [
                {
                  label: 'Hồ sơ đang chờ trình duyệt',
                  sub: `${fmtInt(summary.pending)} hồ sơ`,
                  tone: summary.pending > 0 ? 'warn' : 'ok',
                },
                {
                  label: 'Không còn việc quá hạn',
                  sub: `${fmtInt(summary.overdue)} việc`,
                  tone: summary.overdue > 0 ? 'danger' : 'ok',
                },
                {
                  label: 'Vấn đề mở trong Chương',
                  sub: `${fmtInt(summary.issues)} vấn đề`,
                  tone: summary.issues > 0 ? 'warn' : 'ok',
                },
                {
                  label: 'Hồ sơ bị trả lại 4 tuần',
                  sub: `${fmtInt(summary.returns)} lượt`,
                  tone: summary.returns > 0 ? 'danger' : 'ok',
                },
              ]),
            ],
            { badge: `${fmtInt(summary.returns)} lượt trả lại` },
          ),
        ],
      };

    case 'BIM_MODELER':
      return {
        metrics: [
          metric('ifc-failed', 'Mô hình IFC cần sửa', fmtInt(ifcFailed.length), 'file không đạt quy tắc', {
            tone: ifcFailed.length > 0 ? 'danger' : 'ok',
            drill: qualityRef('failed_ifc'),
          }),
          metric('ifc-errors', 'Lỗi chặn IFC', fmtInt(ifcErrors), `trên ${fmtInt(ifcObjects)} đối tượng`, {
            tone: 'danger',
            drill: qualityRef('failed_ifc'),
          }),
          metric('naming', 'Hồ sơ chặn đặt tên', fmtInt(namingBlocked.length), 'kiểm tra metadata khi nộp', {
            tone: namingBlocked.length > 0 ? 'warn' : 'ok',
            drill: qualityRef('blocked_naming'),
          }),
        ],
        functions: [
          makeTab(
            'model-fixes',
            'Mô hình cần sửa',
            [
              listPanel(
                'bimmodeler-failed',
                'Mô hình IFC chưa đạt',
                'half',
                ifcFailed.slice(0, 5).map(ifcFailedItem),
                'Không có mô hình nào cần sửa.',
                { label: 'Xem file IFC lỗi', drill: qualityRef('failed_ifc') },
              ),
              barsPanel(
                'bimmodeler-discipline',
                'Mô hình đạt theo bộ môn',
                'half',
                ifcBarsByDisc.filter((item) => item.value > 0),
                'Tổng mô hình đã kiểm',
                `${fmtInt(ds.ifcChecks.length)} file`,
                { label: 'Xem file IFC lỗi', drill: qualityRef('failed_ifc') },
              ),
            ],
            { badge: `${fmtInt(ifcFailed.length)} file cần sửa` },
          ),
          makeTab(
            'model-rules',
            'Quy tắc IFC',
            [
              checksPanel('bimmodeler-checks', 'Quy tắc cần đạt trước khi nộp IFC', 'half', [
                { label: 'Tên tệp và mã cấu kiện TEDI-CS', sub: 'Không thiếu mã dự án hoặc mã bộ môn' },
                { label: 'Gốc tọa độ VN-2000', sub: 'Khớp với bình đồ và trắc dọc' },
                { label: 'Không còn lỗi chặn E', sub: `${fmtInt(ifcFailed.length)} file đang còn lỗi trong kỳ` },
                { label: 'Chạy kiểm tra rule trước khi nộp', sub: 'TEDI-CS QA/QC IFC v2.4' },
              ]),
              barsPanel(
                'bimmodeler-errors',
                'Lỗi chặn theo bộ môn',
                'half',
                DISCIPLINES.map((discipline) => {
                  const rows = ds.ifcChecks.filter((item) => item.discipline === discipline);
                  return {
                    label: DISCIPLINE_LABELS[discipline],
                    value: rows.reduce((sum, item) => sum + item.blockingErrors, 0),
                    sub: `${fmtInt(rows.filter((item) => !item.passed).length)} file lỗi`,
                  };
                }),
                'Tổng lỗi chặn',
                `${fmtInt(ifcErrors)} lỗi`,
              ),
            ],
            { badge: `${fmtInt(ifcErrors)} lỗi chặn`, visuals: ['rules'] },
          ),
          makeTab(
            'model-tasks',
            'Việc được giao',
            [
              listPanel(
                'bimmodeler-overdue',
                'Việc quá hạn được giao',
                'half',
                roleOverdueRecords.slice(0, 5).map(overdueItem),
                'Không có việc nào quá hạn.',
                { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
              ),
              listPanel(
                'bimmodeler-issues',
                'Vấn đề được giao',
                'half',
                roleIssueRecords.slice(0, 5).map(issueItem),
                'Không có vấn đề nào được giao.',
                { label: 'Xem vấn đề', drill: roleRef('issues') },
              ),
            ],
            { badge: `${fmtInt(summary.overdue)} quá hạn` },
          ),
        ],
      };

    case 'BIM_COORD': {
      const clashRecords = roleIssueRecords.filter((issue) => CLASH_RE.test(issue.title));
      const roleIssuesOver20 = roleIssueRecords.filter((issue) => issue.ageDays > 20).length;
      const maxAge = roleIssueRecords.reduce((max, issue) => Math.max(max, issue.ageDays), 0);
      const issueByDiscipline = sortedBars(
        countBy(roleIssueRecords, (issue) => DISCIPLINE_LABELS[issue.discipline]),
        3,
      ).map((item) => ({ ...item, sub: `${fmtInt(item.value)} vấn đề`, drill: roleRef('issues') }));
      return {
        metrics: [
          metric('issues', 'Vấn đề điều phối của tôi', fmtInt(summary.issues), 'đang mở', {
            tone: summary.issues > 0 ? 'warn' : 'ok',
            drill: roleRef('issues'),
          }),
          metric('clash', 'Vấn đề va chạm', fmtInt(clashRecords.length), 'xung đột, trùng lặp mô hình', {
            tone: clashRecords.length > 0 ? 'danger' : 'ok',
            drill: roleRef('issues'),
          }),
          metric('age', 'Vấn đề tồn lâu nhất', `${fmtInt(maxAge)} ngày`, roleIssuesOver20 > 0 ? `${fmtInt(roleIssuesOver20)} vấn đề > 20 ngày` : 'tuổi vấn đề lâu nhất', {
            tone: maxAge > 20 ? 'danger' : 'warn',
          }),
        ],
        functions: [
          makeTab(
            'clashes',
            'Va chạm & xung đột',
            [
              matrixPanel(
                'bimcoord-clash',
                'Ma trận va chạm theo bộ môn',
                'half',
                DISCIPLINES.map((discipline) => DISCIPLINE_LABELS[discipline]),
                clashMatrixRows(roleIssueRecords),
                'Tổng vấn đề của tôi',
                `${fmtInt(roleIssueRecords.length)} vấn đề`,
                { action: { label: 'Xem toàn bộ vấn đề', drill: roleRef('issues') } },
              ),
              listPanel(
                'bimcoord-clash-list',
                'Va chạm cần điều phối',
                'half',
                (clashRecords.length > 0 ? clashRecords : roleIssueRecords).slice(0, 5).map(issueItem),
                'Không có vấn đề va chạm nào.',
                { label: 'Xem toàn bộ vấn đề', drill: roleRef('issues') },
              ),
            ],
            { badge: `${fmtInt(clashRecords.length)} va chạm` },
          ),
          makeTab(
            'discipline-coordination',
            'Điều phối theo bộ môn',
            [
              barsPanel(
                'bimcoord-discipline',
                'Vấn đề điều phối theo bộ môn',
                'half',
                issueByDiscipline,
                'Tổng vấn đề của tôi',
                `${fmtInt(summary.issues)} vấn đề`,
                { label: 'Xem vấn đề của tôi', drill: roleRef('issues') },
              ),
              checksPanel('bimcoord-scope', 'Phạm vi điều phối', 'half', [
                { label: 'Bộ môn phụ trách', sub: 'Cầu, Đường, Hầm' },
                { label: 'Vấn đề va chạm đang mở', sub: `${fmtInt(clashRecords.length)} vấn đề`, tone: clashRecords.length > 0 ? 'danger' : 'ok' },
                { label: 'Vấn đề tồn quá 20 ngày', sub: `${fmtInt(roleIssuesOver20)} vấn đề`, tone: roleIssuesOver20 > 0 ? 'warn' : 'ok' },
              ]),
            ],
            { badge: `${fmtInt(summary.issues)} vấn đề`, visuals: ['quality'] },
          ),
          makeTab(
            'coordination-meeting',
            'Phiên điều phối',
            [
              timelinePanel(
                'bimcoord-timeline',
                'Diễn biến vấn đề gần đây',
                'full',
                issueTimeline(roleIssueRecords, 6, roleRef('issues')),
                'Chưa có vấn đề nào cần điều phối.',
              ),
              checksPanel('bimcoord-prepare', 'Chuẩn bị phiên điều phối', 'full', [
                { label: 'Chốt danh sách va chạm', sub: `${fmtInt(clashRecords.length)} vấn đề`, tone: clashRecords.length > 0 ? 'warn' : 'ok' },
                { label: 'Ưu tiên vấn đề tồn lâu', sub: `${fmtInt(roleIssuesOver20)} vấn đề > 20 ngày`, tone: roleIssuesOver20 > 0 ? 'danger' : 'ok' },
                { label: 'Theo dõi chất lượng mô hình', sub: `${fmtPct(ifcRate)} mô hình IFC đạt quy tắc` },
              ]),
            ],
            { badge: `${fmtInt(maxAge)} ngày tồn lâu nhất` },
          ),
        ],
      };
    }

    case 'KS_TH': {
      const caunaming = ds.naming.filter((item) => item.discipline === 'CAU');
      const caublocked = caunaming.filter((item) => !item.firstAttemptPassed).length;
      const caurate = caunaming.length ? Math.round(((caunaming.length - caublocked) / caunaming.length) * 100) : null;
      const ksOverdueByGate = sortedBars(
        countBy(roleOverdueRecords, (task) => (task.gate ? `${task.gate} · ${GATE_MAP[task.gate].name}` : 'Không qua cổng')),
        5,
      ).map((item) => ({ ...item, sub: `${fmtInt(item.value)} việc` }));
      return {
        metrics: [
          metric('overdue', 'Việc quá hạn của tôi', fmtInt(summary.overdue), 'trong Chương được giao', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
          metric('pending', 'Hồ sơ chờ tôi xử lý', fmtInt(summary.pending), 'trong Chương được giao', {
            tone: summary.pending > 0 ? 'warn' : 'ok',
            drill: roleRef('pending'),
          }),
          metric('returns', 'Hồ sơ bị trả lại của tôi', fmtInt(summary.returns), 'cần bổ sung theo góp ý', {
            tone: summary.returns > 0 ? 'danger' : 'neutral',
            drill: roleRef('returns'),
          }),
          metric('issues', 'Vấn đề được giao', fmtInt(summary.issues), 'đang mở', {
            tone: summary.issues > 0 ? 'warn' : 'ok',
            drill: roleRef('issues'),
          }),
        ],
        functions: [
          makeTab(
            'today',
            'Hôm nay làm gì',
            [
              listPanel(
                'ksth-pending',
                'Hồ sơ đang chờ tôi xử lý',
                'half',
                rolePendingRecords.slice(0, 5).map(queueItem),
                'Không có hồ sơ nào đang chờ tôi xử lý.',
                { label: 'Xem hồ sơ chờ xử lý', drill: roleRef('pending') },
              ),
              listPanel(
                'ksth-overdue',
                'Việc quá hạn của tôi',
                'half',
                roleOverdueRecords.slice(0, 5).map(overdueItem),
                'Không có việc nào quá hạn.',
                { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
              ),
            ],
            { badge: `${fmtInt(summary.pending + summary.overdue)} việc` },
          ),
          makeTab(
            'returns',
            'Trả lại & bổ sung',
            [
              listPanel(
                'ksth-returns',
                'Hồ sơ bị trả lại gần nhất',
                'half',
                roleReturnRecords.slice(0, 5).map(returnItem),
                'Không có hồ sơ nào bị trả lại.',
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
              barsPanel(
                'ksth-return-reasons',
                'Lý do trả lại hồ sơ của tôi',
                'half',
                returnsByReason,
                'Tổng lượt trả lại 4 tuần',
                `${fmtInt(roleReturnRecords.length)} lượt`,
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
            ],
            { badge: `${fmtInt(summary.returns)} trả lại` },
          ),
          makeTab(
            'issues',
            'Vấn đề & quá hạn',
            [
              listPanel(
                'ksth-issues',
                'Vấn đề được giao cho tôi',
                'half',
                roleIssueRecords.slice(0, 5).map(issueItem),
                'Không có vấn đề nào được giao.',
                { label: 'Xem vấn đề', drill: roleRef('issues') },
              ),
              barsPanel(
                'ksth-overdue-gates',
                'Việc quá hạn theo cổng',
                'half',
                ksOverdueByGate,
                'Tổng việc quá hạn của tôi',
                `${fmtInt(summary.overdue)} việc`,
                { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
              ),
            ],
            { badge: `${fmtInt(summary.issues)} vấn đề` },
          ),
          makeTab(
            'submit',
            'Trước khi nộp hồ sơ',
            [
              stepsPanel('ksth-steps', 'Quy trình nộp hồ sơ của tôi', 'half', [
                {
                  id: 'draft',
                  label: 'Soạn hồ sơ trong Chương',
                  meta: `${fmtInt(summary.pending)} hồ sơ đang chờ xử lý`,
                  state: summary.pending > 0 ? 'active' : 'done',
                },
                {
                  id: 'naming',
                  label: 'Kiểm tra tên tệp & metadata',
                  meta: `${fmtInt(caublocked)} hồ sơ được giao bị chặn`,
                  state: caublocked > 0 ? 'active' : 'done',
                },
                {
                  id: 'kcs',
                  label: 'Nộp KCS và theo dõi kết quả',
                  meta: `${fmtInt(summary.returns)} lượt trả lại trong 4 tuần`,
                  state: summary.returns > 0 ? 'active' : 'todo',
                },
                {
                  id: 'close',
                  label: 'Đóng hồ sơ khi đạt KCS',
                  meta: 'Cập nhật trạng thái trên CDE',
                  state: 'todo',
                },
              ]),
              checksPanel('ksth-checks', 'Kiểm tra nhanh trước khi nộp', 'half', [
                {
                  label: 'Đúng quy tắc đặt tên',
                  sub: `${fmtPct(caurate)} hồ sơ được giao đạt lần đầu`,
                  tone: caurate !== null && caurate >= 95 ? 'ok' : 'warn',
                },
                {
                  label: 'Không còn hồ sơ quá hạn',
                  sub: `${fmtInt(summary.overdue)} việc quá hạn`,
                  tone: summary.overdue > 0 ? 'danger' : 'ok',
                },
                {
                  label: 'Xử lý hồ sơ bị trả lại',
                  sub: `${fmtInt(summary.returns)} hồ sơ trong 4 tuần`,
                  tone: summary.returns > 0 ? 'warn' : 'ok',
                },
              ]),
            ],
            { badge: `${fmtInt(caublocked)} lỗi đặt tên` },
          ),
        ],
      };
    }

    case 'LD_TP':
      return {
        metrics: [
          metric('pending', 'Hồ sơ được chỉ định', fmtInt(summary.pending), 'trong gói khảo sát được cấp', {
            tone: 'neutral',
            drill: roleRef('pending'),
          }),
          metric('overdue', 'Việc cần xử lý', fmtInt(summary.overdue), summary.overdue === 0 ? 'không có việc quá hạn' : 'trong gói khảo sát được cấp', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
          metric('returns', 'Hồ sơ bị trả lại', fmtInt(summary.returns), 'trong phạm vi gói được chỉ định', {
            tone: summary.returns > 0 ? 'danger' : 'neutral',
            drill: roleRef('returns'),
          }),
        ],
        functions: [
          makeTab(
            'scope',
            'Phạm vi tài khoản',
            [
              checksPanel('ldtp-scope', 'Phạm vi truy cập của tài khoản', 'half', [
                { label: 'Truy cập bằng tài khoản chung của thầu phụ', sub: 'Không dùng tài khoản ERP' },
                { label: 'Chỉ xem và gửi hồ sơ được chỉ định', sub: 'Gói khảo sát được phân công' },
                { label: 'Không xem dữ liệu ngoài phạm vi', sub: 'Mọi thao tác có nhật ký kiểm toán' },
              ]),
              listPanel(
                'ldtp-records',
                'Hồ sơ trong gói khảo sát',
                'half',
                rolePendingRecords.slice(0, 5).map(queueItem),
                'Chưa có hồ sơ nào được chỉ định trong kỳ này.',
                { label: 'Xem hồ sơ được chỉ định', drill: roleRef('pending') },
              ),
            ],
            { badge: `${fmtInt(summary.pending)} được chỉ định` },
          ),
          makeTab(
            'schedule',
            'Lịch nộp gói khảo sát',
            [
              timelinePanel(
                'ldtp-schedule',
                'Mốc nhận và nộp hồ sơ gói khảo sát',
                'full',
                roleSchedule,
                'Chưa có mốc nộp hồ sơ nào trong gói khảo sát.',
              ),
            ],
            { badge: `${fmtInt(roleSchedule.length)} mốc` },
          ),
          makeTab(
            'comments',
            'Góp ý & trả lại',
            [
              listPanel(
                'ldtp-returns',
                'Hồ sơ bị trả lại',
                'half',
                roleReturnRecords.slice(0, 5).map(returnItem),
                'Không có hồ sơ nào bị trả lại.',
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
              listPanel(
                'ldtp-issues',
                'Vấn đề được giao',
                'half',
                roleIssueRecords.slice(0, 5).map(issueItem),
                'Không có vấn đề nào được giao.',
                { label: 'Xem vấn đề', drill: roleRef('issues') },
              ),
            ],
            { badge: `${fmtInt(summary.returns)} trả lại` },
          ),
        ],
      };

    case 'CNKS_TP':
      return {
        metrics: [
          metric('submit', 'Hồ sơ khảo sát phải nộp', fmtInt(summary.pending), 'trong gói được chỉ định', {
            tone: 'neutral',
            drill: roleRef('pending'),
          }),
          metric('overdue', 'Việc quá hạn', fmtInt(summary.overdue), 'trong gói khảo sát', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
          metric('returns', 'Hồ sơ bị trả lại', fmtInt(summary.returns), 'cần bổ sung theo góp ý', {
            tone: summary.returns > 0 ? 'danger' : 'neutral',
            drill: roleRef('returns'),
          }),
        ],
        functions: [
          makeTab(
            'package',
            'Gói khảo sát của tôi',
            [
              listPanel(
                'cnkstp-records',
                'Hồ sơ gói khảo sát được chỉ định',
                'half',
                rolePendingRecords.slice(0, 5).map(queueItem),
                'Chưa có hồ sơ khảo sát nào được chỉ định trong kỳ này.',
                { label: 'Xem hồ sơ gói khảo sát', drill: roleRef('pending') },
              ),
              barsPanel(
                'cnkstp-gates',
                'Hồ sơ gói khảo sát theo cổng',
                'half',
                gateBarsFor(rolePendingRecords),
                'Tổng hồ sơ đang chờ',
                `${fmtInt(rolePendingRecords.length)} hồ sơ`,
                { label: 'Xem hồ sơ gói khảo sát', drill: roleRef('pending') },
              ),
            ],
            { badge: `${fmtInt(summary.pending)} hồ sơ` },
          ),
          makeTab(
            'resubmit',
            'Nộp & bổ sung',
            [
              stepsPanel('cnkstp-steps', 'Trình tự nộp hồ sơ khảo sát', 'half', [
                { id: 'scope', label: 'Xác nhận phạm vi gói được chỉ định', meta: 'Tài khoản thầu phụ', state: 'done' },
                {
                  id: 'metadata',
                  label: 'Kiểm tra tên tệp, metadata',
                  meta: `${fmtInt(summary.returns)} hồ sơ cần bổ sung`,
                  state: summary.returns > 0 ? 'active' : 'done',
                },
                {
                  id: 'attach',
                  label: 'Đính kèm báo cáo khảo sát',
                  meta: 'Thủy văn, địa chất, địa hình',
                  state: summary.pending > 0 ? 'active' : 'done',
                },
                {
                  id: 'send',
                  label: 'Gửi qua tài khoản thầu phụ',
                  meta: `${fmtInt(summary.returns)} hồ sơ cần bổ sung`,
                  state: summary.returns > 0 ? 'active' : 'todo',
                },
              ]),
              listPanel(
                'cnkstp-returns',
                'Hồ sơ bị trả lại cần bổ sung',
                'half',
                roleReturnRecords.slice(0, 5).map(returnItem),
                'Không có hồ sơ nào bị trả lại.',
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
            ],
            { badge: `${fmtInt(summary.returns)} cần bổ sung` },
          ),
          makeTab(
            'milestones',
            'Mốc khảo sát',
            [
              timelinePanel(
                'cnkstp-timeline',
                'Mốc nộp và hạn xử lý hồ sơ khảo sát',
                'full',
                roleSchedule,
                'Chưa có mốc khảo sát nào trong kỳ này.',
              ),
            ],
            { badge: `${fmtInt(roleSchedule.length)} mốc` },
          ),
        ],
      };

    case 'KS_TH_TP': {
      const roleIssuesOver20 = roleIssueRecords.filter((issue) => issue.ageDays > 20).length;
      return {
        metrics: [
          metric('tasks', 'Việc khảo sát được giao', fmtInt(summary.pending), 'trong gói chỉ định', {
            tone: 'neutral',
            drill: roleRef('pending'),
          }),
          metric('overdue', 'Việc quá hạn', fmtInt(summary.overdue), 'cần hoàn thành trong kỳ', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
          metric('returns', 'Hồ sơ bị trả lại', fmtInt(summary.returns), 'cần bổ sung', {
            tone: summary.returns > 0 ? 'danger' : 'neutral',
            drill: roleRef('returns'),
          }),
        ],
        functions: [
          makeTab(
            'assigned',
            'Việc khảo sát được giao',
            [
              listPanel(
                'ksthtp-tasks',
                'Công việc khảo sát được giao',
                'half',
                rolePendingRecords.slice(0, 5).map(queueItem),
                'Chưa có công việc khảo sát nào được giao trong kỳ này.',
                { label: 'Xem công việc được giao', drill: roleRef('pending') },
              ),
              listPanel(
                'ksthtp-overdue',
                'Công việc quá hạn',
                'half',
                roleOverdueRecords.slice(0, 5).map(overdueItem),
                'Không có công việc nào quá hạn.',
                { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
              ),
            ],
            { badge: `${fmtInt(summary.pending)} việc` },
          ),
          makeTab(
            'submit-guide',
            'Checklist gửi hồ sơ',
            [
              checksPanel('ksthtp-guide', 'Checklist trước khi gửi hồ sơ', 'half', [
                { label: 'Đúng phạm vi gói khảo sát được giao', sub: 'Không truy cập ngoài phạm vi' },
                { label: 'Tên tệp và siêu dữ liệu đầy đủ', sub: 'Theo hướng dẫn của chủ nhiệm' },
                { label: 'Gửi kèm biên bản kiểm tra', sub: 'Ghi rõ ngày nộp' },
              ]),
              barsPanel(
                'ksthtp-reasons',
                'Lý do hồ sơ bị trả lại',
                'half',
                returnsByReason,
                'Tổng lượt trả lại',
                `${fmtInt(roleReturnRecords.length)} lượt`,
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
            ],
            { badge: `${fmtInt(summary.returns)} trả lại` },
          ),
          makeTab(
            'notes',
            'Ghi chú từ chủ nhiệm',
            [
              listPanel(
                'ksthtp-issues',
                'Ghi chú đang mở',
                'half',
                roleIssueRecords.slice(0, 5).map(issueItem),
                'Không có ghi chú nào đang mở.',
                { label: 'Xem vấn đề được giao', drill: roleRef('issues') },
              ),
              checksPanel('ksthtp-notes-check', 'Cách xử lý ghi chú', 'half', [
                { label: 'Phản hồi ghi chú đang mở', sub: `${fmtInt(summary.issues)} ghi chú`, tone: summary.issues > 0 ? 'warn' : 'ok' },
                { label: 'Ghi chú tồn quá 20 ngày', sub: `${fmtInt(roleIssuesOver20)} ghi chú`, tone: roleIssuesOver20 > 0 ? 'danger' : 'ok' },
                { label: 'Việc quá hạn cần báo chủ nhiệm', sub: `${fmtInt(summary.overdue)} việc`, tone: summary.overdue > 0 ? 'danger' : 'ok' },
              ]),
            ],
            { badge: `${fmtInt(summary.issues)} ghi chú` },
          ),
        ],
      };
    }

    case 'THAM_TRA':
      return {
        metrics: [
          metric('pending', 'Hồ sơ chờ thẩm tra', fmtInt(summary.pending), 'hồ sơ được giao xem xét', {
            tone: summary.pending > 0 ? 'warn' : 'ok',
            drill: roleRef('pending'),
          }),
          metric('overdue', 'Hồ sơ quá hạn thẩm tra', fmtInt(summary.overdue), 'trong phạm vi trình thẩm tra', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
          metric('assigned-returns', 'Hồ sơ từng bị trả lại', fmtInt(summary.returns), 'trong phạm vi được giao', {
            tone: summary.returns > 0 ? 'warn' : 'ok',
            drill: roleRef('returns'),
          }),
        ],
        functions: [
          makeTab(
            'review-queue',
            'Hồ sơ chờ thẩm tra',
            [
              listPanel(
                'thamtb-recv',
                'Hồ sơ trình thẩm tra',
                'half',
                rolePendingRecords.slice(0, 6).map(queueItem),
                'Không có hồ sơ nào chờ thẩm tra.',
                { label: 'Xem hồ sơ chờ thẩm tra', drill: roleRef('pending') },
              ),
              listPanel(
                'thamtb-overdue',
                'Hồ sơ quá hạn thẩm tra',
                'half',
                roleOverdueRecords.slice(0, 6).map(overdueItem),
                'Không có hồ sơ nào quá hạn.',
                { label: 'Xem hồ sơ quá hạn', drill: roleRef('overdue') },
              ),
            ],
            { badge: `${fmtInt(summary.pending)} hồ sơ` },
          ),
          makeTab(
            'review-notes',
            'Phiếu góp ý thẩm tra',
            [
              checksPanel('thamtb-rules', 'Nguyên tắc khi thẩm tra', 'half', [
                { label: 'Chỉ xem và tải hồ sơ được chỉ định', sub: 'Không truy cập dữ liệu khác' },
                { label: 'Không chỉnh sửa hồ sơ gốc', sub: 'Mọi kết quả ghi nhận qua Chủ nhiệm dự án' },
                { label: 'Ghi rõ nội dung góp ý thẩm tra', sub: 'Theo mẫu biên bản thẩm tra' },
              ]),
              listPanel(
                'thamtb-returns',
                'Hồ sơ từng bị trả lại',
                'half',
                roleReturnRecords.slice(0, 5).map(returnItem),
                'Không có hồ sơ nào bị trả lại.',
                { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
              ),
            ],
            { badge: `${fmtInt(summary.returns)} trả lại` },
          ),
          makeTab(
            'review-schedule',
            'Lịch thẩm tra',
            [
              timelinePanel(
                'thamtb-schedule',
                'Mốc nhận hồ sơ và ghi nhận kết quả',
                'full',
                roleSchedule,
                'Chưa có mốc thẩm tra nào trong phạm vi được giao.',
              ),
            ],
            { badge: `${fmtInt(roleSchedule.length)} mốc` },
          ),
        ],
      };

    case 'THAM_DINH':
      return {
        metrics: [
          metric('pending', 'Hồ sơ trình thẩm định', fmtInt(summary.pending), 'được giao xem xét', {
            tone: summary.pending > 0 ? 'warn' : 'ok',
            drill: roleRef('pending'),
          }),
          metric('overdue', 'Hồ sơ quá hạn thẩm định', fmtInt(summary.overdue), 'trong phạm vi thẩm định', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
          metric('r05', 'Hồ sơ sai chuẩn thông tin TEDI', fmtInt(returnsByReason.find((item) => item.label.startsWith('R05'))?.value ?? 0), 'lý do R05 trong 4 tuần', {
            tone: 'warn',
            drill: projectRef('reason:R05'),
          }),
          metric('returns', 'Hồ sơ bị trả lại được giao', fmtInt(summary.returns), 'cần đối chiếu khi thẩm định', {
            tone: summary.returns > 0 ? 'warn' : 'ok',
            drill: roleRef('returns'),
          }),
        ],
        functions: [
          makeTab(
            'appraisal-queue',
            'Hồ sơ trình thẩm định',
            [
              listPanel(
                'thamdinh-recv',
                'Hồ sơ trình thẩm định',
                'half',
                rolePendingRecords.slice(0, 6).map(queueItem),
                'Không có hồ sơ nào chờ thẩm định.',
                { label: 'Xem hồ sơ chờ thẩm định', drill: roleRef('pending') },
              ),
              listPanel(
                'thamdinh-overdue',
                'Hồ sơ quá hạn thẩm định',
                'half',
                roleOverdueRecords.slice(0, 6).map(overdueItem),
                'Không có hồ sơ nào quá hạn.',
                { label: 'Xem hồ sơ quá hạn', drill: roleRef('overdue') },
              ),
            ],
            { badge: `${fmtInt(summary.pending)} hồ sơ` },
          ),
          makeTab(
            'appraisal-legal',
            'Pháp lý & tiêu chuẩn',
            [
              checksPanel('thamdinh-docs', 'Hồ sơ pháp lý cần đối chiếu', 'half', [
                { label: 'Hồ sơ thiết kế trình duyệt', sub: 'Bản vẽ, thuyết minh, hồ sơ kèm theo' },
                { label: 'Kết quả thẩm tra (nếu có)', sub: 'Ghi nhận ở cổng C7' },
                { label: 'Biên bản họp và tiếp thu ý kiến', sub: 'Theo quy trình của chủ nhiệm dự án' },
                { label: 'Không chỉnh sửa hồ sơ gốc', sub: 'Chỉ tải và ghi nhận kết quả' },
              ]),
              listPanel(
                'thamdinh-r05',
                'Hồ sơ sai chuẩn thông tin TEDI',
                'half',
                returnsSorted.filter((item) => item.reasonCode === 'R05').slice(0, 5).map(returnItem),
                'Không có hồ sơ nào sai chuẩn R05.',
                { label: 'Xem hồ sơ R05', drill: projectRef('reason:R05') },
              ),
            ],
            { badge: `${fmtInt(returnsSorted.filter((item) => item.reasonCode === 'R05').length)} hồ sơ R05` },
          ),
          makeTab(
            'appraisal-conclusion',
            'Kết luận thẩm định',
            [
              stepsPanel('thamdinh-flow', 'Trình tự kết luận thẩm định', 'full', [
                {
                  id: 'receive',
                  label: 'Tiếp nhận hồ sơ trình thẩm định',
                  meta: `${fmtInt(summary.pending)} hồ sơ đang chờ`,
                  state: summary.pending > 0 ? 'active' : 'done',
                },
                {
                  id: 'legal',
                  label: 'Đối chiếu pháp lý và tiêu chuẩn TEDI',
                  meta: `${fmtInt(returnsSorted.length)} lượt trả lại được giao`,
                  state: returnsSorted.length > 0 ? 'active' : 'done',
                },
                {
                  id: 'conclude',
                  label: 'Ghi nhận kết luận thẩm định',
                  meta: `${fmtInt(summary.overdue)} hồ sơ quá hạn cần xử lý`,
                  state: summary.overdue > 0 ? 'todo' : 'done',
                },
              ]),
              checksPanel('thamdinh-basis', 'Căn cứ kết luận thẩm định', 'full', [
                { label: 'Hồ sơ sai chuẩn cần đối chiếu', sub: `${fmtInt(returnsSorted.filter((item) => item.reasonCode === 'R05').length)} lượt R05`, tone: returnsSorted.some((item) => item.reasonCode === 'R05') ? 'warn' : 'ok' },
                { label: 'Hồ sơ bị trả lại được giao', sub: `${fmtInt(summary.returns)} hồ sơ`, tone: summary.returns > 0 ? 'warn' : 'ok' },
                { label: 'Hồ sơ đang chờ thẩm định', sub: `${fmtInt(summary.pending)} hồ sơ`, tone: summary.pending > 0 ? 'warn' : 'ok' },
                { label: 'Hồ sơ quá hạn thẩm định', sub: `${fmtInt(summary.overdue)} hồ sơ`, tone: summary.overdue > 0 ? 'danger' : 'ok' },
              ]),
            ],
            { badge: `${fmtInt(summary.pending)} hồ sơ chờ` },
          ),
        ],
      };

    case 'CDE_ADMIN':
      return {
        metrics: [
          metric('roles', 'Vai trò đang quản trị', fmtInt(POSITION_ROLES.length), `${POSITION_GROUPS.length} nhóm vị trí`, {
            tone: 'neutral',
          }),
          metric('records', 'Bản ghi chỉ mục tìm kiếm', fmtInt(searchIndexTotal), 'hồ sơ, mô hình, vấn đề', {
            tone: 'ok',
          }),
          metric('queue', 'Hàng đợi workflow', fmtInt(summary.pending), 'trên 9 cổng kiểm soát', {
            tone: summary.pending > 0 ? 'warn' : 'ok',
            drill: roleRef('pending'),
          }),
          metric('sync', 'Đồng bộ ERP gần nhất', '09:20', `${fmtDate(updatedDate)}, không lỗi`, {
            tone: 'ok',
          }),
        ],
        functions: [
          makeTab(
            'workflow-ops',
            'Vận hành workflow',
            [
              barsPanel(
                'cdeadmin-gates',
                'Hàng đợi workflow theo cổng',
                'half',
                queueByGate,
                'Tổng hồ sơ đang chờ',
                `${fmtInt(ds.gateQueue.length)} hồ sơ`,
                { label: 'Xem hàng đợi', drill: roleRef('pending') },
              ),
              checksPanel('cdeadmin-config', 'Cấu hình đang vận hành', 'half', [
                { label: '9 cổng kiểm soát C1–C9', sub: `${fmtInt(ds.gateQueue.length)} hồ sơ phân bổ trên 9 cổng` },
                { label: '24 mã vị trí, 5 nhóm', sub: 'Đồng bộ từ ERP, trừ tài khoản ngoài hệ thống' },
                { label: '3 kỳ báo cáo đã chốt', sub: 'Tuần 49, 50, 51/2026' },
                { label: 'Nhật ký đồng bộ ERP', sub: `${ds.meta.source}` },
              ]),
            ],
            { badge: `${fmtInt(ds.gateQueue.length)} hồ sơ chờ` },
          ),
          makeTab(
            'data-sync',
            'Dữ liệu & đồng bộ',
            [
              tablePanel(
                'cdeadmin-volume',
                'Khối lượng dữ liệu CDE trong kỳ',
                'full',
                ['Loại dữ liệu', 'Số lượng', 'Nguồn'],
                [
                  { id: 'naming', cells: ['Hồ sơ đặt tên, metadata', fmtInt(ds.naming.length), 'QA/QC khi nộp'] },
                  { id: 'gate', cells: ['Lượt qua cổng kiểm soát', fmtInt(ds.gateQueue.length), 'Workflow CDE'] },
                  { id: 'returns', cells: ['Lượt trả lại gần đây', fmtInt(ds.returns.length), 'Nhật ký trả lại'] },
                  { id: 'ifc', cells: ['File mô hình IFC', fmtInt(ds.ifcChecks.length), 'Kiểm tra TEDI-CS'] },
                  { id: 'issues', cells: ['Vấn đề đang mở', fmtInt(ds.issues.length), 'Điều phối BIM'] },
                  { id: 'rounds', cells: ['Hồ sơ phát hành', fmtInt(ds.publishedRounds.length), 'Lưu trữ CDE'] },
                ],
                ['left', 'right', 'left'],
              ),
              timelinePanel(
                'cdeadmin-sync-log',
                'Nhật ký đồng bộ và phát hành gần đây',
                'full',
                [
                  ...publishTimeline(ds.publishedRounds, 3),
                  ...returnTimeline(returnsSorted, 2),
                  ...issueTimeline(issuesSorted, 2),
                ]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 6),
                'Chưa có nhật ký đồng bộ trong kỳ.',
              ),
            ],
            { badge: `${fmtInt(searchIndexTotal)} bản ghi`, visuals: ['trends'] },
          ),
          makeTab(
            'catalog',
            'Danh mục & phân quyền',
            [
              barsPanel(
                'cdeadmin-groups',
                'Vai trò theo nhóm phân quyền',
                'half',
                roleGroupBars.map((item) => ({ ...item, sub: `${fmtInt(item.value)} vị trí` })),
                'Tổng số vai trò',
                `${fmtInt(POSITION_ROLES.length)} vai trò`,
              ),
              tablePanel(
                'cdeadmin-group-table',
                'Mô tả nhóm vị trí',
                'half',
                ['Nhóm', 'Số vị trí', 'Phạm vi gán'],
                POSITION_GROUPS.map((group) => ({
                  id: group.id,
                  cells: [
                    group.label,
                    fmtInt(POSITION_ROLES.filter((item) => item.group === group.id).length),
                    group.description,
                  ],
                })),
                ['left', 'right', 'left'],
              ),
            ],
            { badge: `${fmtInt(POSITION_ROLES.length)} vai trò` },
          ),
        ],
      };

    case 'SEC_OFFICER': {
      const ageBuckets = [
        { label: 'Mới mở (< 7 ngày)', value: ds.issues.filter((issue) => issue.ageDays < 7).length },
        { label: 'Tồn 7–20 ngày', value: ds.issues.filter((issue) => issue.ageDays >= 7 && issue.ageDays <= 20).length },
        { label: 'Tồn > 20 ngày', value: ds.issues.filter((issue) => issue.ageDays > 20).length },
      ];
      return {
        metrics: [
          metric('org', 'Vai trò phạm vi toàn TCT', fmtInt(orgRoles), 'cần rà soát quyền định kỳ', {
            tone: 'neutral',
          }),
          metric('outside', 'Vai trò ngoài ERP', fmtInt(outsideErpRoles), 'thầu phụ, thẩm tra, thẩm định', {
            tone: 'warn',
          }),
          metric('returns', 'Hồ sơ bị trả lại', fmtInt(summary.returns), 'sự kiện cần đối chiếu audit trail', {
            tone: 'danger',
            drill: roleRef('returns'),
          }),
          metric('issues', 'Vấn đề đang mở', fmtInt(summary.issues), `${fmtInt(issuesOver20)} vấn đề > 20 ngày`, {
            tone: 'warn',
            drill: roleRef('issues'),
          }),
        ],
        functions: [
          makeTab(
            'access-review',
            'Rà soát phân quyền',
            [
              barsPanel(
                'sec-groups',
                'Số vai trò theo nhóm phân quyền',
                'half',
                roleGroupBars.map((item) => ({ ...item, sub: `${fmtInt(item.value)} vị trí` })),
                'Tổng số vai trò',
                `${fmtInt(POSITION_ROLES.length)} vai trò`,
              ),
              checksPanel('sec-controls', 'Rà soát an toàn thông tin', 'half', [
                { label: 'Rà soát vai trò có quyền xuất báo cáo', sub: `${fmtInt(orgRoles)} vai trò phạm vi toàn TCT` },
                { label: 'Kiểm tra tài khoản chung của thầu phụ', sub: `${fmtInt(outsideErpRoles)} vai trò ngoài ERP`, tone: 'warn' },
                { label: 'Đối chiếu nhật ký truy cập hồ sơ', sub: `${fmtInt(ds.returns.length)} sự kiện trả lại trong kỳ` },
                { label: 'Kiểm tra quyền chỉnh sửa hồ sơ trình thẩm định', sub: 'Thẩm tra, thẩm định chỉ được xem và tải' },
              ]),
            ],
            { badge: `${fmtInt(POSITION_ROLES.length)} vai trò` },
          ),
          makeTab(
            'audit-log',
            'Nhật ký kiểm toán',
            [
              timelinePanel(
                'sec-timeline',
                'Nhật ký trả lại và mở vấn đề',
                'full',
                [...returnTimeline(returnsSorted, 5), ...issueTimeline(issuesSorted, 4, roleRef('issues'))]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 6),
                'Chưa có sự kiện kiểm toán trong kỳ.',
              ),
              listPanel(
                'sec-audit-returns',
                'Hồ sơ bị trả lại gần đây',
                'half',
                roleReturnRecords.slice(0, 4).map(returnItem),
                'Chưa có sự kiện trả lại nào.',
                { label: 'Xem sự kiện trả lại', drill: roleRef('returns') },
              ),
              checksPanel('sec-audit-checks', 'Đối chiếu audit trail', 'half', [
                { label: 'Sự kiện trả lại trong kỳ', sub: `${fmtInt(ds.returns.length)} sự kiện` },
                { label: 'Vấn đề tồn quá 20 ngày', sub: `${fmtInt(issuesOver20)} vấn đề`, tone: issuesOver20 > 0 ? 'danger' : 'ok' },
                { label: 'Hồ sơ bị chặn đặt tên', sub: `${fmtInt(namingBlocked.length)} hồ sơ`, tone: namingBlocked.length > 0 ? 'warn' : 'ok' },
              ]),
            ],
            { badge: `${fmtInt(ds.returns.length)} sự kiện` },
          ),
          makeTab(
            'risk-alerts',
            'Cảnh báo rủi ro',
            [
              barsPanel(
                'sec-issue-age',
                'Vấn đề mở theo nhóm tuổi',
                'half',
                ageBuckets.map((item) => ({
                  ...item,
                  sub: `${fmtInt(item.value)} vấn đề`,
                  drill: roleRef('issues'),
                  tone: item.label.includes('> 20') && item.value > 0 ? 'danger' : 'warn',
                })),
                'Tổng vấn đề đang mở',
                `${fmtInt(ds.issues.length)} vấn đề`,
                { label: 'Xem vấn đề', drill: roleRef('issues') },
              ),
              listPanel(
                'sec-issue-list',
                'Vấn đề tồn lâu cần rà soát',
                'half',
                issuesSorted.slice(0, 5).map(issueItem),
                'Không có vấn đề nào đang mở.',
                { label: 'Xem vấn đề', drill: roleRef('issues') },
              ),
            ],
            { badge: `${fmtInt(issuesOver20)} quá 20 ngày` },
          ),
        ],
      };
    }

    default:
      return {
        metrics: [
          metric('overdue', 'Việc quá hạn', fmtInt(summary.overdue), 'trong phạm vi vị trí', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
          metric('pending', 'Hồ sơ đang chờ', fmtInt(summary.pending), 'đang chờ xử lý tại cổng', {
            tone: summary.pending > 0 ? 'warn' : 'neutral',
            drill: roleRef('pending'),
          }),
          metric('issues', 'Vấn đề đang mở', fmtInt(summary.issues), 'vấn đề được giao', {
            tone: summary.issues > 0 ? 'warn' : 'neutral',
            drill: roleRef('issues'),
          }),
        ],
        functions: [
          makeTab('work', 'Công việc trong phạm vi', [
            listPanel(
              'generic-pending',
              'Hồ sơ đang chờ xử lý',
              'half',
              rolePendingRecords.slice(0, 5).map(queueItem),
              'Không có hồ sơ nào đang chờ.',
              { label: 'Xem hồ sơ chờ xử lý', drill: roleRef('pending') },
            ),
            listPanel(
              'generic-overdue',
              'Việc quá hạn trong phạm vi',
              'half',
              roleOverdueRecords.slice(0, 5).map(overdueItem),
              'Không có việc quá hạn.',
              { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
            ),
          ]),
        ],
      };
  }
}

export function buildRoleWorkspace(
  role: PositionRole,
  ds: ProjectDataset,
  summary: PositionSummary,
  drill: Record<PositionCategory, DrilldownPayload>,
): RoleWorkspace {
  const scoped = scopedDatasetForRole(role, ds);
  return scopeWorkspaceForRole(role, buildScopedRoleWorkspace(role, scoped, summary, drill));
}
