import test from 'node:test';
import assert from 'node:assert/strict';
import { buildProjectView } from './evaluate.ts';
import { buildModelQualityView } from './pages.ts';
import { buildRoleTrends } from './trends.ts';
import { buildProjectDataset } from '../data/mock/fixtures.ts';

const T51 = buildProjectDataset('2026-T51');
const T50 = buildProjectDataset('2026-T50');

test('role trends have eight weeks ending at the selected period and match displayed KPIs', () => {
  for (const ds of [T51, T50]) {
    const project = buildProjectView(ds, null, 'ALL');
    const quality = buildModelQualityView(ds, ds.meta.periodLabel);
    const trends = buildRoleTrends(project, quality);
    assert.equal(trends.points.length, 8);
    assert.equal(trends.meta.periodId, ds.meta.periodId);
    const last = trends.points[trends.points.length - 1];
    const endWeek = ds.meta.periodId.split('-T')[1];
    assert.equal(last.week, `T${endWeek}`);

    const onTime = project.kpis.find((kpi) => kpi.id === 'on_time');
    const firstPass = project.kpis.find((kpi) => kpi.id === 'first_pass');
    assert.equal(last.onTime, Math.round(onTime?.meter.value ?? 0));
    assert.equal(last.firstPass, Math.round(firstPass?.meter.value ?? 0));
    assert.equal(last.overdue, project.drill.overdue.rows.length);
    assert.equal(
      last.pending,
      project.gateQueue.reduce((sum, bucket) => sum + bucket.count, 0),
    );
    assert.equal(last.naming, Math.round(quality.naming.rate ?? 0));
    assert.equal(last.ifc, Math.round(quality.ifc.rate ?? 0));

    for (const point of trends.points) {
      for (const key of ['onTime', 'firstPass', 'naming', 'ifc']) {
        assert.ok(point[key] >= 0 && point[key] <= 100, `${key} ngoài 0..100 tại ${point.week}`);
      }
      for (const key of ['overdue', 'pending']) {
        assert.ok(point[key] >= 0, `${key} âm tại ${point.week}`);
      }
    }
  }
});
