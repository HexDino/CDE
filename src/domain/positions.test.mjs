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
import { buildUserProjectDataset } from '../data/mock/userVariants.ts';
import { DEMO_USERS_BY_ROLE, makeCustomUser } from './demoUsers.ts';
import { roleScopeLevel, scopedDatasetForRole } from './roleScope.ts';

const PERIOD_ID = '2026-T51';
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
  const allFunctionLabels = new Set();
  const signatures = view.roles.map(({ role, workspace }) => {
    assert.ok(
      workspace.metrics.length >= 3 && workspace.metrics.length <= 5,
      `${role.code} phải có 3–5 chỉ số trọng tâm`,
    );
    assert.ok(workspace.functions.length >= 2, `${role.code} phải có ít nhất 2 chức năng`);
    for (const item of workspace.metrics) {
      assert.ok(item.label.length > 0 && item.value.length > 0 && item.sub.length > 0, `${role.code} thiếu nhãn chỉ số`);
    }
    const panelKeys = new Set();
    const functionLabels = new Set();
    for (const tab of workspace.functions) {
      assert.ok(tab.id.length > 0 && tab.label.length > 0, `${role.code} thiếu tên chức năng`);
      assert.ok(!functionLabels.has(tab.label), `${role.code} trùng tên chức năng ${tab.label}`);
      functionLabels.add(tab.label);
      allFunctionLabels.add(tab.label);
      assert.ok(tab.panels.length >= 1, `${role.code} chức năng ${tab.label} thiếu panel`);
      for (const spec of tab.panels) {
        assert.ok(spec.key.length > 0 && spec.title.length > 0, `${role.code} thiếu tiêu đề panel`);
        assert.ok(!panelKeys.has(spec.key), `${role.code} trùng key panel ${spec.key}`);
        panelKeys.add(spec.key);
        const body = spec.body;
        if (body.kind === 'list') {
          assert.ok(body.emptyText.length > 0, `${role.code} thiếu mô tả danh sách trống`);
          assert.equal(new Set(body.items.map((item) => item.id)).size, body.items.length);
        } else if (body.kind === 'bars') {
          assert.ok(Array.isArray(body.items), `${role.code} thiếu mục biểu đồ`);
        } else if (body.kind === 'table') {
          assert.ok(body.columns.length > 0 && body.rows.length > 0, `${role.code} panel bảng rỗng`);
        } else if (body.kind === 'checks' || body.kind === 'steps') {
          assert.ok(body.items.length > 0, `${role.code} panel checklist/quy trình rỗng`);
        } else if (body.kind === 'timeline') {
          assert.ok(body.emptyText.length > 0, `${role.code} thiếu mô tả dòng thời gian trống`);
        } else if (body.kind === 'matrix') {
          assert.ok(body.columns.length > 0 && body.rows.length > 0, `${role.code} ma trận rỗng`);
        }
      }
    }
    for (const visual of workspace.functions.flatMap((tab) => tab.visuals ?? [])) {
      assert.ok(
        ['trends', 'scurve', 'matrix', 'queue', 'returns', 'gates', 'quality', 'rules'].includes(visual),
        `${role.code} dùng visual lạ ${visual}`,
      );
    }
    return [
      workspace.metrics.map((item) => item.label).join('|'),
      workspace.functions.map((tab) => `${tab.id}:${tab.label}`).join(','),
      workspace.functions.flatMap((tab) => tab.panels.map((spec) => spec.key)).join(','),
      workspace.functions.flatMap((tab) => tab.visuals ?? []).join(','),
    ].join('::');
  });
  assert.equal(new Set(signatures).size, 24, '24 vai trò phải có dashboard khác nhau');
  assert.equal(new Set(view.roles.map(({ workspace }) => workspace.metrics.map((item) => item.label).join('|'))).size, 24);
  assert.equal(allFunctionLabels.size, 73, '73 chức năng phải có nhãn riêng theo vai trò');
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
    T51.returns.filter((r) => r.ownerRole === 'KS_TH').length,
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
  assert.equal(
    leadership.summary.pending,
    T51.gateQueue.filter((g) => g.holderRole === 'LĐ TT' && g.discipline === leadership.role.discipline).length,
  );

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
        ...roleView.workspace.functions.flatMap((tab) =>
          tab.panels.flatMap((spec) => [
            spec.action?.drill,
            ...(spec.body.kind === 'list' ? spec.body.items.map((item) => item.drill) : []),
            ...(spec.body.kind === 'bars' ? spec.body.items.map((item) => item.drill) : []),
            ...(spec.body.kind === 'timeline' ? spec.body.items.map((item) => item.drill) : []),
            ...(spec.body.kind === 'matrix' ? spec.body.rows.flatMap((row) => row.cells.map((cell) => cell.drill)) : []),
          ]),
        ),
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

