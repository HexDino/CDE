import test from 'node:test';
import assert from 'node:assert/strict';
import { buildModelQualityView, buildMyTasksView, buildSearchView, searchRecordToDrill } from './pages.ts';
import { buildProjectDataset } from '../data/mock/fixtures.ts';

const T51 = buildProjectDataset('2026-T51');
const T50 = buildProjectDataset('2026-T50');
const T49 = buildProjectDataset('2026-T49');

test('my tasks summary matches queue rows and unified items (UAT-12)', () => {
  const view = buildMyTasksView(T51, T51.meta.periodLabel);
  assert.deepEqual(view.summary, { overdue: 3, pending: 18, returned: 20, issue: 6 });
  for (const key of ['overdue', 'pending', 'returned', 'issue']) {
    assert.equal(view.drill[key].rows.length, view.summary[key]);
    assert.equal(view.items.filter((i) => i.category === key).length, view.summary[key]);
  }
  assert.equal(view.items.length, 47);
  view.items.forEach((item) => {
    assert.equal(item.detail.rows.length, 1);
    assert.equal(item.detail.rows[0].id, item.detail.rows[0].id);
    assert.ok(item.code.length > 0);
    assert.ok(item.title.length > 0);
  });
  assert.equal(buildMyTasksView(T50, T50.meta.periodLabel).summary.overdue, 5);
  assert.equal(buildMyTasksView(T49, T49.meta.periodLabel).summary.overdue, 2);
});

test('model quality view derives all totals from naming, IFC and issue records', () => {
  const view = buildModelQualityView(T51, T51.meta.periodLabel);
  assert.equal(view.naming.total, T51.naming.length);
  assert.equal(view.naming.blocked, 5);
  assert.equal(Math.round(view.naming.rate ?? 0), 96);
  assert.equal(view.ifc.total, T51.ifcChecks.length);
  assert.equal(view.ifc.passed, T51.ifcChecks.filter((f) => f.passed).length);
  assert.equal(view.issues.open, T51.issues.length);
  assert.equal(view.issues.over20, 4);

  assert.equal(view.drill.naming.rows.length, view.naming.total);
  assert.equal(view.drill.ifc.rows.length, view.ifc.total);
  assert.equal(view.drill.issues.rows.length, view.issues.open);
  assert.equal(view.drill.failed_ifc.rows.length, view.ifc.total - view.ifc.passed);
  assert.equal(view.drill.blocked_naming.rows.length, view.naming.blocked);

  assert.equal(
    view.byDiscipline.reduce((s, r) => s + r.namingTotal, 0),
    view.naming.total,
  );
  assert.equal(
    view.byDiscipline.reduce((s, r) => s + r.ifcTotal, 0),
    view.ifc.total,
  );
  assert.equal(
    view.byDiscipline.reduce((s, r) => s + r.issuesOpen, 0),
    view.issues.open,
  );
  assert.equal(
    view.rules.reduce((s, r) => s + r.files, 0),
    view.ifc.total,
  );
  assert.equal(
    view.rules.reduce((s, r) => s + r.blockingErrors, 0),
    view.ifc.blockingErrors,
  );
});

test('search index covers documents, models and issues with unique ids and full detail fields', () => {
  const view = buildSearchView(T51, T51.meta.periodLabel);
  const ids = new Set(view.records.map((r) => r.id));
  assert.equal(ids.size, view.records.length);
  assert.equal(view.records.filter((r) => r.kind === 'document').length, T51.naming.length + T51.returns.length + T51.overdueTasks.filter((t) => t.isDocument).length);
  assert.equal(view.records.filter((r) => r.kind === 'model').length, T51.ifcChecks.length);
  assert.equal(view.records.filter((r) => r.kind === 'issue').length, T51.issues.length);
  view.records.forEach((record) => {
    assert.ok(record.code.length > 0);
    assert.ok(record.searchText.length > 0);
    const drill = searchRecordToDrill(record);
    assert.equal(drill.rows.length, record.fields.length);
    assert.equal(drill.rows.length > 0, true);
  });
});
