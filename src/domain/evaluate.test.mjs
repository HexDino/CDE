import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExecutiveView,
  buildProjectView,
  forecastFromMidp,
  fmtDelta,
  fmtNum,
  median,
  percentile,
  statusFor,
  statusLabelFor,
} from './evaluate.ts';
import { KPI_DEFINITIONS, RETURN_REASON_LABELS } from './kpiDefinitions.ts';
import { buildExecutiveDataset, buildProjectDataset } from '../data/mock/fixtures.ts';

const T51 = buildProjectDataset('2026-T51');
const T50 = buildProjectDataset('2026-T50');
const T49 = buildProjectDataset('2026-T49');

test('fmtNum formats Vietnamese decimals and thousands', () => {
  assert.equal(fmtNum(3.5, 1, 1), '3,5');
  assert.equal(fmtNum(2, 1, 1), '2,0');
  assert.equal(fmtNum(2.7979, 1, 1), '2,8');
  assert.equal(fmtNum(1234.56, 0, 1), '1.234,6');
  assert.equal(fmtNum(96500, 0, 0), '96.500');
  assert.equal(fmtDelta(-4), '▼ 4 điểm');
  assert.equal(fmtDelta(3), '▲ 3 điểm');
});

test('median and P90 use linear interpolation', () => {
  const durations = [1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 6, 7, 8, 9, 9, 9];
  assert.equal(median(durations), 3.5);
  assert.equal(percentile(durations, 0.9), 9);
  assert.equal(median([]), null);
});

test('threshold classification matches KPI definitions', () => {
  assert.equal(statusFor('on_time', { value: 90 }), 'ok');
  assert.equal(statusFor('on_time', { value: 89 }), 'warn');
  assert.equal(statusFor('on_time', { value: 74 }), 'danger');
  assert.equal(statusFor('cycle_time', { value: 3, p90: 9 }), 'danger');
  assert.equal(statusLabelFor('cycle_time', 'danger'), 'Vượt SLA');
  assert.equal(statusFor('first_pass', { value: 10 }), 'neutral');
  assert.equal(statusLabelFor('first_pass', 'neutral'), 'Đang đo nền');
  assert.equal(statusFor('revisions', { value: 1.5 }), 'ok');
  assert.equal(statusFor('revisions', { value: 1.6 }), 'warn');
  assert.equal(statusFor('revisions', { value: 2.1 }), 'danger');
  assert.equal(statusFor('overdue', { value: 14, over10: 3 }), 'danger');
  assert.equal(statusFor('overdue', { value: 3, over10: 0 }), 'warn');
  assert.equal(statusFor('overdue', { value: 0, over10: 0 }), 'ok');
  assert.equal(statusFor('naming', { value: 95 }), 'ok');
  assert.equal(statusFor('naming', { value: 93 }), 'warn');
  assert.equal(statusFor('ifc', { value: 20 }), 'neutral');
});

test('KPI definitions cover KPI-01..KPI-07 with formula, threshold, drill target', () => {
  assert.equal(KPI_DEFINITIONS.length, 7);
  KPI_DEFINITIONS.forEach((def, i) => {
    assert.equal(def.code, `KPI-0${i + 1}`);
    assert.ok(def.formula.length > 10);
    assert.ok(def.thresholdText.length > 3);
    assert.ok(def.drillTarget.length > 5);
    assert.ok(def.owner.length > 0);
  });
});

test('project dashboard T51 matches the mockup (7 indicators, statuses, deltas)', () => {
  const view = buildProjectView(T51, T50, 'ALL');
  assert.deepEqual(
    view.kpis.map((k) => k.valueText),
    ['82%', '3,5 ngày', '68%', '1,6', '14', '96%', '74%'],
  );
  assert.deepEqual(
    view.kpis.map((k) => k.detailText),
    [
      '▼ 4 điểm · ngưỡng 90%',
      'Trung vị · P90 9 ngày',
      '▲ 3 điểm so tuần trước',
      '7 hồ sơ ≥ 3 vòng · ngưỡng 1,5',
      '3 việc > 10 ngày',
      '5 bị chặn · ngưỡng 95%',
      '2,8 lỗi/1.000 đối tượng',
    ],
  );
  assert.deepEqual(
    view.kpis.map((k) => k.statusLabel),
    ['Cảnh báo', 'Vượt SLA', 'Đang đo nền', 'Cảnh báo', 'Vượt ngưỡng', 'Đạt', 'Đang đo nền'],
  );
  assert.equal(view.kpis[0].deltaDirection, 'down');
  assert.equal(view.kpis[0].deltaFavorable, false);
  assert.equal(view.kpis[2].deltaDirection, 'up');
  assert.equal(view.kpis[2].deltaFavorable, true);
});