test('scope levels narrow visibility from corporate overview to personal slice', () => {
  const levels = POSITION_ROLES.map((role) => ({ code: role.code, level: roleScopeLevel(role) }));
  const count = (level) => levels.filter((item) => item.level === level).length;
  assert.equal(count('toan-tct'), 5);
  assert.equal(count('du-an'), 4);
  assert.equal(count('bo-mon'), 4);
  assert.equal(count('don-vi'), 4);
  assert.equal(count('ca-nhan'), 2);
  assert.equal(count('goi-ngoai'), 5);
  assert.equal(levels.find((item) => item.code === 'TGD').level, 'toan-tct');
  assert.equal(levels.find((item) => item.code === 'KS_TH').level, 'ca-nhan');
  assert.equal(levels.find((item) => item.code === 'LD_TP').level, 'goi-ngoai');

  const roleByName = Object.fromEntries(POSITION_ROLES.map((role) => [role.code, role]));
  const base = buildProjectDataset(PERIOD_ID);
  const scopedKs = scopedDatasetForRole(roleByName.KS_TH, base);
  assert.ok(scopedKs.overdueTasks.length < base.overdueTasks.length);
  assert.ok(scopedKs.gateQueue.length < base.gateQueue.length);
  assert.ok(scopedKs.issues.length < base.issues.length);
  assert.equal(scopedDatasetForRole(roleByName.TGD, base).overdueTasks.length, base.overdueTasks.length);

  const tgdDs = buildUserProjectDataset(PERIOD_ID, makeCustomUser('TGD', 'Nguyễn Văn An'));
  const ksDs = buildUserProjectDataset(PERIOD_ID, makeCustomUser('KS_TH', 'Nguyễn Văn An'));
  const tgdView = buildPositionsView(tgdDs, tgdDs.meta.periodLabel);
  const ksView = buildPositionsView(ksDs, ksDs.meta.periodLabel);
  const tgd = tgdView.roles.find((item) => item.role.code === 'TGD');
  const ks = ksView.roles.find((item) => item.role.code === 'KS_TH');
  for (const category of ['overdue', 'pending', 'issues', 'returns']) {
    assert.ok(tgd.summary[category] > ks.summary[category], `TGD phải rộng hơn KS_TH ở ${category}`);
  }
  assert.deepEqual(tgd.workspace.functions.flatMap((tab) => tab.visuals ?? []), ['matrix', 'queue']);
  assert.deepEqual(ks.workspace.functions.flatMap((tab) => tab.visuals ?? []), []);

  const globalRefs = [];
  for (const roleView of tgdView.roles) {
    const level = roleScopeLevel(roleView.role);
    const scoped = level !== 'toan-tct' && level !== 'du-an';
    const refs = [
      ...roleView.workspace.metrics.map((item) => item.drill),
      ...roleView.workspace.functions.flatMap((tab) =>
        tab.panels.flatMap((spec) => [
          spec.action?.drill,
          ...(spec.body.kind === 'list' ? spec.body.items.map((item) => item.drill) : []),
          ...(spec.body.kind === 'bars' ? spec.body.items.map((item) => item.drill) : []),
          ...(spec.body.kind === 'timeline' ? spec.body.items.map((item) => item.drill) : []),
          ...(spec.body.kind === 'matrix' ? spec.body.rows.flatMap((row) => row.cells.map((cell) => cell.drill)) : []),
        ]),
      ),
    ].filter(Boolean);
    if (scoped) {
      assert.ok(refs.every((ref) => ref.scope === 'role'), `${roleView.role.code} lọt liên kết ngoài phạm vi`);
      assert.deepEqual(roleView.workspace.functions.flatMap((tab) => tab.visuals ?? []), [], `${roleView.role.code} lọt biểu đồ toàn cục`);
    } else {
      globalRefs.push(...refs.filter((ref) => ref.scope !== 'role'));
    }
  }
  assert.ok(globalRefs.length > 0, 'cấp toàn TCT/dự án phải có liên kết phạm vi rộng');
});

