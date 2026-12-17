import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWeeklyReportHtml, slugify } from './exportReport.ts';
import { buildProjectView } from '../domain/evaluate.ts';
import { KPI_DEFINITIONS } from '../domain/kpiDefinitions.ts';
import { buildProjectDataset } from '../data/mock/fixtures.ts';
import { PERIOD_META } from '../data/mock/fixtures.ts';

const view = buildProjectView(buildProjectDataset('2026-T51'), buildProjectDataset('2026-T50'), 'ALL');

test('weekly report HTML contains every KPI card, table value and appendix definition', () => {
  const html = buildWeeklyReportHtml(view);
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /<html lang="vi">/);
  assert.match(html, /Báo cáo tuần – \[TÊN DỰ ÁN MẪU\]/);
  assert.match(html, /Tuần 51\/2026/);
  assert.match(html, /Dữ liệu minh họa/);
  for (const def of KPI_DEFINITIONS) {
    assert.ok(html.includes(`>${def.code} · ${def.shortName}<`), `missing card ${def.code}`);
    assert.ok(html.includes(`>${def.code}<`), `missing table/appendix row ${def.code}`);
  }
  for (const k of view.kpis) {
    assert.ok(html.includes(k.valueText), `missing value ${k.valueText}`);
  }
  for (const e of view.exceptions) {
    assert.ok(html.includes(e.docId ?? e.id), `missing exception ${e.id}`);
  }
  assert.ok(html.includes('Hồ sơ cần xử lý'));
  assert.ok(html.includes('không xếp hạng cá nhân'));
});

test('weekly report HTML reflects filter state and escapes untrusted text', () => {
  const filtered = buildProjectView(buildProjectDataset('2026-T51'), buildProjectDataset('2026-T50'), 'CAU');
  const html = buildWeeklyReportHtml(filtered);
  assert.match(html, /Tuần 51\/2026 · Cầu ·/);
  assert.ok(html.includes('86%'));

  const tampered = {
    ...view,
    meta: { ...view.meta, projectName: '<script>alert(1)</script>', source: 'A & B' },
    exceptions: [
      { ...view.exceptions[0], title: 'Bản vẽ <b>"sai"</b>' },
      ...view.exceptions.slice(1),
    ],
  };
  const safe = buildWeeklyReportHtml(tampered);
  assert.ok(!safe.includes('<script>alert(1)</script>'));
  assert.ok(safe.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(safe.includes('A &amp; B'));
  assert.ok(safe.includes('Bản vẽ &lt;b&gt;&quot;sai&quot;&lt;/b&gt;'));
});

test('slugify produces ASCII file-name segments', () => {
  assert.equal(slugify(PERIOD_META['2026-T51'].label), 'tuan-51-2026');
  assert.equal(slugify('[TÊN DỰ ÁN MẪU]'), 'ten-du-an-mau');
  assert.equal(slugify('Trung tâm Đường bộ'), 'trung-tam-duong-bo');
});
