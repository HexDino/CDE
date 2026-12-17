import { useId, useMemo, useState } from 'react';
import type { DashboardColumn, DrillRow, DrilldownPayload, StatusLevel } from '../../domain/types.ts';
import { KPI_DEFINITIONS } from '../../domain/kpiDefinitions.ts';
import { downloadCsv, slugify } from '../../lib/exportReport.ts';
import { Drawer } from '../ui/Drawer';
import { Checkbox } from '../ui/Checkbox';
import { StatusBadge } from '../ui/StatusBadge';
import { Icon } from '../Icons';

interface DrilldownDrawerProps {
  payload: DrilldownPayload | null;
  onClose: () => void;
}

function norm(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function alignClass(column: DashboardColumn): string {
  if (column.align === 'right') return 'align-right tabular';
  if (column.align === 'center') return 'align-center';
  return 'align-left';
}

function isFlagged(row: DrillRow): boolean {
  return row.tone === 'danger' || row.tone === 'warn';
}

const ROW_TONE_LABEL: Record<StatusLevel, string> = {
  ok: 'Đạt',
  warn: 'Cảnh báo',
  danger: 'Vượt ngưỡng',
  neutral: 'Trung tính',
};

const STATUS_COLUMNS = new Set(['result', 'flag', 'status', 'state']);

const CELL_TONE: Record<string, StatusLevel> = {
  'Đúng hạn': 'ok',
  'Trễ hạn': 'danger',
  'Duyệt': 'ok',
  'Trả lại': 'danger',
  'Đạt lần đầu': 'ok',
  'Bị trả lại': 'danger',
  'Đạt ngay lần đầu': 'ok',
  'Bị chặn': 'danger',
  'Đạt quy tắc': 'ok',
  'Có lỗi mức chặn': 'danger',
  'Đạt': 'ok',
  'Cảnh báo': 'warn',
  'Trong SLA': 'ok',
  'Vượt SLA': 'danger',
  '≥ 3 vòng': 'warn',
  'Đang đo nền': 'neutral',
  'Cần can thiệp': 'danger',
  'Theo dõi': 'ok',
  'Quá hạn': 'danger',
  'Chờ xử lý': 'warn',
  'Đang mở': 'warn',
};

function cellBadge(columnKey: string, text: string): StatusLevel | null {
  if (!STATUS_COLUMNS.has(columnKey)) return null;
  return CELL_TONE[text.trim()] ?? null;
}

function CellValue({ columnKey, text }: { columnKey: string; text: string }) {
  const tone = cellBadge(columnKey, text);
  if (!tone) return <>{text}</>;
  return <StatusBadge status={tone} label={text} small />;
}

export function DrilldownDrawer({ payload, onClose }: DrilldownDrawerProps) {
  const titleId = useId();
  const [query, setQuery] = useState('');
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [selected, setSelected] = useState<DrillRow | null>(() =>
    payload && payload.rows.length === 1 ? payload.rows[0] : null,
  );

  const hasFlaggedRows = useMemo(() => (payload ? payload.rows.some(isFlagged) : false), [payload]);

  const rows = useMemo(() => {
    if (!payload) return [];
    const q = norm(query.trim());
    return payload.rows.filter((row) => {
      if (onlyFlagged && !isFlagged(row)) return false;
      if (!q) return true;
      return payload.columns.some((col) => norm(String(row.cells[col.key] ?? '')).includes(q));
    });
  }, [payload, query, onlyFlagged]);

  const def = payload?.kpiCode ? KPI_DEFINITIONS.find((d) => d.code === payload.kpiCode) : undefined;

  const exportCsv = () => {
    if (!payload) return;
    downloadCsv(`chi-tiet-${slugify(payload.key)}.csv`, payload.columns, rows);
  };

  return (
    <Drawer open={payload !== null} onClose={onClose} labelledBy={titleId}>
      {payload ? (
        <div className="drill">
          <header className="drill__head">
            <span className="drill__code">{payload.kpiCode ?? 'Bản ghi gốc'}</span>
            <h2 id={titleId} className="drill__title">
              {payload.title}
            </h2>
            <p className="drill__subtitle">{payload.subtitle}</p>
          </header>

          {selected ? (
            <div className="drill-detail">
              <button
                type="button"
                className="icon-btn drill-detail__back"
                onClick={() => setSelected(null)}
                aria-label={`Quay lại danh sách (${payload.rows.length} bản ghi)`}
                title="Quay lại danh sách"
              >
                <Icon name="arrowLeft" size={16} />
              </button>
              <div className="drill-detail__card">
                <div className="drill-detail__head">
                  <h3 className="drill-detail__id">{selected.id}</h3>
                  {selected.tone ? (
                    <StatusBadge status={selected.tone} label={ROW_TONE_LABEL[selected.tone]} />
                  ) : null}
                </div>
                <dl className="kv">
                  {payload.columns.map((col) => {
                    const text = String(selected.cells[col.key] ?? '—');
                    const tone = cellBadge(col.key, text);
                    return (
                      <div className="kv__row" key={col.key}>
                        <dt>{col.label}</dt>
                        <dd className={!tone && col.align === 'right' ? 'tabular' : undefined}>
                          <CellValue columnKey={col.key} text={text} />
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            </div>
          ) : (
            <>
              {def ? (
                <div className="drill__def">
                  <div className="drill__def-row">
                    <span className="drill__def-label">Công thức</span>
                    <span>{def.formula}</span>
                  </div>
                  <div className="drill__def-row">
                    <span className="drill__def-label">Ngưỡng</span>
                    <span>{def.thresholdText}</span>
                  </div>
                  <div className="drill__def-row">
                    <span className="drill__def-label">Khoan sâu tới</span>
                    <span>{def.drillTarget}</span>
                  </div>
                  <a
                    className="drill__def-link"
                    href="#/dinh-nghia-chi-so"
                    aria-label={`Xem phiếu định nghĩa ${def.code}`}
                    title={`Xem phiếu định nghĩa ${def.code}`}
                  >
                    <Icon name="external" size={14} />
                  </a>
                </div>
              ) : null}

              <div className="drill__toolbar">
                <label className="search" htmlFor={`${titleId}-search`}>
                  <span className="visually-hidden">Tìm trong danh sách bản ghi</span>
                  <Icon name="search" size={15} className="search__icon" />
                  <input
                    id={`${titleId}-search`}
                    type="search"
                    className="search__input"
                    placeholder="Tìm theo mã, nội dung, bộ môn…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
                {hasFlaggedRows ? (
                  <Checkbox checked={onlyFlagged} onChange={setOnlyFlagged} label="Chỉ dòng cần chú ý" />
                ) : null}
                <span className="drill__count tabular">
                  Hiển thị {rows.length} / {payload.rows.length} bản ghi
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={exportCsv}
                  aria-label="Xuất CSV danh sách đang xem"
                  title="Xuất CSV danh sách đang xem"
                >
                  <Icon name="download" size={15} />
                </button>
              </div>

              {rows.length === 0 ? (
                <p className="empty-inline">Không có bản ghi phù hợp bộ lọc hiện tại.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        {payload.columns.map((col) => (
                          <th key={col.key} scope="col" className={alignClass(col)}>
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr
                          key={row.id}
                          className={row.tone ? `row-tone row-tone--${row.tone}` : undefined}
                          onClick={() => setSelected(row)}
                        >
                          {payload.columns.map((col, colIdx) => {
                            const raw = String(row.cells[col.key] ?? '—');
                            const tone = cellBadge(col.key, raw);
                            return (
                              <td
                                key={col.key}
                                className={tone ? 'align-left' : alignClass(col)}
                                data-label={col.label}
                              >
                                {colIdx === 0 ? (
                                  <button
                                    type="button"
                                    className="cell-link"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      setSelected(row);
                                    }}
                                  >
                                    {raw}
                                  </button>
                                ) : tone ? (
                                  <StatusBadge status={tone} label={raw} small />
                                ) : (
                                  raw
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      ) : null}
    </Drawer>
  );
}