test('demo profiles stay populated and scoped counts match role drills', () => {
  for (const role of POSITION_ROLES) {
    const profiles = [
      ...DEMO_USERS_BY_ROLE[role.code],
      makeCustomUser(role.code, 'Nguyễn Văn An'),
    ];
    for (const user of profiles) {
      const ds = buildUserProjectDataset(PERIOD_ID, user);
      const roleView = buildPositionsView(ds, ds.meta.periodLabel).roles.find(
        (item) => item.role.code === role.code,
      );
      assert.ok(roleView, `${role.code} thiếu view`);
      for (const metric of roleView.workspace.metrics) {
        assert.ok(
          !['0', '0%', '—', '0 ngày'].includes(metric.value),
          `${role.code}/${user.id}: chỉ số rỗng ${metric.label}`,
        );
        if (
          metric.drill?.scope === 'role' &&
          /^[0-9.]+$/.test(metric.value)
        ) {
          const expected = roleView.drill[metric.drill.category].rows.length;
          const actual = Number(metric.value.replace(/\./g, ''));
          assert.equal(actual, expected, `${role.code}/${user.id}: ${metric.label} lệch drill`);
        }
      }
      for (const tab of roleView.workspace.functions) {
        for (const spec of tab.panels) {
          const body = spec.body;
          if (body.kind === 'list' || body.kind === 'timeline') {
            assert.ok(body.items.length > 0, `${role.code}/${user.id}: ${spec.title} rỗng`);
          } else if (body.kind === 'bars') {
            assert.ok(body.items.length > 0 && body.items.some((item) => item.value > 0), `${role.code}/${user.id}: ${spec.title} rỗng`);
          } else if (body.kind === 'table') {
            assert.ok(body.rows.length > 0, `${role.code}/${user.id}: ${spec.title} rỗng`);
          }
        }
      }
    }
  }
});

test('same full name across roles sees nested slices of one dataset', () => {
  const name = 'Nguyễn Văn An';
  const perRole = POSITION_ROLES.map((role) => {
    const ds = buildUserProjectDataset(PERIOD_ID, makeCustomUser(role.code, name));
    const roleView = buildPositionsView(ds, ds.meta.periodLabel).roles.find(
      (item) => item.role.code === role.code,
    );
    return {
      role,
      summary: roleView.summary,
      raw: [ds.gateQueue.length, ds.overdueTasks.length, ds.issues.length, ds.returns.length].join(','),
    };
  });
  assert.equal(new Set(perRole.map((item) => item.raw)).size, 1, 'cùng họ tên phải cùng tổng bản ghi gốc');
  const tgd = perRole.find((item) => item.role.code === 'TGD');
  for (const item of perRole) {
    for (const category of ['overdue', 'pending', 'issues', 'returns']) {
      assert.ok(
        item.summary[category] <= tgd.summary[category],
        `${item.role.code} thấy ${category} (${item.summary[category]}) vượt TGD (${tgd.summary[category]})`,
      );
    }
  }
  const ks = perRole.find((item) => item.role.code === 'KS_TH');
  for (const category of ['overdue', 'pending', 'issues', 'returns']) {
    assert.ok(ks.summary[category] < tgd.summary[category], `KS_TH phải ít hơn TGD ở ${category}`);
  }
});
