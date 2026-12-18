import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPositionsView } from './positions.ts';
import { buildProjectView, buildExecutiveView } from './evaluate.ts';
import { buildModelQualityView } from './pages.ts';
import { buildExecutiveDataset } from '../data/mock/fixtures.ts';
import {
  POSITION_BY_CODE,
  POSITION_GROUPS,
  POSITION_ROLES,
  ROLE_DASHBOARDS,
  ROLE_DASHBOARD_BY_ID,
  positionName,
} from './roles.ts';
import { buildProjectDataset } from '../data/mock/fixtures.ts';

const T51 = buildProjectDataset('2026-T51');
const T50 = buildProjectDataset('2026-T50');

test('position catalog has 24 unique positions grouped per document', () => {
  assert.equal(POSITION_ROLES.length, 24);
  assert.equal(new Set(POSITION_ROLES.map((role) => role.code)).size, 24);
  const counts = POSITION_GROUPS.map((group) => ({
    id: group.id,
    count: POSITION_ROLES.filter((role) => role.group === group.id).length,
  }));
  assert.deepEqual(counts, [
    { id: 'he-thong', count: 4 },
    { id: 'du-an', count: 5 },
    { id: 'don-vi', count: 4 },
    { id: 'chuong', count: 4 },
    { id: 'ngoai', count: 7 },
  ]);
  assert.equal(POSITION_BY_CODE.CHU_DAU_TU, undefined);
  assert.equal(positionName('LĐ TT'), 'Lãnh đạo trung tâm');
  assert.equal(positionName('CHU_DAU_TU'), 'Chủ đầu tư');
});

test('eight role dashboards are defined and every position maps to at least one', () => {
  assert.equal(ROLE_DASHBOARDS.length, 8);
  for (const role of POSITION_ROLES) {
    assert.ok(role.dashboards.length > 0, `${role.code} thiếu dashboard`);
    assert.ok(role.permissions.length > 0, `${role.code} thiếu quyền/nhiệm vụ`);
    for (const id of role.dashboards) {
      assert.ok(ROLE_DASHBOARD_BY_ID[id], `${role.code} trỏ dashboard không tồn tại: ${id}`);
    }
  }
  for (const dashboard of ROLE_DASHBOARDS) {
    const users = POSITION_ROLES.filter((role) => role.dashboards.includes(dashboard.id));
    assert.ok(users.length > 0, `dashboard ${dashboard.id} không có vị trí nào sử dụng`);
  }
});

test('position summaries match their drill-down rows (UAT-12)', () => {
  for (const ds of [T51, T50]) {
    const view = buildPositionsView(ds, ds.meta.periodLabel);
    assert.equal(view.roles.length, 24);
    for (const item of view.roles) {
      for (const category of ['overdue', 'pending', 'issues', 'returns']) {
        const drill = item.drill[category];
        assert.equal(drill.rows.length, item.summary[category], `${item.role.code} ${category}`);
        assert.equal(drill.key, `position:${item.role.code}:${category}`);
        assert.ok(drill.rows.every((row) => String(row.id).length > 0));
      }
    }
  }
});

test('every position has a distinct role-specific dashboard workspace', () => {
  const view = buildPositionsView(T51, T51.meta.periodLabel);
  assert.equal(view.roles.length, 24);
  const signatures = view.roles.map(({ role, workspace }) => {
    assert.equal(workspace.metrics.length, 4, `${role.code} phải có 4 chỉ số trọng tâm`);
    assert.ok(workspace.panels.length >= 2, `${role.code} phải có ít nhất 2 panel nghiệp vụ`);
    for (const item of workspace.metrics) {
      assert.ok(item.label.length > 0 && item.value.length > 0 && item.sub.length > 0, `${role.code} thiếu nhãn chỉ số`);
    }
    for (const spec of workspace.panels) {
      assert.ok(spec.key.length > 0 && spec.title.length > 0, `${role.code} thiếu tiêu đề panel`);
      if (spec.body.kind === 'list') {
        assert.ok(spec.body.emptyText.length > 0, `${role.code} thiếu mô tả danh sách trống`);
        assert.equal(new Set(spec.body.items.map((item) => item.id)).size, spec.body.items.length);
      }
      if (spec.body.kind === 'bars' || spec.body.kind === 'table' || spec.body.kind === 'checks') {
        assert.ok(spec.body.items?.length || spec.body.rows?.length || spec.body.items?.length, `${role.code} panel rỗng`);
      }
    }
    return [
      workspace.metrics.map((item) => item.label).join('|'),
      workspace.panels.map((spec) => spec.key).join(','),
      workspace.visuals.join(','),
    ].join('::');
  });
  assert.equal(new Set(signatures).size, 24, '24 vai trò phải có dashboard khác nhau');
  assert.equal(new Set(view.roles.map(({ workspace }) => workspace.metrics.map((item) => item.label).join('|'))).size, 24);
});

