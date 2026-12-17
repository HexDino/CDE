import { useMemo, useState } from 'react';
import { useHashRoute } from '../app/useHashRoute';
import { DrilldownDrawer } from '../components/dashboard/DrilldownDrawer';
import { Icon } from '../components/Icons';
import { Panel } from '../components/ui/Panel';
import { RefreshStamp } from '../components/ui/RefreshStamp';
import { SelectField } from '../components/ui/SelectField';
import { DashboardSkeleton, ErrorState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';
import { kpiRepository } from '../data/repository';
import { DISCIPLINE_LABELS, GATES } from '../domain/kpiDefinitions';
import { searchRecordToDrill } from '../domain/pages';
import type {
  Discipline,
  DisciplineOption,
  DrilldownPayload,
  GateId,
  PeriodOption,
  SearchKind,
} from '../domain/types';
import { useAsyncData } from '../hooks/useAsyncData';

interface SearchPageProps {
  periodOptions: PeriodOption[];
  disciplineOptions: DisciplineOption[];
}

const FALLBACK_PERIODS: PeriodOption[] = [{ id: '2026-T51', label: 'Tuần 51/2026' }];
const FALLBACK_DISCIPLINES: DisciplineOption[] = [
  { id: 'ALL', label: 'Tất cả bộ môn' },
  { id: 'CAU', label: 'Cầu' },
  { id: 'DUONG', label: 'Đường' },
  { id: 'HAM', label: 'Hầm' },
];

const KIND_OPTIONS = [
  { value: 'ALL', label: 'Tất cả loại' },
  { value: 'document', label: 'Hồ sơ' },
  { value: 'model', label: 'Mô hình IFC' },
  { value: 'issue', label: 'Vấn đề' },
];

const GATE_OPTIONS = [
  { value: 'ALL', label: 'Tất cả cổng' },
  ...GATES.map((g) => ({ value: g.id, label: `${g.id} · ${g.name}` })),
];

const PAGE_SIZE = 20;

function norm(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function normalizeDiscipline(value: string | undefined): Discipline | 'ALL' {
  return value === 'CAU' || value === 'DUONG' || value === 'HAM' ? value : 'ALL';
}

export function SearchPage({ periodOptions, disciplineOptions }: SearchPageProps) {
  const { params, navigate } = useHashRoute();
  const periods = periodOptions.length > 0 ? periodOptions : FALLBACK_PERIODS;
  const disciplines = disciplineOptions.length > 0 ? disciplineOptions : FALLBACK_DISCIPLINES;
  const periodId = params.ky && periods.some((p) => p.id === params.ky) ? params.ky : periods[0].id;

  const state = useAsyncData(() => kpiRepository.getSearchIndex({ periodId }), [periodId]);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<'ALL' | SearchKind>('ALL');
  const [discipline, setDiscipline] = useState<Discipline | 'ALL'>(normalizeDiscipline(params.mon));
  const [gate, setGate] = useState<GateId | 'ALL'>('ALL');
  const pageKey = `${query}|${kind}|${discipline}|${gate}|${periodId}`;
  const [page, setPage] = useState({ key: '', limit: PAGE_SIZE });
  const limit = page.key === pageKey ? page.limit : PAGE_SIZE;
  const [detail, setDetail] = useState<DrilldownPayload | null>(null);

  const rows = useMemo(() => {
    if (!state.data) return [];
    const q = norm(query.trim());
    return state.data.records.filter((record) => {
      if (kind !== 'ALL' && record.kind !== kind) return false;
      if (discipline !== 'ALL' && record.discipline !== discipline) return false;
      if (gate !== 'ALL' && record.gate !== gate) return false;
      if (!q) return true;
      return norm(record.searchText).includes(q);
    });
  }, [state.data, query, kind, discipline, gate]);

  const setPeriod = (value: string) => {
    navigate('tim-kiem', { ky: value });
  };

  const setDisciplineFilter = (value: string) => {
    const next = normalizeDiscipline(value);
    setDiscipline(next);
    navigate('tim-kiem', { ky: periodId, mon: next === 'ALL' ? undefined : next });
  };

  const view = state.data;
  const visibleRows = rows.slice(0, limit);

  if (state.error && !view) {
    return (
      <div className="page">
        <ErrorState message={state.error} />
      </div>
    );
  }

  if (!view) {
    return (
      <div className="page">
        <DashboardSkeleton />
      </div>
    );
  }

  return (
    <div className="page">
      <header className="masthead">
        <div className="masthead__main">
          <nav className="breadcrumb" aria-label="Vị trí trang">
            <a href="#/du-an">TEDI CDE</a>
            <span className="breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="breadcrumb__current">Tìm kiếm</span>
          </nav>
          <div className="title-row">
            <h1 className="page-title">Tìm kiếm</h1>
          </div>
        </div>
        <div className="masthead__controls">
          <RefreshStamp
            updatedAt={view.meta.updatedAt}
            refreshing={state.refreshing}
            onRefresh={state.refresh}
          />
          <SelectField
            label="Kỳ báo cáo"
            value={periodId}
            options={periods.map((p) => ({ value: p.id, label: p.label }))}
            onChange={setPeriod}
          />
        </div>
      </header>

      <Panel
        flush
        className="panel--search"
        title="Tìm hồ sơ, mô hình IFC, vấn đề"
        actions={
          <span className="panel__aside tabular" aria-live="polite">
            {rows.length} kết quả
          </span>
        }
      >
        <div className="search-toolbar">
          <label className="search" htmlFor="global-search">
            <span className="visually-hidden">Tìm theo mã, nội dung, bộ môn, cổng</span>
            <Icon name="search" size={15} className="search__icon" />
            <input
              id="global-search"
              type="search"
              className="search__input"
              placeholder="Tìm mã, nội dung, tên file, bộ môn…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="masthead__controls search-filters">
            <SelectField
              label="Loại"
              value={kind}
              options={KIND_OPTIONS}
              onChange={(value) => setKind(value as 'ALL' | SearchKind)}
            />
            <SelectField
              label="Bộ môn"
              value={discipline}
              options={disciplines.map((d) => ({ value: d.id, label: d.label }))}
              onChange={setDisciplineFilter}
            />
            <SelectField
              label="Cổng kiểm soát"
              value={gate}
              options={GATE_OPTIONS}
              onChange={(value) => setGate(value as GateId | 'ALL')}
            />
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="empty-inline">Không có bản ghi nào phù hợp từ khóa và bộ lọc hiện tại.</p>
        ) : (
          <div className="table-wrap stack-wrap">
            <table className="data-table stack-table">
              <thead>
                <tr>
                  <th scope="col">Loại</th>
                  <th scope="col">Mã</th>
                  <th scope="col">Nội dung</th>
                  <th scope="col">Bộ môn</th>
                  <th scope="col">Cổng</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Ngày</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((record) => (
                  <tr
                    key={record.id}
                    className="is-clickable"
                    onClick={() => setDetail(searchRecordToDrill(record))}
                  >
                    <td data-label="Loại" className="search-kind">
                      {record.kindLabel}
                    </td>
                    <td data-label="Mã">
                      <button
                        type="button"
                        className="cell-link"
                        onClick={(event) => {
                          event.stopPropagation();
                          setDetail(searchRecordToDrill(record));
                        }}
                      >
                        {record.code}
                      </button>
                    </td>
                    <td data-label="Nội dung">{record.title}</td>
                    <td data-label="Bộ môn">{DISCIPLINE_LABELS[record.discipline]}</td>
                    <td data-label="Cổng">{record.gateLabel}</td>
                    <td data-label="Trạng thái">
                      <StatusBadge status={record.status} label={record.statusLabel} small />
                    </td>
                    <td data-label="Ngày" className="tabular">
                      {record.dateLabel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {visibleRows.length < rows.length ? (
          <div className="load-more">
            <span className="load-more__count tabular">
              Hiển thị {visibleRows.length} / {rows.length} kết quả
            </span>
            <button type="button" className="btn btn--sm" onClick={() => setPage({ key: pageKey, limit: limit + PAGE_SIZE })}>
              Xem thêm {PAGE_SIZE} kết quả
            </button>
          </div>
        ) : null}
      </Panel>

      <p className="page-note">
        Phạm vi tìm kiếm: hồ sơ nộp, hồ sơ bị trả lại, hồ sơ quá hạn, mô hình IFC và vấn đề của kỳ đang chọn. Bấm
        dòng để mở bản ghi gốc.
      </p>

      <DrilldownDrawer key={detail?.key ?? 'closed'} payload={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
