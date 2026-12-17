import { useMemo, useRef, useState } from 'react';
import { useHashRoute } from '../app/useHashRoute';
import { DrilldownDrawer } from '../components/dashboard/DrilldownDrawer';
import { Icon } from '../components/Icons';
import { Panel } from '../components/ui/Panel';
import { RefreshStamp } from '../components/ui/RefreshStamp';
import { SelectField } from '../components/ui/SelectField';
import { DashboardSkeleton, ErrorState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';
import { kpiRepository } from '../data/repository';
import { fmtInt, fmtNum, median } from '../domain/evaluate';
import { DISCIPLINE_LABELS, GATES } from '../domain/kpiDefinitions';
import type {
  Discipline,
  DrilldownPayload,
  GateId,
  MyTaskCategory,
  MyTaskItem,
  PeriodOption,
} from '../domain/types';
import { useAsyncData } from '../hooks/useAsyncData';

interface MyTasksPageProps {
  periodOptions: PeriodOption[];
}

const FALLBACK_PERIODS: PeriodOption[] = [{ id: '2026-T51', label: 'Tuần 51/2026' }];
const PAGE_SIZE = 15;
const PAGE_SIZE_OPTIONS = [
  { value: '10', label: '10 dòng / trang' },
  { value: '15', label: '15 dòng / trang' },
  { value: '25', label: '25 dòng / trang' },
  { value: '50', label: '50 dòng / trang' },
];

function norm(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function taskSearchText(item: MyTaskItem): string {
  return norm(
    [
      item.code,
      item.title,
      item.categoryLabel,
      item.gateLabel,
      DISCIPLINE_LABELS[item.discipline],
      item.statusLabel,
      item.dueLabel,
    ].join(' '),
  );
}

const FILTERS: { value: 'ALL' | MyTaskCategory; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'overdue', label: 'Quá hạn' },
  { value: 'pending', label: 'Chờ xử lý' },
  { value: 'returned', label: 'Bị trả lại' },
  { value: 'issue', label: 'Vấn đề' },
];

const DISCIPLINE_OPTIONS: { value: 'ALL' | Discipline; label: string }[] = [
  { value: 'ALL', label: 'Tất cả bộ môn' },
  { value: 'CAU', label: DISCIPLINE_LABELS.CAU },
  { value: 'DUONG', label: DISCIPLINE_LABELS.DUONG },
  { value: 'HAM', label: DISCIPLINE_LABELS.HAM },
];

type SortKey = 'due' | 'code' | 'title' | 'gate' | 'discipline';
type SortDir = 'asc' | 'desc';
type SortState = { key: SortKey | 'default'; dir: SortDir };

const SORT_FIELDS: { key: SortKey; label: string; descFirst?: boolean }[] = [
  { key: 'due', label: 'Thời gian', descFirst: true },
  { key: 'code', label: 'Mã' },
  { key: 'title', label: 'Nội dung' },
  { key: 'gate', label: 'Cổng' },
  { key: 'discipline', label: 'Bộ môn' },
];

function sortOptionLabel(key: SortKey, dir: SortDir): string {
  const label = SORT_FIELDS.find((f) => f.key === key)?.label ?? '';
  if (key === 'due') return `${label}: ${dir === 'asc' ? 'gần nhất trước' : 'lâu nhất trước'}`;
  if (key === 'gate') return `${label}: ${dir === 'asc' ? 'C1 → C9' : 'C9 → C1'}`;
  return `${label}: ${dir === 'asc' ? 'A → Z' : 'Z → A'}`;
}

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'default', label: 'Mặc định (theo loại)' },
  ...SORT_FIELDS.flatMap(({ key }) =>
    (key === 'due' ? (['desc', 'asc'] as SortDir[]) : (['asc', 'desc'] as SortDir[])).map((dir) => ({
      value: `${key}:${dir}`,
      label: sortOptionLabel(key, dir),
    })),
  ),
];

function gateOrder(item: MyTaskItem): number {
  const match = item.gateLabel.match(/^C(\d+)/);
  return match ? Number(match[1]) : 99;
}

function compareTasks(a: MyTaskItem, b: MyTaskItem, key: SortKey, dir: SortDir): number {
  const factor = dir === 'asc' ? 1 : -1;
  const byCode = a.code.localeCompare(b.code, 'vi', { numeric: true });
  switch (key) {
    case 'code':
      return factor * byCode;
    case 'title':
      return factor * a.title.localeCompare(b.title, 'vi', { numeric: true }) || byCode;
    case 'discipline':
      return (
        factor * DISCIPLINE_LABELS[a.discipline].localeCompare(DISCIPLINE_LABELS[b.discipline], 'vi') || byCode
      );
    case 'gate': {
      const orderA = gateOrder(a);
      const orderB = gateOrder(b);
      if (orderA !== orderB) {
        if (orderA === 99) return 1;
        if (orderB === 99) return -1;
        return factor * (orderA - orderB);
      }
      return byCode;
    }
    case 'due':
      return factor * (a.ageDays - b.ageDays) || byCode;
  }
}