test('silent positions still have a workspace and permissions', () => {
  const view = buildPositionsView(T51, T51.meta.periodLabel);
  for (const item of view.roles) {
    assert.ok(item.role.permissions.length > 0, item.role.code);
    assert.ok(item.role.mission.length > 0, item.role.code);
    assert.ok(item.role.scope.length > 0, item.role.code);
  }
});

test('scope rules derive counts from raw records without inflating them', () => {
  const view = buildPositionsView(T51, T51.meta.periodLabel);
  const byCode = Object.fromEntries(view.roles.map((item) => [item.role.code, item]));

  const orgRole = byCode.TGD;
  assert.deepEqual(orgRole.summary, {
    overdue: T51.overdueTasks.length,
    pending: T51.gateQueue.length,
    issues: T51.issues.length,
    returns: T51.returns.length,
  });

  const ks = byCode.KS_TH;
  assert.equal(ks.summary.overdue, T51.overdueTasks.filter((t) => t.holderRole === 'KS_TH').length);
  assert.equal(ks.summary.pending, T51.gateQueue.filter((g) => g.holderRole === 'KS_TH').length);
  assert.equal(ks.summary.issues, T51.issues.filter((i) => i.assignee === 'KS_TH').length);
  assert.equal(
    ks.summary.returns,
    T51.returns.filter((r) => r.discipline === ks.role.discipline).length,
  );

  const qlcl = byCode.QLCL;
  assert.equal(qlcl.summary.returns, T51.returns.length);
  const qlclPending = qlcl.drill.pending.rows;
  assert.ok(
    T51.gateQueue.every(
      (g) => ['C3', 'C5'].includes(g.gate) || g.holderRole === 'QLCL'
        ? qlclPending.some((row) => row.id === g.docId)
        : true,
    ),
  );
  assert.ok(
    qlclPending.length <= T51.gateQueue.length,
    'phạm vi KCS không được vượt quá tổng hàng đợi gốc',
  );

  const kcs = byCode.KCS_TT;
  assert.equal(kcs.summary.issues, T51.issues.filter((i) => i.assignee === 'KCS_TT').length);

  const leadership = byCode.LD_DVSX;
  assert.equal(leadership.summary.pending, T51.gateQueue.filter((g) => g.holderRole === 'LĐ TT').length);

  const subcontractor = byCode.LD_TP;
  assert.deepEqual(subcontractor.summary, { overdue: 0, pending: 0, issues: 0, returns: 0 });
});

test('every role workspace link resolves to an existing drill-down list', () => {
  for (const ds of [T51, T50]) {
    const project = buildProjectView(ds, null, 'ALL');
    const exec = buildExecutiveView(buildExecutiveDataset(ds.meta.periodId));
    const quality = buildModelQualityView(ds, ds.meta.periodLabel);
    const view = buildPositionsView(ds, ds.meta.periodLabel);
    for (const roleView of view.roles) {
      const refs = [
        ...roleView.workspace.metrics.map((item) => item.drill),
        ...roleView.workspace.panels.flatMap((spec) => [
          spec.action?.drill,
          ...(spec.body.kind === 'list' ? spec.body.items.map((item) => item.drill) : []),
          ...(spec.body.kind === 'bars' ? spec.body.items.map((item) => item.drill) : []),
        ]),
      ].filter(Boolean);
      assert.ok(refs.length > 0, `${roleView.role.code} thiếu liên kết khoan sâu`);
      for (const ref of refs) {
        const found =
          ref.scope === 'role'
            ? Boolean(roleView.drill[ref.category])
            : ref.scope === 'project'
              ? Boolean(project.drill[ref.key])
              : ref.scope === 'quality'
                ? Boolean(quality.drill[ref.key])
                : Boolean(exec.drill[ref.key]);
        assert.ok(found, `${roleView.role.code} trỏ tới drill không tồn tại: ${JSON.stringify(ref)}`);
      }
      assert.doesNotMatch(JSON.stringify(roleView.workspace), /NaN|undefined/);
    }
  }
});