test('every KPI drill-down list agrees with its card (khớp 100%)', () => {
  const view = buildProjectView(T51, T50, 'ALL');
  const onTimeRows = view.drill.on_time.rows;
  assert.equal(onTimeRows.length, 22);
  assert.equal(onTimeRows.filter((r) => r.cells.result === 'Trễ hạn').length, 4);
  assert.equal(onTimeRows.filter((r) => r.tone === 'ok').length, 18);

  const cycleRows = view.drill.cycle_time.rows;
  assert.equal(cycleRows.length, 20);
  assert.ok(view.drill.cycle_time.subtitle.includes('3,5 ngày'));
  assert.ok(view.drill.cycle_time.subtitle.includes('P90 9 ngày'));

  const fpRows = view.drill.first_pass.rows;
  assert.equal(fpRows.length, 25);
  assert.equal(fpRows.filter((r) => r.cells.result === 'Đạt lần đầu').length, 17);
  assert.equal(fpRows.filter((r) => r.tone === 'danger').length, 8);

  const revRows = view.drill.revisions.rows;
  assert.equal(revRows.length, 25);
  assert.equal(revRows.filter((r) => Number(r.cells.rounds) >= 3).length, 7);

  const overdueRows = view.drill.overdue.rows;
  assert.equal(overdueRows.length, 14);
  assert.equal(overdueRows.filter((r) => Number(String(r.cells.overdue).replace(',', '.')) > 10).length, 3);

  const namingRows = view.drill.naming.rows;
  assert.equal(namingRows.length, 125);
  assert.equal(namingRows.filter((r) => r.tone === 'danger').length, 5);

  const ifcRows = view.drill.ifc.rows;
  assert.equal(ifcRows.length, 31);
  assert.ok(view.drill.ifc.subtitle.includes('23/31 file IFC'));
  assert.ok(view.drill.ifc.subtitle.includes('2,8 lỗi/1.000 đối tượng'));
});

test('gate queue buckets derive count and median age from raw records', () => {
  const view = buildProjectView(T51, T50, 'ALL');
  assert.deepEqual(
    view.gateQueue.map((b) => [b.gate.id, b.count, b.medianAge, b.exceeded]),
    [
      ['C1', 18, 2, false],
      ['C2', 9, 1.5, false],
      ['C3', 12, 2.5, false],
      ['C4', 4, 1, false],
      ['C5', 7, 6.5, true],
      ['C6', 2, 0.5, false],
      ['C7', 6, 8, false],
      ['C8', 3, 12, false],
      ['C9', 1, 4, false],
    ],
  );
  assert.equal(view.gateQueue[6].slaLabel, 'ngoài');
  assert.equal(view.gateQueue[0].slaLabel, '–');
  assert.equal(view.gateQueue[1].slaLabel, '2');
  const c5Drill = view.drill['gate:C5'];
  assert.equal(c5Drill.rows.length, 7);
  assert.ok(c5Drill.subtitle.includes('7 hồ sơ'));
});

test('return reason Pareto sums to 32 over 4 weeks', () => {
  const view = buildProjectView(T51, T50, 'ALL');
  assert.equal(view.returns.total, 32);
  assert.equal(view.returns.weeksLabel, '4 tuần');
  assert.deepEqual(
    view.returns.rows.map((r) => [r.code, r.label, r.count]),
    [
      ['R01', RETURN_REASON_LABELS.R01, 11],
      ['R02', RETURN_REASON_LABELS.R02, 8],
      ['R03', RETURN_REASON_LABELS.R03, 6],
      ['R04', RETURN_REASON_LABELS.R04, 4],
      ['R05', RETURN_REASON_LABELS.R05, 3],
    ],
  );
  assert.deepEqual(
    view.returns.rows.map((r) => r.count),
    [11, 8, 6, 4, 3],
  );
  assert.equal(view.drill['reason:R01'].rows.length, 11);
});

test('exception list and issue summary match the mockup', () => {
  const view = buildProjectView(T51, T50, 'ALL');
  assert.deepEqual(
    view.exceptions.map((e) => [e.docId, e.revision, e.gateLabel, e.holderRole, e.daysOverdue]),
    [
      ['TEDI-KC-BV-0112', 'P03', 'C5 · KCS TCT', 'QLCL', 12],
      ['TEDI-KC-TM-0004', 'P02', 'C5 · KCS TCT', 'QLCL', 11],
      ['TEDI-DU-BV-0031', 'P04', 'C1 · Sửa sau trả lại', 'KS_TH', 10],
      ['TEDI-KC-MH-0002', 'P01', 'C3 · KCS TT', 'KCS_TT', 6],
      ['TEDI-TN-BC-0007', 'P02', 'C2 · Chủ trì', 'CNKS', 4],
      ['TEDI-DU-BV-0045', 'P01', 'C4 · LĐ trung tâm', 'LĐ TT', 2],
    ],
  );
  assert.deepEqual(view.issues, { open: 23, medianAgeDays: 6, over20: 4 });
  assert.equal(view.drill.issues.rows.length, 23);
  assert.equal(view.gates.length, 4);
  assert.deepEqual(
    view.gates.map((g) => [g.code, g.valueLabel]),
    [
      ['G1', 'Đạt'],
      ['G4', '2 gói thiếu'],
      ['G5', 'Đã khóa 02/12'],
      ['G6', 'Chưa đến giai đoạn'],
    ],
  );
});