function taskBadge(item: MyTaskItem): { status: MyTaskItem['status']; label: string } {
  if (item.category === 'issue') {
    return { status: item.status, label: item.ageDays > 20 ? 'Vấn đề quá hạn' : 'Vấn đề đang mở' };
  }
  if (item.category === 'pending') {
    return { status: 'warn', label: item.categoryLabel };
  }
  return { status: item.status, label: item.categoryLabel };
}

const EMPTY_ITEMS: MyTaskItem[] = [];

export function MyTasksPage({ periodOptions }: MyTasksPageProps) {
  const { params, navigate } = useHashRoute();
  const periods = periodOptions.length > 0 ? periodOptions : FALLBACK_PERIODS;
  const periodId = params.ky && periods.some((p) => p.id === params.ky) ? params.ky : periods[0].id;

  const state = useAsyncData(() => kpiRepository.getMyTasks({ periodId }), [periodId]);
  const [filter, setFilter] = useState<'ALL' | MyTaskCategory>('ALL');
  const [disciplineFilter, setDisciplineFilter] = useState<'ALL' | Discipline>('ALL');
  const [gateFilter, setGateFilter] = useState<'ALL' | GateId>('ALL');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortState>({ key: 'default', dir: 'asc' });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState({ index: 0, size: PAGE_SIZE });
  const tableRef = useRef<HTMLDivElement>(null);
  const [detail, setDetail] = useState<DrilldownPayload | null>(null);

  const items = state.data?.items ?? EMPTY_ITEMS;
  const normalizedQuery = norm(query.trim());

  const scoped = useMemo(
    () =>
      items.filter(
        (item) =>
          (disciplineFilter === 'ALL' || item.discipline === disciplineFilter) &&
          (gateFilter === 'ALL' || item.gate === gateFilter) &&
          (!normalizedQuery || taskSearchText(item).includes(normalizedQuery)),
      ),
    [items, disciplineFilter, gateFilter, normalizedQuery],
  );

  const counts = useMemo<Record<'ALL' | MyTaskCategory, number>>(
    () => ({
      ALL: scoped.length,
      overdue: scoped.filter((item) => item.category === 'overdue').length,
      pending: scoped.filter((item) => item.category === 'pending').length,
      returned: scoped.filter((item) => item.category === 'returned').length,
      issue: scoped.filter((item) => item.category === 'issue').length,
    }),
    [scoped],
  );

  const rows = useMemo(() => {
    const filtered = filter === 'ALL' ? scoped : scoped.filter((item) => item.category === filter);
    if (sort.key === 'default') return filtered;
    return filtered.slice().sort((a, b) => compareTasks(a, b, sort.key as SortKey, sort.dir));
  }, [scoped, filter, sort]);

  const pageSize = page.size;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const pageIndex = Math.min(Math.max(0, page.index), totalPages - 1);
  const visibleRows = rows.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize);
  const rangeStart = rows.length === 0 ? 0 : pageIndex * pageSize + 1;
  const rangeEnd = Math.min(rows.length, (pageIndex + 1) * pageSize);

  const goToPage = (index: number) => {
    setPage((prev) => ({ ...prev, index }));
    const el = tableRef.current;
    if (el) {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
    }
  };

  const resetPage = () => setPage((prev) => ({ ...prev, index: 0 }));

  const setPeriod = (value: string) => {
    resetPage();
    navigate('cong-viec-cua-toi', { ky: value });
  };

  const view = state.data;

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

  const issueOver20 = view.items.filter((i) => i.category === 'issue' && i.status === 'danger').length;
  const pendingAges = view.items.filter((i) => i.category === 'pending').map((i) => i.ageDays);
  const pendingMedian = median(pendingAges) ?? 0;
  const activeFilterCount =
    (disciplineFilter !== 'ALL' ? 1 : 0) + (gateFilter !== 'ALL' ? 1 : 0) + (sort.key !== 'default' ? 1 : 0);
  const gateOptions: { value: 'ALL' | GateId; label: string }[] = [
    { value: 'ALL', label: 'Tất cả cổng' },
    ...GATES.filter((gate) => gate.id === gateFilter || view.items.some((item) => item.gate === gate.id)).map(
      (gate) => ({ value: gate.id, label: `${gate.id} · ${gate.name}` }),
    ),
  ];
  const hasFilter =
    filter !== 'ALL' || disciplineFilter !== 'ALL' || gateFilter !== 'ALL' || query.trim() !== '';
  const sortValue = sort.key === 'default' ? 'default' : `${sort.key}:${sort.dir}`;

  const resetFilters = () => {
    setFilter('ALL');
    setDisciplineFilter('ALL');
    setGateFilter('ALL');
    setQuery('');
    resetPage();
  };

  const toggleSort = (key: SortKey) => {
    resetPage();
    setSort((prev) => {
      if (prev.key !== key) {
        const field = SORT_FIELDS.find((f) => f.key === key);
        return { key, dir: field?.descFirst ? 'desc' : 'asc' };
      }
      return { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' };
    });
  };

  const onSortSelect = (value: string) => {
    resetPage();
    if (value === 'default') {
      setSort({ key: 'default', dir: 'asc' });
      return;
    }
    const [key, dir] = value.split(':') as [SortKey, SortDir];
    setSort({ key, dir });
  };

  const sortTh = (key: SortKey, label: string) => {
    const active = sort.key === key;
    const ariaSort = active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none';
    const sortLabel = key === 'due' ? 'Thời gian xử lý' : label;
    return (
      <th scope="col" aria-sort={ariaSort}>
        <button
          type="button"
          className={`th-sort${active ? ' is-active' : ''}`}
          onClick={() => toggleSort(key)}
          title={`Sắp xếp theo ${sortLabel}`}
        >
          {label}
          <Icon
            name={active && sort.dir === 'desc' ? 'arrowDown' : 'arrowUp'}
            size={13}
            className="th-sort__icon"
          />
        </button>
      </th>
    );
  };

  const summaryCards: {
    key: MyTaskCategory;
    label: string;
    value: string;
    sub: string;
    tone?: 'positive' | 'negative';
  }[] = [
    {
      key: 'overdue',
      label: 'Quá hạn',
      value: fmtInt(view.summary.overdue),
      sub: 'Việc được giao đã quá hạn xử lý',
      tone: view.summary.overdue > 0 ? 'negative' : 'positive',
    },
    {
      key: 'pending',
      label: 'Chờ tôi xử lý',
      value: fmtInt(view.summary.pending),
      sub: `Trung vị ${fmtNum(pendingMedian, 0, 1)} ngày tại cổng`,
    },
    {
      key: 'returned',
      label: 'Bị trả lại',
      value: fmtInt(view.summary.returned),
      sub: `Bộ môn ${view.user.disciplineLabel} · 4 tuần`,
    },
    {
      key: 'issue',
      label: 'Vấn đề được giao',
      value: fmtInt(view.summary.issue),
      sub: `${issueOver20} vấn đề > 20 ngày`,
      tone: issueOver20 > 0 ? 'negative' : undefined,
    },
  ];

  return (
    <div className="page">
      <header className="masthead">
        <div className="masthead__main">
          <nav className="breadcrumb" aria-label="Vị trí trang">
            <a href="#/du-an">TEDI CDE</a>
            <span className="breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="breadcrumb__current">Công việc của tôi</span>
          </nav>
          <div className="title-row">
            <h1 className="page-title">Công việc của tôi</h1>
            <span
              className="chip chip--scope"
              title={`Vai trò minh họa theo mã vị trí ${view.user.roleCode}`}
            >
              {view.user.roleLabel} · {view.user.unit}
            </span>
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

      <section className="stat-strip" aria-label="Tóm tắt việc của tôi">
        {summaryCards.map((card) => (
          <button
            key={card.key}
            type="button"
            className="stat"
            onClick={() => setDetail(view.drill[card.key])}
            aria-label={`${card.label}: ${card.value}. ${card.sub}. Bấm để xem danh sách`}
          >
            <span className="stat__label">{card.label}</span>
            <span className="stat__value tabular">{card.value}</span>
            <span className={`stat__sub${card.tone ? ` stat__sub--${card.tone}` : ''}`}>{card.sub}</span>
            <span className="stat__go" aria-hidden="true">
              <Icon name="arrowRight" size={15} />
            </span>
          </button>
        ))}
      </section>

      <Panel
        flush
        className="panel--tasks"
        title="Hàng đợi việc cần xử lý"
        actions={
          <span className="panel__aside tabular" aria-live="polite">
            {rows.length === view.items.length ? `${rows.length} việc` : `${rows.length} / ${view.items.length} việc`}
          </span>
        }
      >
        <div className="task-controls">
          <div className="filter-bar" role="group" aria-label="Lọc theo loại việc">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                className={`filter-chip${filter === f.value ? ' is-active' : ''}`}
                aria-pressed={filter === f.value}
                disabled={counts[f.value] === 0 && filter !== f.value}
                onClick={() => {
                  setFilter(f.value);
                  resetPage();
                }}
              >
                {f.label}
                <span className="filter-chip__count tabular">{counts[f.value]}</span>
              </button>
            ))}
          </div>
          <div className="task-filters">
            <label className="search task-search" htmlFor="task-search">
              <span className="visually-hidden">Tìm nhanh theo mã, nội dung, bộ môn, cổng</span>
              <Icon name="search" size={15} className="search__icon" />
              <input
                id="task-search"
                type="search"
                className="search__input"
                placeholder="Tìm nhanh mã, nội dung…"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  resetPage();
                }}
              />
            </label>
            <button
              type="button"
              className="btn btn--sm task-filter-toggle"
              aria-expanded={filtersOpen}
              aria-controls="task-filter-panel"
              onClick={() => setFiltersOpen((open) => !open)}
            >
              <Icon name="filter" size={15} />
              Bộ lọc
              {activeFilterCount > 0 ? (
                <span className="task-filter-toggle__count tabular">{activeFilterCount}</span>
              ) : null}
            </button>
            <div
              id="task-filter-panel"
              className={`task-filter-panel${filtersOpen ? ' is-open' : ''}`}
            >
              <SelectField
                label="Bộ môn"
                value={disciplineFilter}
                options={DISCIPLINE_OPTIONS}
                onChange={(value) => {
                  setDisciplineFilter(value as 'ALL' | Discipline);
                  resetPage();
                }}
              />
              <SelectField
                label="Cổng kiểm soát"
                value={gateFilter}
                options={gateOptions}
                onChange={(value) => {
                  setGateFilter(value as 'ALL' | GateId);
                  resetPage();
                }}
              />
              <div className="task-sort-field">
                <SelectField label="Sắp xếp" value={sortValue} options={SORT_OPTIONS} onChange={onSortSelect} />
              </div>
              <SelectField
                label="Số dòng mỗi trang"
                value={String(pageSize)}
                options={PAGE_SIZE_OPTIONS}
                onChange={(value) => setPage({ index: 0, size: Number(value) })}
              />
              <button type="button" className="btn btn--sm task-filters__reset" onClick={resetFilters} disabled={!hasFilter}>
                Đặt lại lọc
              </button>
            </div>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="task-empty">
            <span>Không có việc nào phù hợp từ khóa và bộ lọc hiện tại.</span>
            {hasFilter ? (
              <button type="button" className="btn btn--sm" onClick={resetFilters}>
                Đặt lại lọc
              </button>
            ) : null}
          </div>
        ) : (
          <div className="table-wrap stack-wrap" ref={tableRef}>
            <table className="data-table stack-table">
              <thead>
                <tr>
                  {sortTh('code', 'Mã')}
                  {sortTh('title', 'Nội dung')}
                  {sortTh('gate', 'Cổng')}
                  {sortTh('discipline', 'Bộ môn')}
                  {sortTh('due', 'Thời gian xử lý')}
                  <th scope="col">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((item) => {
                  const badge = taskBadge(item);
                  return (
                    <tr key={item.id} className="is-clickable" onClick={() => setDetail(item.detail)}>
                      <td data-label="Mã">
                        <button
                          type="button"
                          className="cell-link"
                          onClick={(event) => {
                            event.stopPropagation();
                            setDetail(item.detail);
                          }}
                        >
                          {item.code}
                        </button>
                      </td>
                      <td data-label="Nội dung">{item.title}</td>
                      <td data-label="Cổng">{item.gateLabel}</td>
                      <td data-label="Bộ môn">{DISCIPLINE_LABELS[item.discipline]}</td>
                      <td data-label="Thời gian xử lý" className="tabular">
                        {item.dueLabel}
                      </td>
                      <td data-label="Trạng thái">
                        <StatusBadge status={badge.status} label={badge.label} small />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {rows.length > 0 ? (
          <div className="pager">
            <span className="pager__count tabular">
              Hiển thị {rangeStart} đến {rangeEnd} / {rows.length} việc
            </span>
            <div className="pager__nav">
              <button
                type="button"
                className="btn btn--sm"
                disabled={pageIndex === 0}
                onClick={() => goToPage(pageIndex - 1)}
                aria-label="Trang trước"
              >
                <Icon name="arrowLeft" size={14} />
                Trước
              </button>
              <span className="pager__status tabular" aria-live="polite">
                Trang {pageIndex + 1} / {totalPages}
              </span>
              <button
                type="button"
                className="btn btn--sm"
                disabled={pageIndex >= totalPages - 1}
                onClick={() => goToPage(pageIndex + 1)}
                aria-label="Trang sau"
              >
                Sau
                <Icon name="arrowRight" size={14} />
              </button>
            </div>
          </div>
        ) : null}
      </Panel>

      <p className="page-note">
        Vai trò minh họa: {view.user.roleLabel} ({view.user.roleCode}) · {view.user.unit} · Bộ môn{' '}
        {view.user.disciplineLabel}. Công việc theo người chỉ hiển thị cho chính vị trí này và quản lý trực tiếp.
      </p>

      <DrilldownDrawer key={detail?.key ?? 'closed'} payload={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
