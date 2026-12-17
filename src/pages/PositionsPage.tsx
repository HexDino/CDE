import { useMemo, useRef, useState } from 'react';
import { useHashRoute } from '../app/useHashRoute';
import { DrilldownDrawer } from '../components/dashboard/DrilldownDrawer';
import { Icon } from '../components/Icons';
import { Panel } from '../components/ui/Panel';
import { RefreshStamp } from '../components/ui/RefreshStamp';
import { SelectField } from '../components/ui/SelectField';
import { DashboardSkeleton, ErrorState } from '../components/ui/States';
import { kpiRepository } from '../data/repository';
import { fmtInt } from '../domain/evaluate';
import {
  POSITION_BY_CODE,
  POSITION_GROUPS,
  POSITION_GROUP_BY_ID,
  POSITION_ROLES,
  ROLE_DASHBOARDS,
  ROLE_DASHBOARD_BY_ID,
} from '../domain/roles';
import type {
  DrilldownPayload,
  PeriodOption,
  PositionCategory,
  PositionGroupId,
  PositionRoleView,
  RoleDashboardDef,
} from '../domain/types';
import { useAsyncData } from '../hooks/useAsyncData';
import { downloadPositionsCsv } from '../lib/exportReport';

interface PositionsPageProps {
  periodOptions: PeriodOption[];
}

const FALLBACK_PERIODS: PeriodOption[] = [{ id: '2026-T51', label: 'Tuần 51/2026' }];
const DEFAULT_ROLE = 'KS_TH';

const GROUP_FILTERS: { value: 'ALL' | PositionGroupId; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  ...POSITION_GROUPS.map((group) => ({ value: group.id, label: group.shortLabel })),
];

const CATEGORY_META: { key: PositionCategory; label: string; sub: string }[] = [
  { key: 'overdue', label: 'Việc quá hạn', sub: 'Việc được giao đã quá hạn xử lý' },
  { key: 'pending', label: 'Hồ sơ chờ tại cổng', sub: 'Hồ sơ đang dừng tại cổng kiểm soát' },
  { key: 'issues', label: 'Vấn đề đang mở', sub: 'Vấn đề được giao cho vị trí' },
  { key: 'returns', label: 'Hồ sơ bị trả lại', sub: 'Lượt trả lại trong 4 tuần' },
];

