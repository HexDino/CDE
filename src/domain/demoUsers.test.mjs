import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_USERS,
  DEMO_USERS_BY_ROLE,
  demoUsersFor,
  findDemoUser,
  makeCustomUser,
  normalizeFullName,
  userForRoleName,
} from './demoUsers.ts';
import { POSITION_ROLES } from './roles.ts';
import { buildPositionsView } from './positions.ts';
import { buildExecutiveView, buildProjectView } from './evaluate.ts';
import { buildModelQualityView } from './pages.ts';
import {
  buildUserExecutiveDataset,
  buildUserProjectDataset,
} from '../data/mock/userVariants.ts';
import { buildProjectDataset } from '../data/mock/fixtures.ts';

const T51 = '2026-T51';

test('every position has three distinct demo users with names and units', () => {
  assert.equal(POSITION_ROLES.length, 24);
  assert.equal(Object.keys(DEMO_USERS_BY_ROLE).length, 24);
  assert.equal(DEMO_USERS.length, 72);
  assert.equal(new Set(DEMO_USERS.map((user) => user.id)).size, 72);
  assert.equal(new Set(DEMO_USERS.map((user) => user.name)).size, 72);
  for (const role of POSITION_ROLES) {
    const users = demoUsersFor(role.code);
    assert.equal(users.length, 3, role.code);
    assert.deepEqual(
      users.map((user) => user.id),
      [`${role.code}-01`, `${role.code}-02`, `${role.code}-03`],
    );
    for (const user of users) {
      assert.equal(user.roleCode, role.code);
      assert.ok(user.name.trim().length >= 3);
      assert.ok(user.unit.trim().length >= 3);
      assert.equal(findDemoUser(user.id)?.name, user.name);
    }
  }
});

test('each demo user has a different raw dataset and dashboard data (UAT-12)', () => {
  const base = buildProjectDataset(T51);
  const baseCounts = {
    overdue: base.overdueTasks.length,
    pending: base.gateQueue.length,
    issues: base.issues.length,
    returns: base.returns.length,
    naming: base.naming.length,
    ifc: base.ifcChecks.length,
  };

  for (const role of POSITION_ROLES) {
    const users = demoUsersFor(role.code);
    const signatures = new Set();
    const workspaceSignatures = new Set();
    const projectSignatures = new Set();
    const execSignatures = new Set();
    const qualitySignatures = new Set();
    const categorySeen = { overdue: false, pending: false, issues: false, returns: false };

    for (const user of users) {
      const ds = buildUserProjectDataset(T51, user);
      assert.ok(
        ds.overdueTasks.length !== baseCounts.overdue ||
          ds.gateQueue.length !== baseCounts.pending ||
          ds.naming.length !== baseCounts.naming ||
          ds.ifcChecks.length !== baseCounts.ifc,
        `${user.id} phải có tập bản ghi khác bản gốc`,
      );

      const positions = buildPositionsView(ds, ds.meta.periodLabel);
      const roleView = positions.roles.find((item) => item.role.code === role.code);
      assert.ok(roleView, `${user.id} thiếu view vai trò ${role.code}`);
      for (const category of ['overdue', 'pending', 'issues', 'returns']) {
        assert.equal(roleView.summary[category], roleView.drill[category].rows.length, `${user.id} ${category}`);
        assert.equal(roleView.drill[category].rows.length, roleView.summary[category]);
        if (roleView.summary[category] > 0) categorySeen[category] = true;
      }

      const project = buildProjectView(ds, null, 'ALL');
      const quality = buildModelQualityView(ds, ds.meta.periodLabel);
      const exec = buildExecutiveView(buildUserExecutiveDataset(T51, user));
      assert.equal(project.drill.on_time.rows.length, ds.onTime.length);
      assert.equal(quality.drill.naming.rows.length, ds.naming.length);
      assert.equal(quality.drill.ifc.rows.length, ds.ifcChecks.length);
      assert.equal(exec.summary.pendingCount, exec.drill.pending.rows.length);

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
      for (const ref of refs) {
        const found =
          ref.scope === 'role'
            ? Boolean(roleView.drill[ref.category])
            : ref.scope === 'project'
              ? Boolean(project.drill[ref.key])
              : ref.scope === 'quality'
                ? Boolean(quality.drill[ref.key])
                : Boolean(exec.drill[ref.key]);
        assert.ok(found, `${user.id} trỏ drill không tồn tại: ${JSON.stringify(ref)}`);
      }
      assert.doesNotMatch(JSON.stringify(roleView.workspace), /NaN|undefined/);

      signatures.add(JSON.stringify(roleView.summary));
      workspaceSignatures.add(JSON.stringify(roleView.workspace));
      projectSignatures.add(JSON.stringify(project.kpis.map((item) => item.valueText)));
      execSignatures.add(JSON.stringify(exec.summary));
      qualitySignatures.add(JSON.stringify([quality.naming.rate, quality.ifc.rate, quality.issues.open]));
    }

    assert.equal(signatures.size, 3, `${role.code} phải có số liệu khác nhau giữa 3 người dùng`);
    assert.equal(workspaceSignatures.size, 3, `${role.code} phải có workspace khác nhau giữa 3 người dùng`);
    assert.equal(projectSignatures.size, 3, `${role.code} phải có KPI dự án khác nhau giữa 3 người dùng`);
    assert.equal(execSignatures.size, 3, `${role.code} phải có điều hành khác nhau giữa 3 người dùng`);
    assert.equal(qualitySignatures.size, 3, `${role.code} phải có chất lượng khác nhau giữa 3 người dùng`);
    for (const category of ['overdue', 'pending', 'issues', 'returns']) {
      assert.ok(categorySeen[category], `${role.code} mỗi người dùng đều rỗng nhóm ${category}`);
    }
  }
});

