import type {
  DashboardColumn,
  DrillRow,
  ExecutiveDashboardView,
  PositionsView,
  ProjectDashboardView,
  StatusLevel,
} from '../domain/types.ts';
import { POSITION_GROUP_BY_ID, ROLE_DASHBOARD_BY_ID } from '../domain/roles.ts';
import { KPI_DEFINITIONS, KPI_MAP } from '../domain/kpiDefinitions.ts';
import { fmtNum } from '../domain/evaluate.ts';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function csvCell(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? '' : String(value);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function downloadText(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadCsv(filename: string, columns: DashboardColumn[], rows: DrillRow[]): void {
  const lines = [
    columns.map((c) => csvCell(c.label)).join(';'),
    ...rows.map((r) => columns.map((c) => csvCell(r.cells[c.key])).join(';')),
  ];
  downloadText(filename, `\ufeff${lines.join('\r\n')}`, 'text/csv');
}

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const STATUS_LABEL: Record<StatusLevel, string> = {
  ok: 'Đạt',
  warn: 'Cảnh báo',
  danger: 'Vượt ngưỡng',
  neutral: 'Đang đo nền',
};

const STATUS_COLOR: Record<StatusLevel, string> = {
  ok: '#11683a',
  warn: '#8a4b06',
  danger: '#a82216',
  neutral: '#465268',
};

const REPORT_CSS = `
  * { box-sizing: border-box; }
  body { font-family: Inter, "Segoe UI", system-ui, sans-serif; color: #1b2230; margin: 0; padding: 28px; font-size: 13px; line-height: 1.5; background: #fff; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 15px; margin: 26px 0 8px; padding-bottom: 4px; border-bottom: 1px solid #d9dee8; }
  .muted { color: #5a6474; font-size: 12px; }
  .badge { display: inline-block; padding: 1px 8px; border-radius: 999px; font-size: 11px; font-weight: 500; border: 1px solid currentColor; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #e2e7ef; vertical-align: top; font-size: 12px; }
  th { font-weight: 500; color: #5a6474; background: #f7f9fc; }
  td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
  .kpi-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; margin-top: 10px; }
  .kpi { border: 1px solid #e2e7ef; border-radius: 8px; padding: 8px; }
  .kpi .val { font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; margin: 4px 0; }
  .kpi .lbl { font-size: 11px; color: #5a6474; }
  .kpi .det { font-size: 11px; color: #5a6474; min-height: 30px; }
  .meta-row { display: flex; gap: 24px; flex-wrap: wrap; margin-top: 6px; font-size: 12px; }
  .meta-row b { font-weight: 600; }
  @media print { body { padding: 0; } h2 { break-after: avoid; } tr { break-inside: avoid; } }
  @page { size: A4; margin: 14mm; }
`;

function table(headers: string[], rows: string[][], rightCols: number[] = []): string {
  const isRight = (i: number) => rightCols.includes(i);
  const head = headers.map((h, i) => `<th class="${isRight(i) ? 'num' : ''}">${escapeHtml(h)}</th>`).join('');
  const body = rows
    .map(
      (r) =>
        `<tr>${r.map((c, i) => `<td class="${isRight(i) ? 'num' : ''}">${escapeHtml(c)}</td>`).join('')}</tr>`,
    )
    .join('\n');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

export function buildWeeklyReportHtml(view: ProjectDashboardView): string {
  const kpiCards = view.kpis
    .map((k) => {
      const def = KPI_MAP[k.id];
      const color = STATUS_COLOR[k.status];
      return `<div class="kpi">
        <div class="lbl">${escapeHtml(def.code)} · ${escapeHtml(def.shortName)}</div>
        <div class="val" style="color:${color}">${escapeHtml(k.valueText)}</div>
        <div class="det">${escapeHtml(k.detailText)}</div>
        <span class="badge" style="color:${color}">${escapeHtml(k.statusLabel)}</span>
      </div>`;
    })
    .join('');

  const kpiTable = kpiCardRows(view);

  const gateRows = view.gateQueue.map((b) => [
    b.gate.id,
    b.gate.name,
    String(b.count),
    b.medianAge === null ? '—' : fmtNum(b.medianAge, 1, 1),
    b.slaLabel,
    b.exceeded ? 'Vượt SLA' : b.gate.external ? 'Chờ bên ngoài' : 'Trong SLA',
  ]);

  const reasonRows = view.returns.rows.map((r) => [
    r.code,
    r.label,
    String(r.count),
    `${Math.round((r.count / Math.max(1, view.returns.total)) * 100)}%`,
  ]);

  const exceptionRows = view.exceptions.map((e) => [
    e.docId ?? e.id,
    e.title,
    e.revision ?? '—',
    e.gateLabel,
    e.holderRole,
    String(e.daysOverdue),
  ]);

  const gateComplianceRows = view.gates.map((g) => [g.code, g.name, g.valueLabel, g.detail]);

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Báo cáo tuần – ${escapeHtml(view.meta.projectName)}</title>
<style>${REPORT_CSS}</style>
</head>
<body>
  <header>
    <div class="muted">TEDI CDE · Dashboard chỉ số vận hành</div>
    <h1>Báo cáo tuần – ${escapeHtml(view.meta.projectName)}</h1>
    <div class="muted">
      ${escapeHtml(view.meta.center)} · ${escapeHtml(view.periodLabel)} · ${escapeHtml(view.disciplineLabel)} ·
      Cập nhật ${escapeHtml(view.meta.updatedAt)} · Nguồn: ${escapeHtml(view.meta.source)}
      ${view.meta.demo ? ' · Dữ liệu minh họa' : ''}
    </div>
  </header>

  <h2>1. Bảy chỉ số vận hành</h2>
  <div class="kpi-grid">${kpiCards}</div>
  <div style="margin-top:10px">${kpiTable}</div>

  <h2>2. Tiến độ giao nộp theo MIDP (lũy kế)</h2>
  <div class="meta-row">
    <span>Kế hoạch MIDP: <b>${fmtNum(view.midp.planAtCurrent, 0, 1)}%</b></span>
    <span>Thực tế (đã phát hành): <b>${fmtNum(view.midp.actualAtCurrent, 0, 1)}%</b></span>
    <span>Dự báo hoàn thành: <b>${escapeHtml(view.midp.completionLabel)}</b></span>
    <span>Vấn đề mở: <b>${view.issues.open}</b> · tuổi trung vị <b>${fmtNum(view.issues.medianAgeDays, 0, 1)} ngày</b> · <b>${view.issues.over20}</b> vấn đề &gt; 20 ngày</span>
  </div>

  <h2>3. Cổng kiểm soát dự án</h2>
  ${table(['Cổng', 'Nội dung', 'Kết quả', 'Chi tiết'], gateComplianceRows)}

  <h2>4. Hồ sơ đang nằm ở từng cổng</h2>
  ${table(['Cổng', 'Tên cổng', 'Số hồ sơ', 'Tuổi trung vị (ngày làm việc)', 'SLA', 'Cờ'], gateRows, [2, 3])}
  <p class="muted">C7–C9 là thời gian chờ bên ngoài, không tính vào chỉ số đúng hạn nội bộ. Ngày làm việc theo lịch TEDI.</p>

  <h2>5. Lý do trả lại (${escapeHtml(view.returns.weeksLabel)}, ${view.returns.total} lượt)</h2>
  ${table(['Mã', 'Lý do trả lại', 'Số lượt', 'Tỷ trọng'], reasonRows, [2, 3])}
  <p class="muted">Theo review response code bắt buộc khi trả lại.</p>

  <h2>6. Hồ sơ cần xử lý – xếp theo số ngày quá hạn</h2>
  ${table(['Mã hồ sơ', 'Nội dung', 'Rev.', 'Cổng đang giữ', 'Vị trí xử lý', 'Quá hạn (ngày)'], exceptionRows, [5])}

  <h2>Phụ lục – Phiếu định nghĩa chỉ số</h2>
  ${table(
    ['Mã', 'Chỉ số', 'Công thức', 'Ngưỡng', 'Đích khoan sâu'],
    KPI_DEFINITIONS.map((d) => [d.code, d.name, d.formula, d.thresholdText, d.drillTarget]),
  )}

  <p class="muted" style="margin-top:18px">
    Ngày làm việc theo lịch TEDI · Định nghĩa, công thức và ngưỡng: phiếu KPI-01 đến KPI-07 ·
    Chỉ số theo dự án, cổng, tổ chức – không xếp hạng cá nhân.
  </p>
</body>
</html>`;
}

function kpiCardRows(view: ProjectDashboardView): string {
  const rows = view.kpis.map((k) => {
    const def = KPI_MAP[k.id];
    return [def.code, def.name, k.valueText, k.detailText, def.thresholdText, k.statusLabel, def.drillTarget];
  });
  return table(
    ['Mã', 'Chỉ số', 'Giá trị', 'Diễn giải', 'Ngưỡng', 'Trạng thái', 'Đích khoan sâu'],
    rows,
    [2],
  );
}

export function downloadWeeklyReport(view: ProjectDashboardView): void {
  const name = `bao-cao-${slugify(view.meta.periodLabel)}-${slugify(view.meta.projectName)}.html`;
  downloadText(name, buildWeeklyReportHtml(view), 'text/html');
}

export function downloadExecutiveMatrixCsv(view: ExecutiveDashboardView): void {
  const columns: DashboardColumn[] = [
    { key: 'project', label: 'Dự án' },
    { key: 'center', label: 'Trung tâm' },
    ...KPI_DEFINITIONS.map((d) => ({ key: d.id, label: `${d.code} · ${d.shortName}` })),
    { key: 'danger', label: 'Số chỉ số vượt ngưỡng' },
  ];
  const lines = [
    columns.map((c) => csvCell(c.label)).join(';'),
    ...view.rows.map((r) =>
      [
        r.name,
        r.center,
        ...KPI_DEFINITIONS.map((d) => `${r.cells[d.id].display} (${r.cells[d.id].statusLabel})`),
        String(Object.values(r.cells).filter((c) => c.status === 'danger').length),
      ]
        .map(csvCell)
        .join(';'),
    ),
  ];
  const name = `ma-tran-kpi-${slugify(view.meta.periodLabel)}.csv`;
  downloadText(name, `\ufeff${lines.join('\r\n')}`, 'text/csv');
}

export function downloadPositionsCsv(view: PositionsView): void {
  const headers = [
    'Mã vị trí',
    'Vị trí',
    'Nhóm',
    'Phạm vi',
    'Chức danh ERP',
    'Dashboard được giao',
    'Việc quá hạn',
    'Hồ sơ chờ tại cổng',
    'Vấn đề đang mở',
    'Hồ sơ bị trả lại',
  ];
  const lines = [
    headers.map(csvCell).join(';'),
    ...view.roles.map(({ role, summary }) =>
      [
        role.code,
        role.name,
        POSITION_GROUP_BY_ID[role.group]?.label ?? role.group,
        role.scope,
        role.erpRef,
        role.dashboards.map((id) => ROLE_DASHBOARD_BY_ID[id]?.label ?? id).join(', '),
        summary.overdue,
        summary.pending,
        summary.issues,
        summary.returns,
      ]
        .map(csvCell)
        .join(';'),
    ),
  ];
  const name = `danh-muc-vi-tri-${slugify(view.meta.periodLabel)}.csv`;
  downloadText(name, `\ufeff${lines.join('\r\n')}`, 'text/csv');
}

export { STATUS_LABEL, STATUS_COLOR };