function norm(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function roleSearchText(view: PositionRoleView): string {
  const { role } = view;
  return norm(
    [
      role.code,
      role.name,
      role.scope,
      role.erpRef,
      role.mission,
      POSITION_GROUP_BY_ID[role.group]?.label ?? role.group,
      ...role.dashboards.map((id) => ROLE_DASHBOARD_BY_ID[id]?.label ?? id),
    ].join(' '),
  );
}

function dashboardHref(dashboard: RoleDashboardDef, periodId: string): string | undefined {
  if (!dashboard.route) return undefined;
  const params = new URLSearchParams({ ky: periodId, ...(dashboard.routeParams ?? {}) });
  return `#/${dashboard.route}?${params.toString()}`;
}

function roleCountText(count: number): string {
  return `${fmtInt(count)} vị trí`;
}

export function PositionsPage({ periodOptions }: PositionsPageProps) {
  const { params, navigate } = useHashRoute();
  const periods = periodOptions.length > 0 ? periodOptions : FALLBACK_PERIODS;
  const periodId = params.ky && periods.some((p) => p.id === params.ky) ? params.ky : periods[0].id;
  const activeCode = params.vt && POSITION_BY_CODE[params.vt] ? params.vt : DEFAULT_ROLE;

  const state = useAsyncData(() => kpiRepository.getPositions({ periodId }), [periodId]);
  const [groupFilter, setGroupFilter] = useState<'ALL' | PositionGroupId>('ALL');
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<DrilldownPayload | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  const view = state.data;

  const searched = useMemo(() => {
    if (!view) return [];
    const q = norm(query.trim());
    return view.roles.filter((item) => !q || roleSearchText(item).includes(q));
  }, [view, query]);

  const groupCounts = useMemo<Record<'ALL' | PositionGroupId, number>>(() => {
    const counts: Record<'ALL' | PositionGroupId, number> = {
      ALL: searched.length,
      'he-thong': 0,
      'du-an': 0,
      'don-vi': 0,
      chuong: 0,
      ngoai: 0,
    };
    for (const item of searched) counts[item.role.group] += 1;
    return counts;
  }, [searched]);

  const visibleRoles = useMemo(
    () =>
      groupFilter === 'ALL'
        ? searched
        : searched.filter((item) => item.role.group === groupFilter),
    [searched, groupFilter],
  );

  const selectRole = (code: string) => {
    navigate('vi-tri', { ky: periodId, vt: code });
    const el = detailRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      const narrow = window.matchMedia('(max-width: 960px)').matches;
      if (narrow || rect.top < 0) {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
      }
    }
  };

  const setPeriod = (value: string) => {
    navigate('vi-tri', { ky: value, vt: activeCode });
  };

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

  const activeRole = view.roles.find((item) => item.role.code === activeCode) ?? view.roles[0];
  const role = activeRole.role;
  const group = POSITION_GROUP_BY_ID[role.group];
  const dashboards = role.dashboards
    .map((id) => ROLE_DASHBOARD_BY_ID[id])
    .filter((item): item is RoleDashboardDef => Boolean(item));
  const rolesWithRecords = view.roles.filter((item) =>
    Object.values(item.summary).some((value) => value > 0),
  ).length;
  const stats = [
    {
      label: 'Vị trí công việc',
      value: fmtInt(POSITION_ROLES.length),
      unit: 'vị trí',
      sub: 'Theo tài liệu mô tả hệ thống TEDI CDE',
    },
    {
      label: 'Nhóm vị trí',
      value: fmtInt(POSITION_GROUPS.length),
      unit: 'nhóm',
      sub: 'Hệ thống · dự án · đơn vị · Chương · ngoài ERP',
    },
    {
      label: 'Dashboard theo vai trò',
      value: fmtInt(ROLE_DASHBOARDS.length),
      unit: 'dashboard',
      sub: 'Từ điều hành Tổng công ty đến vận hành hệ thống',
    },
    {
      label: 'Vị trí có bản ghi trong kỳ',
      value: fmtInt(rolesWithRecords),
      unit: `/ ${POSITION_ROLES.length}`,
      sub: `Tính từ bản ghi gốc · ${view.periodLabel}`,
    },
  ];

  const visibleGroups = POSITION_GROUPS.map((item) => ({
    group: item,
    roles: visibleRoles.filter((roleView) => roleView.role.group === item.id),
  })).filter((entry) => entry.roles.length > 0);

  const dashboardsWithRoles = ROLE_DASHBOARDS.map((dashboard) => ({
    dashboard,
    roles: view.roles
      .filter((item) => item.role.dashboards.includes(dashboard.id))
      .map((item) => item.role),
  }));

  return (
    <div className="page">
      <header className="masthead">
        <div className="masthead__main">
          <nav className="breadcrumb" aria-label="Vị trí trang">
            <a href="#/du-an">TEDI CDE</a>
            <span className="breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="breadcrumb__current">Vị trí</span>
          </nav>
          <div className="title-row">
            <h1 className="page-title">Dashboard theo vị trí</h1>
            <span className="chip chip--scope" title="Danh mục mã vị trí theo tài liệu mô tả hệ thống TEDI CDE">
              {POSITION_ROLES.length} vị trí · {ROLE_DASHBOARDS.length} dashboard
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
          <button
            type="button"
            className="btn btn--primary masthead__action"
            onClick={() => downloadPositionsCsv(view)}
            aria-label="Xuất CSV danh mục vị trí"
          >
            <Icon name="download" size={16} />
            <span className="masthead__action-label">Xuất CSV vị trí</span>
          </button>
        </div>
      </header>

      <section className="stat-strip" aria-label="Tổng quan danh mục vị trí">
        {stats.map((card) => (
          <div key={card.label} className="stat stat--static">
            <span className="stat__label">{card.label}</span>
            <span className="stat__value tabular">
              {card.value}
              <span className="stat__unit">{card.unit}</span>
            </span>
            <span className="stat__sub">{card.sub}</span>
          </div>
        ))}
      </section>

      <div className="role-layout">
        <Panel
          flush
          className="role-catalog"
          title="Danh mục 24 vị trí"
          actions={
            <span className="panel__aside tabular" aria-live="polite">
              {visibleRoles.length === POSITION_ROLES.length
                ? roleCountText(visibleRoles.length)
                : `${visibleRoles.length} / ${POSITION_ROLES.length} vị trí`}
            </span>
          }
        >
          <div className="role-catalog__controls">
            <label className="search" htmlFor="role-search">
              <span className="visually-hidden">Tìm mã, tên vị trí, phạm vi</span>
              <Icon name="search" size={15} className="search__icon" />
              <input
                id="role-search"
                type="search"
                className="search__input"
                placeholder="Tìm mã, tên vị trí, phạm vi…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <div className="filter-bar role-filters" role="group" aria-label="Lọc theo nhóm vị trí">
              {GROUP_FILTERS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  className={`filter-chip${groupFilter === filter.value ? ' is-active' : ''}`}
                  aria-pressed={groupFilter === filter.value}
                  disabled={groupCounts[filter.value] === 0 && groupFilter !== filter.value}
                  onClick={() => setGroupFilter(filter.value)}
                >
                  {filter.label}
                  <span className="filter-chip__count tabular">{groupCounts[filter.value]}</span>
                </button>
              ))}
            </div>
          </div>

          {visibleGroups.length === 0 ? (
            <p className="empty-inline">Không có vị trí nào phù hợp từ khóa và nhóm đang chọn.</p>
          ) : (
            <div className="role-catalog__list">
              {visibleGroups.map(({ group: groupDef, roles }) => (
                <section key={groupDef.id} className="role-group" aria-label={groupDef.label}>
                  <h3 className="role-group__title">
                    <span>{groupDef.label}</span>
                    <span className="role-group__count tabular">{roles.length}</span>
                  </h3>
                  <div className="role-group__list">
                    {roles.map((item) => {
                      const isActive = item.role.code === role.code;
                      const primary = ROLE_DASHBOARD_BY_ID[item.role.dashboards[0]];
                      return (
                        <button
                          key={item.role.code}
                          type="button"
                          className={`role-row${isActive ? ' is-active' : ''}`}
                          aria-pressed={isActive}
                          onClick={() => selectRole(item.role.code)}
                          title={`${item.role.code} · ${item.role.name}`}
                        >
                          <span className="role-row__code">{item.role.code}</span>
                          <span className="role-row__body">
                            <span className="role-row__name">{item.role.name}</span>
                            <span className="role-row__meta">
                              {primary ? primary.label : 'Chưa gán dashboard'} · {item.role.scope}
                            </span>
                          </span>
                          <Icon name="chevronRight" size={14} className="role-row__go" />
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </Panel>

        <div ref={detailRef} className="role-detail-wrap">
          <Panel
            className="role-detail"
            title="Hồ sơ vị trí"
            actions={<span className="panel__aside">Mã {role.code}</span>}
          >
            <div className="role-head">
              <span className="role-code" aria-hidden="true">
                {role.code}
              </span>
              <div className="role-head__body">
                <h3 className="role-head__name">{role.name}</h3>
                <p className="role-head__mission">{role.mission}</p>
                <div className="role-head__tags">
                  <span className="chip">{group.label}</span>
                  <span className="chip">{role.scope}</span>
                </div>
              </div>
            </div>

            <dl className="role-meta">
              <div>
                <dt>Nhóm vị trí</dt>
                <dd>
                  {group.label} · {group.description}
                </dd>
              </div>
              <div>
                <dt>Chức danh ERP</dt>
                <dd>{role.erpRef}</dd>
              </div>
              <div>
                <dt>Dashboard được giao</dt>
                <dd className="role-meta__dashboards">
                  {dashboards.map((dashboard) => (
                    <span key={dashboard.id} className="chip chip--scope">
                      {dashboard.label}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>

            <div className="role-links">
              {dashboards.map((dashboard) => {
                const href = dashboardHref(dashboard, periodId);
                if (!href) return null;
                return (
                  <a key={dashboard.id} className="btn btn--sm" href={href} title={`${dashboard.label}: ${dashboard.question}`}>
                    {dashboard.routeLabel ?? `Mở ${dashboard.label}`}
                    <Icon name="arrowRight" size={14} />
                  </a>
                );
              })}
            </div>

            <section className="role-section" aria-label="Phạm vi số liệu trong kỳ">
              <h4 className="role-section__title">Phạm vi số liệu trong kỳ</h4>
              <div className="stat-strip role-stats">
                {CATEGORY_META.map((meta) => {
                  const value = activeRole.summary[meta.key];
                  return (
                    <button
                      key={meta.key}
                      type="button"
                      className="stat"
                      onClick={() => setDetail(activeRole.drill[meta.key])}
                      aria-label={`${meta.label}: ${value}. ${meta.sub}. Bấm để xem bản ghi gốc`}
                    >
                      <span className="stat__label">{meta.label}</span>
                      <span className="stat__value tabular">{fmtInt(value)}</span>
                      <span className="stat__sub">{meta.sub}</span>
                      <span className="stat__go" aria-hidden="true">
                        <Icon name="arrowRight" size={15} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="role-section" aria-label="Quyền và nhiệm vụ">
              <h4 className="role-section__title">Quyền và nhiệm vụ</h4>
              <ul className="role-perms">
                {role.permissions.map((permission) => (
                  <li key={permission}>
                    <Icon name="check" size={15} />
                    <span>{permission}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="role-section" aria-label="Dashboard theo vai trò">
              <h4 className="role-section__title">Dashboard theo vai trò</h4>
              <div className="role-dash-list">
                {dashboards.map((dashboard) => {
                  const href = dashboardHref(dashboard, periodId);
                  return (
                    <article key={dashboard.id} className="role-dash">
                      <div className="role-dash__head">
                        <h5 className="role-dash__label">{dashboard.label}</h5>
                        {href ? (
                          <a className="cell-link role-dash__link" href={href}>
                            Mở
                            <Icon name="arrowRight" size={13} />
                          </a>
                        ) : null}
                      </div>
                      <p className="role-dash__question">{dashboard.question}</p>
                      <p className="role-dash__content">{dashboard.content}</p>
                    </article>
                  );
                })}
              </div>
            </section>
          </Panel>
        </div>
      </div>

      <Panel flush className="role-matrix" title="Ma trận 8 dashboard theo vai trò">
        <div className="role-matrix__grid">
          {dashboardsWithRoles.map(({ dashboard, roles }) => {
            const href = dashboardHref(dashboard, periodId);
            return (
              <article key={dashboard.id} className="role-matrix__item">
                <header className="role-matrix__head">
                  <h3 className="role-matrix__title">{dashboard.label}</h3>
                  <span className="role-matrix__count tabular">{roleCountText(roles.length)}</span>
                </header>
                <p className="role-matrix__question">{dashboard.question}</p>
                <p className="role-matrix__content">{dashboard.content}</p>
                <div className="role-matrix__roles" aria-label={`Vị trí sử dụng ${dashboard.label}`}>
                  {roles.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      className={`role-ref${item.code === role.code ? ' is-active' : ''}`}
                      onClick={() => selectRole(item.code)}
                      title={`${item.code} · ${item.name}`}
                    >
                      {item.code}
                    </button>
                  ))}
                </div>
                {href ? (
                  <a className="cell-link role-matrix__link" href={href}>
                    {dashboard.routeLabel ?? `Mở ${dashboard.label}`}
                    <Icon name="arrowRight" size={13} />
                  </a>
                ) : null}
              </article>
            );
          })}
        </div>
      </Panel>

      <p className="page-note">
        Danh mục 24 mã vị trí theo tài liệu mô tả hệ thống TEDI CDE v1.0.0, đối chiếu bảng role dùng chung
        ERP–CDE (25 role, gồm vai trò Chủ đầu tư ngoài hệ thống). Số liệu từng vị trí được lọc từ bản ghi gốc
        của kỳ {view.periodLabel}; bấm từng thẻ để mở danh sách bản ghi khớp 100%.
      </p>

      <DrilldownDrawer key={detail?.key ?? 'closed'} payload={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
