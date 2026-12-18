import test from 'node:test';
import assert from 'node:assert/strict';
import { compactRoleWorkspace } from './roleConsole.ts';
import { buildPositionsView } from './positions.ts';
import { buildProjectDataset } from '../data/mock/fixtures.ts';

const dataset = buildProjectDataset('2026-T51');
const positionView = buildPositionsView(dataset, dataset.meta.periodLabel);

function collectDrills(items) {
  return items.flatMap((item) => (item.drill ? [JSON.stringify(item.drill)] : []));
}

test('compact console keeps every role, metric value, function and panel action', () => {
  assert.equal(positionView.roles.length, 24);
  for (const { role, workspace } of positionView.roles) {
    const view = compactRoleWorkspace(role.code, workspace);

    assert.equal(view.metrics.length, workspace.metrics.length, `${role.code} metric count`);
    for (let index = 0; index < view.metrics.length; index += 1) {
      const source = workspace.metrics[index];
      const metric = view.metrics[index];
      assert.ok(metric.label.length > 0 && metric.detail.length > 0, `${role.code} metric text`);
      assert.equal(metric.value, source.value, `${role.code} ${metric.key} value`);
      assert.equal(JSON.stringify(metric.drill ?? null), JSON.stringify(source.drill ?? null), `${role.code} ${metric.key} drill`);
    }

    assert.equal(view.functions.length, workspace.functions.length, `${role.code} function count`);
    for (let index = 0; index < view.functions.length; index += 1) {
      const source = workspace.functions[index];
      const tab = view.functions[index];
      assert.ok(tab.label.length > 0, `${role.code} function label`);
      assert.equal(tab.panels.length, source.panels.length, `${role.code} panel count`);
      assert.ok(tab.visuals.length <= 1, `${role.code} visual count`);
      assert.deepEqual(tab.visuals, (source.visuals ?? []).slice(0, 1), `${role.code} visuals`);

      for (let panelIndex = 0; panelIndex < source.panels.length; panelIndex += 1) {
        const sourcePanel = source.panels[panelIndex];
        const panel = tab.panels[panelIndex];
        assert.ok(panel.title.length > 0, `${role.code} panel title`);
        assert.equal(JSON.stringify(panel.actionDrill ?? null), JSON.stringify(sourcePanel.action?.drill ?? null));

        if (sourcePanel.body.kind === 'list' || sourcePanel.body.kind === 'timeline') {
          assert.ok(panel.body.items.length <= 4, `${role.code} ${panel.key} row limit`);
          assert.deepEqual(collectDrills(panel.body.items), collectDrills(sourcePanel.body.items).filter((_, rowIndex) => rowIndex < panel.body.items.length));
        }
        if (sourcePanel.body.kind === 'bars') assert.ok(panel.body.items.length <= 5, `${role.code} ${panel.key} bar limit`);
        if (sourcePanel.body.kind === 'table') assert.ok(panel.body.rows.length <= 5, `${role.code} ${panel.key} table limit`);
      }
    }
  }
});
