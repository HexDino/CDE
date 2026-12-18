import { DISCIPLINE_LABELS, GATE_MAP, RETURN_REASON_LABELS } from './kpiDefinitions.ts';
import { fmtDate, fmtInt, fmtNum, fmtPct } from './evaluate.ts';
import { POSITION_GROUPS, POSITION_ROLES, positionName } from './roles.ts';
import type {
  Discipline,
  DrilldownPayload,
  GateId,
  GateQueueRecord,
  OnTimeRecord,
  OverdueTaskRecord,
  PositionCategory,
  PositionRole,
  PositionSummary,
  ProjectDataset,
  ReturnEventRecord,
  RoleBarItem,
  RoleDrillRef,
  RoleListItem,
  RoleMetricCard,
  RolePanelBody,
  RolePanelSpec,
  RoleWorkspace,
} from './types.ts';

const DISCIPLINES: readonly Discipline[] = ['CAU', 'DUONG', 'HAM'];
const SURVEY_RE = /khảo sát|địa hình|địa chất|thủy văn/i;

function text(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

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

function lateDocItem(doc: OnTimeRecord): RoleListItem {
  return {
    id: doc.id,
    title: doc.title,
    meta: [doc.id, gateText(doc.holdingGate), DISCIPLINE_LABELS[doc.discipline], positionName(doc.holderRole)].join(' · '),
    side: `${fmtInt(doc.daysLate)} ngày`,
    status: 'Trễ hạn',
    tone: 'danger',
  };
}

function itemsFromDrill(drill: DrilldownPayload, category: PositionCategory): RoleListItem[] {
  return drill.rows.map((row) => {
    const cells = row.cells;
    if (category === 'pending') {
      return {
        id: row.id,
        title: text(cells.title),
        meta: [cells.docId, cells.gate, cells.discipline, cells.holder].map(text).join(' · '),
        side: `${text(cells.age)} ngày`,
        status: text(cells.status) || 'Chờ xử lý',
        tone: 'warn',
      };
    }
    if (category === 'overdue') {
      return {
        id: row.id,
        title: text(cells.title),
        meta: [cells.id, cells.gate, cells.discipline, cells.holder].map(text).join(' · '),
        side: `${text(cells.overdue)} ngày`,
        status: text(cells.status) || 'Quá hạn',
        tone: 'danger',
      };
    }
    if (category === 'issues') {
      return {
        id: row.id,
        title: text(cells.title),
        meta: [cells.id, cells.discipline, cells.assignee].map(text).join(' · '),
        side: `${text(cells.age)} ngày`,
        status: text(cells.status) || 'Đang mở',
        tone: row.tone ?? 'warn',
      };
    }
    return {
      id: row.id,
      title: text(cells.title),
      meta: [cells.docId, cells.gate, cells.discipline, cells.reason].map(text).join(' · '),
      side: text(cells.date),
      status: text(cells.status) || 'Bị trả lại',
      tone: 'danger',
    };
  });
}

function disciplineBars(
  records: readonly { discipline: Discipline; passed: boolean }[],
): { label: string; value: number; sub: string }[] {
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

export function buildRoleWorkspace(
  role: PositionRole,
  ds: ProjectDataset,
  summary: PositionSummary,
  drill: Record<PositionCategory, DrilldownPayload>,
): RoleWorkspace {
  const returnsSorted = ds.returns.slice().sort((a, b) => b.date.localeCompare(a.date));
  const returnsByReasonMap = countBy(ds.returns, (item) => item.reasonCode);
  const returnsByReason = [...returnsByReasonMap.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([code, count]) => ({
      code,
      label: reasonText(code),
      count,
      drill: projectRef(`reason:${code}`),
    }));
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

  const queueByGateMap = countBy(ds.gateQueue, (item) => item.gate);
  const queueByGate: RoleBarItem[] = [...queueByGateMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([gate, value]) => ({
      label: `${gate} · ${GATE_MAP[gate as GateId]?.name ?? gate}`,
      value,
      sub: `${fmtInt(value)} hồ sơ`,
      drill: projectRef(`gate:${gate}`),
    }));

  const queueByHolder = sortedBars(
    countBy(ds.gateQueue, (item) => positionName(item.holderRole)),
    6,
  );

  const overdueByHolder = sortedBars(
    countBy(ds.overdueTasks, (item) => positionName(item.holderRole)),
    6,
  );
  const overdueByDiscipline = sortedBars(
    countBy(ds.overdueTasks, (item) => DISCIPLINE_LABELS[item.discipline]),
    3,
  );

  const issuesSorted = ds.issues.slice().sort((a, b) => b.ageDays - a.ageDays || a.id.localeCompare(b.id));
  const issuesOver20 = issuesSorted.filter((issue) => issue.ageDays > 20).length;

  const midpPoint = ds.midp.points.find((point) => point.weekIndex === ds.midp.currentWeekIndex);
  const midpActual = midpPoint?.actual ?? 0;
  const midpPlan = midpPoint?.plan ?? 0;

  const surveyQueue = queueSorted.filter((item) => SURVEY_RE.test(item.title));
  const surveyReturns = returnsSorted.filter((item) => SURVEY_RE.test(item.title));
  const surveyOverdue = overdueSorted.filter((item) => SURVEY_RE.test(item.title));
  const surveyKcs = ds.kcsVisits.filter((item) => SURVEY_RE.test(item.title));
  const surveyKcsPassed = surveyKcs.filter((item) => item.firstPass).length;
  const surveyQueueByGate = sortedBars(
    countBy(surveyQueue, (item) => item.gate),
    4,
  );

  const kcsQueue = ds.gateQueue.filter((item) => item.gate === 'C3' || item.gate === 'C5');
  const kcsQueueByGate: RoleBarItem[] = (['C3', 'C5'] as const).map((gate) => ({
    label: `${gate} · ${GATE_MAP[gate].name}`,
    value: kcsQueue.filter((item) => item.gate === gate).length,
    sub: `${fmtInt(kcsQueue.filter((item) => item.gate === gate).length)} hồ sơ`,
    drill: projectRef(`gate:${gate}`),
  }));

  const ifcBarsByDisc: RoleBarItem[] = disciplineBars(
    ds.ifcChecks.map((item) => ({ discipline: item.discipline, passed: item.passed })),
  );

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

  const roleReturns = itemsFromDrill(drill.returns, 'returns');
  const rolePending = itemsFromDrill(drill.pending, 'pending');
  const roleOverdue = itemsFromDrill(drill.overdue, 'overdue');
  const roleIssues = itemsFromDrill(drill.issues, 'issues');

  const scopedMetrics = (): RoleMetricCard[] => [
    metric('overdue', 'Việc quá hạn của tôi', fmtInt(summary.overdue), 'trong phạm vi vị trí', {
      tone: summary.overdue > 0 ? 'danger' : 'ok',
      drill: roleRef('overdue'),
    }),
    metric('pending', 'Hồ sơ tôi đang giữ', fmtInt(summary.pending), 'đang chờ xử lý tại cổng', {
      tone: summary.pending > 0 ? 'warn' : 'neutral',
      drill: roleRef('pending'),
    }),
    metric('issues', 'Vấn đề được giao', fmtInt(summary.issues), 'vấn đề đang mở', {
      tone: summary.issues > 0 ? 'warn' : 'neutral',
      drill: roleRef('issues'),
    }),
    metric('returns', 'Hồ sơ bị trả lại', fmtInt(summary.returns), '4 tuần gần nhất', {
      tone: summary.returns > 0 ? 'danger' : 'neutral',
      drill: roleRef('returns'),
    }),
  ];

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
        panels: [
          panel(
            'tgd-returns',
            'Điểm nghẽn chất lượng nổi bật',
            'half',
            {
              kind: 'bars',
              items: returnsByReason.slice(0, 5).map((item) => ({
                label: item.label,
                value: item.count,
                sub: `${fmtInt(item.count)} lượt`,
                drill: item.drill,
              })),
              totalLabel: 'Tổng lượt trả lại 4 tuần',
              totalValue: `${fmtInt(ds.returns.length)} lượt`,
            },
            {
              action: { label: 'Xem danh sách trả lại', drill: roleRef('returns') },
            },
          ),
          panel(
            'tgd-holders',
            'Vị trí đang giữ việc quá hạn',
            'half',
            {
              kind: 'bars',
              items: overdueByHolder.slice(0, 5).map((item) => ({
                label: item.label,
                value: item.value,
                sub: `${fmtInt(item.value)} việc`,
              })),
              totalLabel: 'Tổng việc quá hạn',
              totalValue: `${fmtInt(overdueSorted.length)} việc`,
            },
            {
              action: { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
            },
          ),
        ],
        visuals: ['matrix', 'trends', 'queue'],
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
          metric('returns', 'Hồ sơ bị trả lại 4 tuần', fmtInt(summary.returns), `lý do chính ${topReason?.code ?? '—'}`, {
            tone: summary.returns > 0 ? 'danger' : 'neutral',
            drill: roleRef('returns'),
          }),
        ],
        panels: [
          panel(
            'ptlt-blocked',
            'Hồ sơ chưa đạt đặt tên, siêu dữ liệu',
            'half',
            {
              kind: 'list',
              items: namingBlocked.slice(0, 5).map((item) => ({
                id: item.id,
                title: item.title,
                meta: [item.docId, DISCIPLINE_LABELS[item.discipline], item.violation].join(' · '),
                side: fmtDate(item.submittedAt.slice(0, 10)),
                status: 'Bị chặn',
                tone: 'danger',
              })),
              emptyText: 'Không có hồ sơ nào bị chặn trong kỳ.',
            },
            {
              action: { label: 'Xem hồ sơ bị chặn', drill: qualityRef('blocked_naming') },
            },
          ),
          panel(
            'ptlt-kcs-queue',
            'Hồ sơ chờ KCS theo bộ môn',
            'half',
            {
              kind: 'bars',
              items: sortedBars(
                countBy(kcsQueue, (item) => DISCIPLINE_LABELS[item.discipline]),
                3,
              ).map((item) => ({ ...item, sub: `${fmtInt(item.value)} hồ sơ` })),
              totalLabel: 'Tổng hồ sơ chờ KCS',
              totalValue: `${fmtInt(kcsQueue.length)} hồ sơ`,
            },
            {
              action: { label: 'Xem hồ sơ chờ KCS', drill: roleRef('pending') },
            },
          ),
        ],
        visuals: ['returns'],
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
        panels: [
          panel(
            'qlhd-late',
            'Hồ sơ giao nộp trễ hạn',
            'half',
            {
              kind: 'list',
              items: lateDocs.slice(0, 5).map(lateDocItem),
              emptyText: 'Không có hồ sơ nào trễ hạn trong kỳ.',
            },
            {
              action: { label: 'Xem danh sách đến hạn', drill: projectRef('on_time') },
            },
          ),
          panel(
            'qlhd-discipline',
            'Tiến độ giao nộp theo bộ môn',
            'half',
            {
              kind: 'bars',
              items: DISCIPLINES.map((discipline) => {
                const rows = ds.onTime.filter((item) => item.discipline === discipline);
                const passed = rows.filter((item) => item.onTime).length;
                return {
                  label: DISCIPLINE_LABELS[discipline],
                  value: passed,
                  sub: `${fmtInt(passed)}/${fmtInt(rows.length)} đúng hạn`,
                };
              }).filter((item) => item.value > 0 || item.sub !== '0/0 đúng hạn'),
              totalLabel: 'Tổng hồ sơ đúng hạn',
              totalValue: `${fmtInt(onTimePassed)}/${fmtInt(ds.onTime.length)} hồ sơ`,
            },
            {
              action: { label: 'Xem chỉ số đúng hạn', drill: projectRef('on_time') },
            },
          ),
        ],
        visuals: ['scurve'],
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
          metric('reason', 'Lý do trả lại hàng đầu', topReason?.code ?? '—', topReason?.label.split(' · ')[1] ?? 'Chưa có dữ liệu', {
            tone: 'danger',
            drill: topReason?.drill,
          }),
          metric('revisions', 'Số vòng trình trung bình', fmtNum(avgRounds, 1, 1), `${fmtInt(manyRounds)} hồ sơ ≥ 3 vòng`, {
            tone: avgRounds > 1.5 ? 'warn' : 'ok',
            drill: projectRef('revisions'),
          }),
        ],
        panels: [
          panel(
            'qlcl-discipline',
            'Chất lượng hồ sơ theo bộ môn',
            'half',
            {
              kind: 'table',
              columns: ['Bộ môn', 'Đạt KCS lần đầu', 'Hồ sơ bị trả lại', 'Vấn đề mở'],
              align: ['left', 'right', 'right', 'right'],
              rows: DISCIPLINES.map((discipline) => {
                const visits = ds.kcsVisits.filter((item) => item.discipline === discipline);
                const passed = visits.filter((item) => item.firstPass).length;
                const returns = ds.returns.filter((item) => item.discipline === discipline).length;
                const issues = ds.issues.filter((item) => item.discipline === discipline).length;
                return {
                  id: discipline,
                  cells: [
                    DISCIPLINE_LABELS[discipline],
                    visits.length ? `${Math.round((passed / visits.length) * 100)}% (${passed}/${visits.length})` : '—',
                    fmtInt(returns),
                    fmtInt(issues),
                  ],
                };
              }),
            },
            {
              action: { label: 'Xem chỉ số đạt lần đầu', drill: projectRef('first_pass') },
            },
          ),
          panel(
            'qlcl-failed',
            'Hồ sơ đến KCS bị trả lại',
            'half',
            {
              kind: 'list',
              items: kcsFailed.slice(0, 5).map((item) => ({
                id: item.id,
                title: item.title,
                meta: [item.docId, gateText(item.gate), DISCIPLINE_LABELS[item.discipline], reasonText(item.reasonCode ?? '')].join(' · '),
                side: fmtDate(item.date),
                status: 'Trả lại lần đầu',
                tone: 'danger',
              })),
              emptyText: 'Không có hồ sơ nào bị trả lại tại KCS trong kỳ.',
            },
            {
              action: { label: 'Xem toàn bộ lượt KCS', drill: projectRef('first_pass') },
            },
          ),
        ],
        visuals: ['returns'],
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
          metric('returns', 'Hồ sơ trả lại 4 tuần', fmtInt(summary.returns), `tập trung ở ${topReason?.code ?? '—'}`, {
            tone: 'danger',
            drill: roleRef('returns'),
          }),
          metric('g4', 'Cổng G4 còn thiếu POI', g4Label, 'chưa đạt điều kiện cổng quản trị', {
            tone: g4?.status ?? 'warn',
          }),
        ],
        panels: [
          panel(
            'gddh-gates',
            'Hàng đợi theo cổng kiểm soát',
            'half',
            {
              kind: 'bars',
              items: queueByGate.slice(0, 6),
              totalLabel: 'Tổng hồ sơ đang chờ',
              totalValue: `${fmtInt(ds.gateQueue.length)} hồ sơ`,
            },
            {
              action: { label: 'Xem hàng đợi', drill: roleRef('pending') },
            },
          ),
          panel(
            'gddh-priority',
            'Điểm tắc ưu tiên xử lý',
            'half',
            {
              kind: 'list',
              items: overdueSorted.slice(0, 5).map(overdueItem),
              emptyText: 'Không có việc quá hạn trong kỳ.',
            },
            {
              action: { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
            },
          ),
        ],
        visuals: ['scurve', 'trends'],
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
        panels: [
          panel(
            'cnda-oldest',
            'Hồ sơ chờ lâu nhất tại cổng',
            'half',
            {
              kind: 'list',
              items: queueSorted.slice(0, 5).map((item) => ({
                ...queueItem(item),
                drill: projectRef(`gate:${item.gate}`),
              })),
              emptyText: 'Không có hồ sơ nào đang chờ tại cổng.',
            },
            {
              action: { label: 'Xem hồ sơ chờ cổng C1', drill: projectRef('gate:C1') },
            },
          ),
          panel(
            'cnda-overdue',
            'Việc quá hạn theo người giữ',
            'half',
            {
              kind: 'bars',
              items: overdueByHolder.slice(0, 6).map((item) => ({
                label: item.label,
                value: item.value,
                sub: `${fmtInt(item.value)} việc`,
              })),
              totalLabel: 'Tổng việc quá hạn',
              totalValue: `${fmtInt(overdueSorted.length)} việc`,
            },
            {
              action: { label: 'Xem việc quá hạn', drill: projectRef('overdue') },
            },
          ),
        ],
        visuals: ['scurve'],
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
          metric('kcs', 'Hồ sơ khảo sát đạt KCS', `${fmtInt(surveyKcsPassed)}/${fmtInt(surveyKcs.length)}`, 'lượt kiểm tra KCS', {
            tone: 'neutral',
          }),
        ],
        panels: [
          panel(
            'cnks-returns',
            'Hồ sơ khảo sát bị trả lại',
            'half',
            {
              kind: 'list',
              items: surveyReturns.map(returnItem),
              emptyText: 'Không có hồ sơ khảo sát nào bị trả lại.',
            },
          ),
          panel(
            'cnks-queue',
            'Hồ sơ khảo sát chờ nộp',
            'half',
            {
              kind: 'list',
              items: surveyQueue.slice(0, 5).map(queueItem),
              emptyText: 'Không có hồ sơ khảo sát nào đang chờ.',
            },
          ),
          panel(
            'cnks-gates',
            'Hồ sơ khảo sát theo cổng',
            'half',
            {
              kind: 'bars',
              items: surveyQueueByGate.map((item) => ({ ...item, sub: `${fmtInt(item.value)} hồ sơ` })),
              totalLabel: 'Tổng hồ sơ khảo sát chờ',
              totalValue: `${fmtInt(surveyQueue.length)} hồ sơ`,
            },
          ),
          panel(
            'cnks-overdue',
            'Việc khảo sát quá hạn',
            'half',
            {
              kind: 'list',
              items: surveyOverdue.map(overdueItem),
              emptyText: 'Không có việc khảo sát quá hạn.',
            },
            {
              action: { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
            },
          ),
        ],
        visuals: [],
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
          metric('r01', 'Trả lại do sai số liệu', fmtInt(returnsByReason.find((item) => item.code === 'R01')?.count ?? 0), 'lý do R01', {
            tone: 'danger',
            drill: projectRef('reason:R01'),
          }),
          metric('c1', 'Hồ sơ chờ cổng C1', fmtInt(queueByGateMap.get('C1') ?? 0), 'chờ soạn, sửa hồ sơ', {
            tone: 'warn',
            drill: projectRef('gate:C1'),
          }),
        ],
        panels: [
          panel(
            'cntk-design-queue',
            'Hồ sơ thiết kế chờ cổng',
            'half',
            {
              kind: 'list',
              items: queueSorted
                .filter((item) => !SURVEY_RE.test(item.title))
                .slice(0, 5)
                .map((item) => ({ ...queueItem(item), drill: projectRef(`gate:${item.gate}`) })),
              emptyText: 'Không có hồ sơ thiết kế nào đang chờ.',
            },
            {
              action: { label: 'Xem chỉ số đến hạn', drill: projectRef('on_time') },
            },
          ),
          panel(
            'cntk-discipline',
            'Việc quá hạn theo bộ môn',
            'half',
            {
              kind: 'bars',
              items: overdueByDiscipline.map((item) => ({
                label: item.label,
                value: item.value,
                sub: `${fmtInt(item.value)} việc`,
              })),
              totalLabel: 'Tổng việc quá hạn',
              totalValue: `${fmtInt(overdueSorted.length)} việc`,
            },
            {
              action: { label: 'Xem việc quá hạn', drill: projectRef('overdue') },
            },
          ),
        ],
        visuals: ['returns'],
      };

    case 'BIM_MGR':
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
        panels: [
          panel(
            'bimmgr-discipline',
            'Mô hình IFC theo bộ môn',
            'half',
            {
              kind: 'bars',
              items: ifcBarsByDisc.map((item) => ({ ...item, drill: qualityRef('ifc') })),
              totalLabel: 'Tổng mô hình đã kiểm',
              totalValue: `${fmtInt(ds.ifcChecks.length)} file`,
            },
            {
              action: { label: 'Xem chất lượng mô hình', drill: qualityRef('ifc') },
            },
          ),
          panel(
            'bimmgr-failed',
            'File IFC cần sửa',
            'half',
            {
              kind: 'list',
              items: ifcFailed.slice(0, 5).map((item) => ({
                id: item.id,
                title: item.file,
                meta: [DISCIPLINE_LABELS[item.discipline], `${item.ruleSet} ${item.ruleVersion}`, `${fmtInt(item.blockingErrors)} lỗi / ${fmtInt(item.objects)} đối tượng`].join(' · '),
                side: `${fmtInt(item.blockingErrors)} lỗi`,
                status: 'Không đạt',
                tone: 'danger',
              })),
              emptyText: 'Không có file IFC nào không đạt quy tắc.',
            },
            {
              action: { label: 'Xem file lỗi', drill: qualityRef('failed_ifc') },
            },
          ),
        ],
        visuals: ['rules'],
      };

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
        panels: [
          panel(
            'lddvsx-week',
            'Hồ sơ bị trả lại theo tuần',
            'half',
            {
              kind: 'bars',
              items: sortedBars(
                countBy(ds.returns.filter((item) => item.discipline === role.discipline), (item) => item.weekLabel),
                6,
              ).map((item) => ({ ...item, sub: `${fmtInt(item.value)} lượt`, drill: roleRef('returns') })),
              totalLabel: 'Tổng lượt trả lại 4 tuần',
              totalValue: `${fmtInt(summary.returns)} lượt`,
            },
            {
              action: { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
            },
          ),
          panel(
            'lddvsx-overdue',
            'Việc quá hạn theo người giữ',
            'half',
            {
              kind: 'list',
              items: overdueSorted.slice(0, 5).map(overdueItem),
              emptyText: 'Không có việc quá hạn.',
            },
            {
              action: { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
            },
          ),
        ],
        visuals: ['queue'],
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
        panels: [
          panel(
            'tpdvsx-queue',
            'Hồ sơ chờ lâu nhất tại cổng',
            'half',
            {
              kind: 'list',
              items: queueSorted.slice(0, 5).map((item) => ({
                ...queueItem(item),
                drill: projectRef(`gate:${item.gate}`),
              })),
              emptyText: 'Không có hồ sơ đang chờ tại cổng.',
            },
            {
              action: { label: 'Xem hồ sơ chờ cổng C1', drill: projectRef('gate:C1') },
            },
          ),
          panel(
            'tpdvsx-holders',
            'Hồ sơ chờ theo người giữ',
            'half',
            {
              kind: 'bars',
              items: queueByHolder.map((item) => ({ ...item, sub: `${fmtInt(item.value)} hồ sơ` })),
              totalLabel: 'Tổng hồ sơ đang chờ',
              totalValue: `${fmtInt(ds.gateQueue.length)} hồ sơ`,
            },
            {
              action: { label: 'Xem hàng đợi C1', drill: projectRef('gate:C1') },
            },
          ),
        ],
        visuals: ['gates'],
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
          metric('issues', 'Vấn đề KCS đang mở', fmtInt(summary.issues), 'do cán bộ KCS xử lý', {
            tone: summary.issues > 0 ? 'warn' : 'neutral',
            drill: roleRef('issues'),
          }),
        ],
        panels: [
          panel(
            'kcstt-queue',
            'Hồ sơ chờ theo cổng KCS',
            'half',
            {
              kind: 'bars',
              items: kcsQueueByGate,
              totalLabel: 'Tổng hồ sơ chờ KCS',
              totalValue: `${fmtInt(kcsQueue.length)} hồ sơ`,
            },
            {
              action: { label: 'Xem hàng đợi KCS', drill: roleRef('pending') },
            },
          ),
          panel(
            'kcstt-failed',
            'Hồ sơ KCS bị trả lại',
            'half',
            {
              kind: 'list',
              items: kcsFailed.slice(0, 5).map((item) => ({
                id: item.id,
                title: item.title,
                meta: [item.docId, gateText(item.gate), DISCIPLINE_LABELS[item.discipline], reasonText(item.reasonCode ?? '')].join(' · '),
                side: fmtDate(item.date),
                status: 'Trả lại',
                tone: 'danger',
              })),
              emptyText: 'Không có hồ sơ nào bị KCS trả lại.',
            },
            {
              action: { label: 'Xem lượt KCS', drill: projectRef('first_pass') },
            },
          ),
        ],
        visuals: ['returns'],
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
          metric('published', 'Hồ sơ lưu đã phát hành', fmtInt(ds.publishedRounds.length), 'trong kỳ báo cáo', {
            tone: 'ok',
          }),
          metric('returns', 'Hồ sơ bộ môn bị trả lại', fmtInt(summary.returns), '4 tuần gần nhất', {
            tone: 'danger',
            drill: roleRef('returns'),
          }),
        ],
        panels: [
          panel(
            'ptltdvsx-blocked',
            'Hồ sơ chưa đạt khi nộp',
            'half',
            {
              kind: 'list',
              items: namingBlocked.slice(0, 5).map((item) => ({
                id: item.id,
                title: item.title,
                meta: [item.docId, DISCIPLINE_LABELS[item.discipline], item.violation].join(' · '),
                side: fmtDate(item.submittedAt.slice(0, 10)),
                status: 'Bị chặn',
                tone: 'danger',
              })),
              emptyText: 'Không có hồ sơ nào bị chặn.',
            },
            {
              action: { label: 'Xem hồ sơ bị chặn', drill: qualityRef('blocked_naming') },
            },
          ),
          panel(
            'ptltdvsx-checks',
            'Kiểm tra trước khi nộp hồ sơ',
            'half',
            {
              kind: 'checks',
              items: [
                { label: 'Tên tệp theo quy tắc TEDI', sub: 'Mã dự án, bộ môn, loại hồ sơ, Rev.' },
                { label: 'Siêu dữ liệu đầy đủ', sub: 'Rev., cấp phê duyệt, mã bộ môn' },
                { label: 'Gắn mã TEDI-CS cho mô hình', sub: 'Áp dụng cho hồ sơ IFC' },
                { label: 'Đối chiếu lý do trả lại gần nhất', sub: `${fmtInt(summary.returns)} lượt trong 4 tuần` },
              ],
            },
          ),
        ],
        visuals: [],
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
        panels: [
          panel(
            'cttk-queue',
            'Hồ sơ chờ trình duyệt',
            'half',
            {
              kind: 'list',
              items: rolePending.slice(0, 5),
              emptyText: 'Không có hồ sơ nào chờ trình duyệt.',
            },
            {
              action: { label: 'Xem hồ sơ chờ duyệt', drill: roleRef('pending') },
            },
          ),
          panel(
            'cttk-issues',
            'Vấn đề chủ trì cần xử lý',
            'half',
            {
              kind: 'list',
              items: roleIssues.slice(0, 5),
              emptyText: 'Không có vấn đề nào trong Chương.',
            },
            {
              action: { label: 'Xem vấn đề', drill: roleRef('issues') },
            },
          ),
        ],
        visuals: ['returns'],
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
          metric('overdue', 'Việc quá hạn được giao', fmtInt(summary.overdue), 'trong Chương BIM', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
        ],
        panels: [
          panel(
            'bimmodeler-failed',
            'Mô hình IFC chưa đạt',
            'half',
            {
              kind: 'list',
              items: ifcFailed.slice(0, 5).map((item) => ({
                id: item.id,
                title: item.file,
                meta: [DISCIPLINE_LABELS[item.discipline], `${item.ruleSet} ${item.ruleVersion}`, `${fmtInt(item.blockingErrors)} lỗi`].join(' · '),
                side: `${fmtInt(item.blockingErrors)} lỗi`,
                status: 'Cần sửa',
                tone: 'danger',
              })),
              emptyText: 'Không có mô hình nào cần sửa.',
            },
            {
              action: { label: 'Xem file IFC lỗi', drill: qualityRef('failed_ifc') },
            },
          ),
          panel(
            'bimmodeler-checks',
            'Quy tắc cần đạt trước khi nộp IFC',
            'half',
            {
              kind: 'checks',
              items: [
                { label: 'Tên tệp và mã cấu kiện TEDI-CS', sub: 'Không thiếu mã dự án hoặc mã bộ môn' },
                { label: 'Gốc tọa độ VN-2000', sub: 'Khớp với bình đồ và trắc dọc' },
                { label: 'Không còn lỗi chặn E', sub: `${fmtInt(ifcFailed.length)} file đang còn lỗi trong kỳ` },
                { label: 'Chạy kiểm tra rule trước khi nộp', sub: 'TEDI-CS QA/QC IFC v2.4' },
              ],
            },
          ),
        ],
        visuals: [],
      };

    case 'BIM_COORD': {
      const myIssues = drill.issues.rows.map((row) => ({
        id: row.id,
        title: text(row.cells.title),
        discipline: text(row.cells.discipline),
        age: Number(row.cells.age ?? 0),
        status: text(row.cells.status),
        tone: row.tone ?? ('warn' as const),
      }));
      const maxAge = myIssues.reduce((max, item) => Math.max(max, item.age), 0);
      const clashIssues = myIssues.filter((item) => /xung đột|va chạm|trùng lặp/i.test(item.title));
      const myIssueByDisc = sortedBars(
        countBy(myIssues, (item) => item.discipline),
        3,
      ).map((item) => ({ ...item, sub: `${fmtInt(item.value)} vấn đề`, drill: roleRef('issues') }));
      return {
        metrics: [
          metric('issues', 'Vấn đề điều phối của tôi', fmtInt(summary.issues), 'đang mở', {
            tone: summary.issues > 0 ? 'warn' : 'ok',
            drill: roleRef('issues'),
          }),
          metric('clash', 'Vấn đề va chạm', fmtInt(clashIssues.length), 'xung đột, trùng lặp mô hình', {
            tone: clashIssues.length > 0 ? 'danger' : 'ok',
            drill: roleRef('issues'),
          }),
          metric('age', 'Vấn đề tồn lâu nhất', `${fmtInt(maxAge)} ngày`, 'tuổi vấn đề lâu nhất', {
            tone: maxAge > 20 ? 'danger' : 'warn',
          }),
          metric('ifc', 'Mô hình IFC đạt quy tắc', fmtPct(ifcRate), `${fmtInt(ifcFailed.length)} file chưa đạt`, {
            tone: 'neutral',
            drill: qualityRef('ifc'),
          }),
        ],
        panels: [
          panel(
            'bimcoord-discipline',
            'Vấn đề điều phối theo bộ môn',
            'half',
            {
              kind: 'bars',
              items: myIssueByDisc,
              totalLabel: 'Tổng vấn đề của tôi',
              totalValue: `${fmtInt(summary.issues)} vấn đề`,
            },
            {
              action: { label: 'Xem vấn đề của tôi', drill: roleRef('issues') },
            },
          ),
          panel(
            'bimcoord-issues',
            'Va chạm cần điều phối',
            'half',
            {
              kind: 'list',
              items: roleIssues.slice(0, 5),
              emptyText: 'Không có vấn đề điều phối nào.',
            },
            {
              action: { label: 'Xem toàn bộ vấn đề', drill: roleRef('issues') },
            },
          ),
        ],
        visuals: ['quality'],
      };
    }

    case 'KS_TH':
      return {
        metrics: [
          metric('overdue', 'Việc quá hạn của tôi', fmtInt(summary.overdue), 'trong Chương được giao', {
            tone: summary.overdue > 0 ? 'danger' : 'ok',
            drill: roleRef('overdue'),
          }),
          metric('pending', 'Hồ sơ chờ tôi xử lý', fmtInt(summary.pending), 'tại cổng C1', {
            tone: summary.pending > 0 ? 'warn' : 'ok',
            drill: roleRef('pending'),
          }),
          metric('returns', 'Hồ sơ bị trả lại', fmtInt(summary.returns), 'bộ môn Cầu', {
            tone: summary.returns > 0 ? 'danger' : 'neutral',
            drill: roleRef('returns'),
          }),
          metric('issues', 'Vấn đề được giao', fmtInt(summary.issues), 'đang mở', {
            tone: summary.issues > 0 ? 'warn' : 'ok',
            drill: roleRef('issues'),
          }),
        ],
        panels: [
          panel(
            'ksth-pending',
            'Hồ sơ đang chờ tôi xử lý',
            'half',
            {
              kind: 'list',
              items: rolePending.slice(0, 5),
              emptyText: 'Không có hồ sơ nào đang chờ tôi xử lý.',
            },
            {
              action: { label: 'Xem hồ sơ chờ xử lý', drill: roleRef('pending') },
            },
          ),
          panel(
            'ksth-returns',
            'Hồ sơ bị trả lại gần nhất',
            'half',
            {
              kind: 'list',
              items: roleReturns.slice(0, 5),
              emptyText: 'Không có hồ sơ nào bị trả lại.',
            },
            {
              action: { label: 'Xem hồ sơ bị trả lại', drill: roleRef('returns') },
            },
          ),
          panel(
            'ksth-overdue-gates',
            'Việc quá hạn theo cổng',
            'half',
            {
              kind: 'bars',
              items: sortedBars(
                countBy(ds.overdueTasks.filter((task) => task.holderRole === 'KS_TH'), (task) => task.gate ?? 'Không qua cổng'),
                5,
              ).map((item) => ({ ...item, sub: `${fmtInt(item.value)} việc` })),
              totalLabel: 'Tổng việc quá hạn của tôi',
              totalValue: `${fmtInt(summary.overdue)} việc`,
            },
            {
              action: { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
            },
          ),
          panel(
            'ksth-issues',
            'Vấn đề được giao cho tôi',
            'half',
            {
              kind: 'list',
              items: roleIssues.slice(0, 5),
              emptyText: 'Không có vấn đề nào được giao.',
            },
            {
              action: { label: 'Xem vấn đề', drill: roleRef('issues') },
            },
          ),
        ],
        visuals: [],
      };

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
          metric('issues', 'Vấn đề được giao', fmtInt(summary.issues), 'vấn đề đang mở', {
            tone: 'neutral',
            drill: roleRef('issues'),
          }),
        ],
        panels: [
          panel(
            'ldtp-scope',
            'Phạm vi truy cập của tài khoản',
            'half',
            {
              kind: 'checks',
              items: [
                { label: 'Truy cập bằng tài khoản chung của thầu phụ', sub: 'Không dùng tài khoản ERP' },
                { label: 'Chỉ xem và gửi hồ sơ được chỉ định', sub: 'Gói khảo sát được phân công' },
                { label: 'Không xem dữ liệu ngoài phạm vi', sub: 'Mọi thao tác có nhật ký kiểm toán' },
              ],
            },
          ),
          panel(
            'ldtp-records',
            'Hồ sơ trong gói khảo sát',
            'half',
            {
              kind: 'list',
              items: rolePending.slice(0, 5),
              emptyText: 'Chưa có hồ sơ nào được chỉ định trong kỳ này.',
            },
            {
              action: { label: 'Xem hồ sơ được chỉ định', drill: roleRef('pending') },
            },
          ),
        ],
        visuals: [],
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
          metric('issues', 'Ghi chú đang mở', fmtInt(summary.issues), 'từ chủ nhiệm khảo sát', {
            tone: 'neutral',
            drill: roleRef('issues'),
          }),
        ],
        panels: [
          panel(
            'cnkstp-records',
            'Hồ sơ gói khảo sát được chỉ định',
            'half',
            {
              kind: 'list',
              items: rolePending.slice(0, 5),
              emptyText: 'Chưa có hồ sơ khảo sát nào được chỉ định trong kỳ này.',
            },
            {
              action: { label: 'Xem hồ sơ gói khảo sát', drill: roleRef('pending') },
            },
          ),
          panel(
            'cnkstp-steps',
            'Trình tự nộp hồ sơ khảo sát',
            'half',
            {
              kind: 'checks',
              items: [
                { label: 'Kiểm tra tên tệp, metadata', sub: 'Đúng quy tắc của gói khảo sát' },
                { label: 'Đính kèm báo cáo khảo sát', sub: 'Thủy văn, địa chất, địa hình' },
                { label: 'Gửi qua tài khoản thầu phụ', sub: 'Không sửa hồ sơ đã phát hành' },
              ],
            },
          ),
        ],
        visuals: [],
      };

    case 'KS_TH_TP':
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
          metric('issues', 'Vấn đề được giao', fmtInt(summary.issues), 'vấn đề đang mở', {
            tone: 'neutral',
            drill: roleRef('issues'),
          }),
        ],
        panels: [
          panel(
            'ksthtp-tasks',
            'Công việc khảo sát được giao',
            'half',
            {
              kind: 'list',
              items: rolePending.slice(0, 5),
              emptyText: 'Chưa có công việc khảo sát nào được giao trong kỳ này.',
            },
            {
              action: { label: 'Xem công việc được giao', drill: roleRef('pending') },
            },
          ),
          panel(
            'ksthtp-guide',
            'Checklist trước khi gửi hồ sơ',
            'half',
            {
              kind: 'checks',
              items: [
                { label: 'Đúng phạm vi gói khảo sát được giao', sub: 'Không truy cập ngoài phạm vi' },
                { label: 'Tên tệp và siêu dữ liệu đầy đủ', sub: 'Theo hướng dẫn của chủ nhiệm' },
                { label: 'Gửi kèm biên bản kiểm tra', sub: 'Ghi rõ ngày nộp' },
              ],
            },
          ),
        ],
        visuals: [],
      };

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
          metric('reason', 'Lý do trả lại hàng đầu', topReason?.code ?? '—', topReason?.label.split(' · ')[1] ?? 'Chưa có dữ liệu', {
            tone: 'danger',
            drill: topReason?.drill,
          }),
          metric('revisions', 'Số vòng trình trung bình', fmtNum(avgRounds, 1, 1), `${fmtInt(manyRounds)} hồ sơ ≥ 3 vòng`, {
            tone: avgRounds > 1.5 ? 'warn' : 'ok',
            drill: projectRef('revisions'),
          }),
        ],
        panels: [
          panel(
            'thamtb-recv',
            'Hồ sơ trình thẩm tra',
            'half',
            {
              kind: 'list',
              items: rolePending.slice(0, 6),
              emptyText: 'Không có hồ sơ nào chờ thẩm tra.',
            },
            {
              action: { label: 'Xem hồ sơ chờ thẩm tra', drill: roleRef('pending') },
            },
          ),
          panel(
            'thamtb-rules',
            'Nguyên tắc khi thẩm tra',
            'half',
            {
              kind: 'checks',
              items: [
                { label: 'Chỉ xem và tải hồ sơ được chỉ định', sub: 'Không truy cập dữ liệu khác' },
                { label: 'Không chỉnh sửa hồ sơ gốc', sub: 'Mọi kết quả ghi nhận qua Chủ nhiệm dự án' },
                { label: 'Ghi rõ nội dung góp ý thẩm tra', sub: 'Theo mẫu biên bản thẩm tra' },
              ],
            },
          ),
        ],
        visuals: [],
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
          metric('r05', 'Hồ sơ sai chuẩn thông tin TEDI', fmtInt(returnsByReason.find((item) => item.code === 'R05')?.count ?? 0), 'lý do R05 trong 4 tuần', {
            tone: 'warn',
            drill: projectRef('reason:R05'),
          }),
          metric('kcs', 'Hồ sơ đạt KCS lần đầu', fmtPct(kcsRate), `${fmtInt(kcsPassed)}/${fmtInt(ds.kcsVisits.length)} lượt KCS`, {
            tone: 'neutral',
            drill: projectRef('first_pass'),
          }),
        ],
        panels: [
          panel(
            'thamdinh-recv',
            'Hồ sơ trình thẩm định',
            'half',
            {
              kind: 'list',
              items: rolePending.slice(0, 6),
              emptyText: 'Không có hồ sơ nào chờ thẩm định.',
            },
            {
              action: { label: 'Xem hồ sơ chờ thẩm định', drill: roleRef('pending') },
            },
          ),
          panel(
            'thamdinh-docs',
            'Hồ sơ pháp lý cần đối chiếu',
            'half',
            {
              kind: 'checks',
              items: [
                { label: 'Hồ sơ thiết kế trình duyệt', sub: 'Bản vẽ, thuyết minh, hồ sơ kèm theo' },
                { label: 'Kết quả thẩm tra (nếu có)', sub: 'Ghi nhận ở cổng C7' },
                { label: 'Biên bản họp và tiếp thu ý kiến', sub: 'Theo quy trình của chủ nhiệm dự án' },
                { label: 'Không chỉnh sửa hồ sơ gốc', sub: 'Chỉ tải và ghi nhận kết quả' },
              ],
            },
          ),
        ],
        visuals: [],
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
          metric('sync', 'Đồng bộ ERP gần nhất', '09:20', `${fmtDate(ds.meta.updatedAt.slice(0, 10))}, không lỗi`, {
            tone: 'ok',
          }),
        ],
        panels: [
          panel(
            'cdeadmin-gates',
            'Hàng đợi workflow theo cổng',
            'half',
            {
              kind: 'bars',
              items: queueByGate,
              totalLabel: 'Tổng hồ sơ đang chờ',
              totalValue: `${fmtInt(ds.gateQueue.length)} hồ sơ`,
            },
            {
              action: { label: 'Xem hàng đợi', drill: roleRef('pending') },
            },
          ),
          panel(
            'cdeadmin-config',
            'Cấu hình đang vận hành',
            'half',
            {
              kind: 'checks',
              items: [
                { label: '9 cổng kiểm soát C1–C9', sub: `${fmtInt(ds.gateQueue.length)} hồ sơ phân bổ trên 9 cổng` },
                { label: '24 mã vị trí, 5 nhóm', sub: 'Đồng bộ từ ERP, trừ tài khoản ngoài hệ thống' },
                { label: '3 kỳ báo cáo đã chốt', sub: 'Tuần 49, 50, 51/2026' },
                { label: 'Nhật ký đồng bộ ERP', sub: `${ds.meta.source}` },
              ],
            },
          ),
          panel(
            'cdeadmin-volume',
            'Khối lượng dữ liệu CDE trong kỳ',
            'full',
            {
              kind: 'table',
              columns: ['Loại dữ liệu', 'Số lượng', 'Nguồn'],
              align: ['left', 'right', 'left'],
              rows: [
                { id: 'naming', cells: ['Hồ sơ đặt tên, metadata', fmtInt(ds.naming.length), 'QA/QC khi nộp'] },
                { id: 'gate', cells: ['Lượt qua cổng kiểm soát', fmtInt(ds.gateQueue.length), 'Workflow CDE'] },
                { id: 'returns', cells: ['Lượt trả lại gần đây', fmtInt(ds.returns.length), 'Nhật ký trả lại'] },
                { id: 'ifc', cells: ['File mô hình IFC', fmtInt(ds.ifcChecks.length), 'Kiểm tra TEDI-CS'] },
                { id: 'issues', cells: ['Vấn đề đang mở', fmtInt(ds.issues.length), 'Điều phối BIM'] },
                { id: 'rounds', cells: ['Hồ sơ phát hành', fmtInt(ds.publishedRounds.length), 'Lưu trữ CDE'] },
              ],
            },
          ),
        ],
        visuals: ['trends'],
      };

    case 'SEC_OFFICER':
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
        panels: [
          panel(
            'sec-groups',
            'Số vai trò theo nhóm phân quyền',
            'half',
            {
              kind: 'bars',
              items: roleGroupBars.map((item) => ({ ...item, sub: `${fmtInt(item.value)} vị trí` })),
              totalLabel: 'Tổng số vai trò',
              totalValue: `${fmtInt(POSITION_ROLES.length)} vai trò`,
            },
          ),
          panel(
            'sec-audit',
            'Sự kiện gần đây cần rà soát',
            'half',
            {
              kind: 'list',
              items: [
                ...returnsSorted.slice(0, 4).map((item) => ({ ...returnItem(item), side: fmtDate(item.date) })),
              ],
              emptyText: 'Chưa có sự kiện nào cần rà soát.',
            },
            {
              action: { label: 'Xem sự kiện trả lại', drill: roleRef('returns') },
            },
          ),
          panel(
            'sec-controls',
            'Rà soát an toàn thông tin',
            'full',
            {
              kind: 'checks',
              items: [
                { label: 'Rà soát vai trò có quyền xuất báo cáo', sub: `${fmtInt(orgRoles)} vai trò phạm vi toàn TCT` },
                { label: 'Kiểm tra tài khoản chung của thầu phụ', sub: `${fmtInt(outsideErpRoles)} vai trò ngoài ERP` },
                { label: 'Đối chiếu nhật ký truy cập hồ sơ', sub: `${fmtInt(ds.returns.length)} sự kiện trả lại trong kỳ` },
                { label: 'Kiểm tra quyền chỉnh sửa hồ sơ trình thẩm định', sub: 'Thẩm tra, thẩm định chỉ được xem và tải' },
              ],
            },
          ),
        ],
        visuals: [],
      };

    default:
      return {
        metrics: scopedMetrics(),
        panels: [
          panel(
            'generic-pending',
            'Hồ sơ đang chờ xử lý',
            'half',
            {
              kind: 'list',
              items: rolePending.slice(0, 5),
              emptyText: 'Không có hồ sơ nào đang chờ.',
            },
            {
              action: { label: 'Xem hồ sơ chờ xử lý', drill: roleRef('pending') },
            },
          ),
          panel(
            'generic-overdue',
            'Việc quá hạn trong phạm vi',
            'half',
            {
              kind: 'list',
              items: roleOverdue.slice(0, 5),
              emptyText: 'Không có việc quá hạn.',
            },
            {
              action: { label: 'Xem việc quá hạn', drill: roleRef('overdue') },
            },
          ),
        ],
        visuals: [],
      };
  }
}