test('entered full name creates a deterministic role profile with distinct data (UAT-12)', () => {
  assert.equal(normalizeFullName('  Nguyễn   Văn  An '), 'Nguyễn Văn An');
  assert.equal(makeCustomUser('KS_TH', '   '), null);
  assert.deepEqual(makeCustomUser('KS_TH', '  Nguyễn   Văn An '), makeCustomUser('KS_TH', 'Nguyễn Văn An'));

  for (const role of POSITION_ROLES) {
    const first = makeCustomUser(role.code, 'Nguyễn Văn An');
    const second = makeCustomUser(role.code, 'Trần Thị Bình');
    assert.ok(first && second);
    assert.equal(first.roleCode, role.code);
    assert.equal(first.name, 'Nguyễn Văn An');
    assert.ok(first.unit.trim().length >= 3);
    assert.notEqual(first.id, second.id);

    const dsFirst = buildUserProjectDataset(T51, first);
    const dsSecond = buildUserProjectDataset(T51, second);
    const viewFirst = buildPositionsView(dsFirst, dsFirst.meta.periodLabel);
    const viewSecond = buildPositionsView(dsSecond, dsSecond.meta.periodLabel);
    const roleFirst = viewFirst.roles.find((item) => item.role.code === role.code);
    const roleSecond = viewSecond.roles.find((item) => item.role.code === role.code);
    assert.ok(roleFirst && roleSecond);
    assert.equal(roleFirst.summary.overdue, roleFirst.drill.overdue.rows.length);
    assert.equal(roleFirst.summary.pending, roleFirst.drill.pending.rows.length);
    assert.equal(roleSecond.summary.issues, roleSecond.drill.issues.rows.length);
    assert.notEqual(
      JSON.stringify(roleFirst.workspace),
      JSON.stringify(roleSecond.workspace),
      `${role.code} phải có dữ liệu khác nhau giữa hai họ tên`,
    );
  }
});

test('sample names resolve to the matching demo profile, other names stay custom', () => {
  for (const role of POSITION_ROLES) {
    for (const demo of demoUsersFor(role.code)) {
      const resolved = userForRoleName(role.code, demo.name);
      assert.deepEqual(resolved, demo, `${role.code} phải khớp hồ sơ mẫu ${demo.name}`);
      assert.equal(resolved.unit, demo.unit);
    }
    const custom = userForRoleName(role.code, 'Nguyễn Văn An');
    assert.deepEqual(custom, makeCustomUser(role.code, 'Nguyễn Văn An'));
    assert.equal(userForRoleName(role.code, '   '), null);
  }
});