test('MIDP S-curve forecast completes in week 06/2027', () => {
  const view = buildProjectView(T51, T50, 'ALL');
  assert.equal(view.midp.planAtCurrent, 82);
  assert.equal(view.midp.actualAtCurrent, 74);
  assert.equal(view.midp.completionLabel, 'Tuần 06/2027');
  assert.equal(view.midp.completionWeekIndex, 58);
  assert.equal(view.forecast[0].weekIndex, 51);
  assert.equal(view.forecast[0].value, 74);
  assert.equal(view.forecast[view.forecast.length - 1].value, 100);
  assert.equal(forecastFromMidp(T51.midp).points.length > 1, true);
});

test('discipline filter narrows both the cards and the drill-down lists', () => {
  const all = buildProjectView(T51, T50, 'ALL');
  const cau = buildProjectView(T51, T50, 'CAU');
  assert.equal(cau.disciplineLabel, 'Cầu');
  assert.equal(cau.drill.on_time.rows.length, 14);
  assert.equal(cau.drill.on_time.rows.filter((r) => r.tone === 'ok').length, 12);
  assert.equal(cau.kpis[0].valueText, '86%');
  assert.ok(cau.gateQueue[4].count < all.gateQueue[4].count);
  assert.ok(cau.returns.total < all.returns.total);
  const duong = buildProjectView(T51, T50, 'DUONG');
  assert.equal(duong.drill.on_time.rows.length, 5);
  const ham = buildProjectView(T51, T50, 'HAM');
  assert.equal(ham.drill.on_time.rows.length, 3);
  // Tổng ba bộ môn bằng "tất cả bộ môn"
  assert.equal(
    cau.drill.on_time.rows.length + duong.drill.on_time.rows.length + ham.drill.on_time.rows.length,
    all.drill.on_time.rows.length,
  );
});

test('period filter recomputes KPIs and deltas from the previous period', () => {
  const t51 = buildProjectView(T51, T50, 'ALL');
  const t50 = buildProjectView(T50, T49, 'ALL');
  const t49 = buildProjectView(T49, null, 'ALL');
  assert.equal(t50.kpis[0].valueText, '86%');
  assert.equal(t50.kpis[0].detailText, '▼ 5 điểm · ngưỡng 90%');
  assert.equal(t50.kpis[2].valueText, '65%');
  assert.equal(t50.kpis[2].detailText, '▼ 7 điểm so tuần trước');
  assert.equal(t49.kpis[0].valueText, '91%');
  assert.equal(t49.kpis[0].detailText, 'Chưa có kỳ trước · ngưỡng 90%');
  assert.equal(t49.kpis[2].detailText, 'Kỳ đầu đo nền');
  assert.equal(t51.kpis[0].valueText, '82%');
  assert.equal(t51.kpis[2].valueText, '68%');
});

test('executive view summary and matrix derive from snapshots', () => {
  const exec = buildExecutiveView(buildExecutiveDataset('2026-T51'));
  assert.equal(exec.summary.projectCount, 6);
  assert.equal(exec.summary.interventionCount, 2);
  assert.equal(exec.summary.pendingCount, 165);
  assert.equal(exec.summary.pendingAtKcsTct, 31);
  assert.equal(exec.summary.firstPassValue, 71);
  assert.equal(exec.summary.firstPassDelta, 2);

  const rowA = exec.rows[0];
  assert.equal(rowA.name, '[TÊN DỰ ÁN MẪU]');
  assert.deepEqual(
    ['on_time', 'cycle_time', 'first_pass', 'revisions', 'overdue', 'naming', 'ifc'].map((k) => rowA.cells[k].display),
    ['82%', '3,5', '68%', '1,6', '14', '96%', '74%'],
  );
  assert.deepEqual(
    ['on_time', 'cycle_time', 'first_pass', 'revisions', 'overdue', 'naming', 'ifc'].map((k) => rowA.cells[k].status),
    ['warn', 'danger', 'neutral', 'warn', 'danger', 'ok', 'neutral'],
  );
  const rowE = exec.rows[4];
  assert.equal(rowE.cells.ifc.display, 'Chưa có IFC');
  assert.equal(rowE.cells.ifc.status, 'neutral');

  assert.deepEqual(exec.centerQueue.map((c) => c.count), [68, 42, 24, 31]);
  assert.equal(
    exec.centerQueue.reduce((sum, c) => sum + c.count, 0),
    exec.summary.pendingCount,
  );
  assert.equal(exec.drill.pending.rows.length, 165);
  assert.equal(exec.drill.pending.rows.filter((r) => r.cells.gate.startsWith('C5')).length, 31);
  assert.equal(exec.drill['center:TT Cầu'].rows.length, 68);
  assert.equal(exec.drill.intervention.rows.length, 2);
  assert.deepEqual(
    exec.drill.intervention.rows.map((r) => r.cells.project),
    ['[TÊN DỰ ÁN MẪU]', '[Dự án C]'],
  );
  assert.equal(exec.trend.length, 8);
  assert.equal(exec.trend[exec.trend.length - 1].onTime, 86);
  assert.equal(exec.trend[exec.trend.length - 1].firstPass, 71);
});
