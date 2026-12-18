import { useMemo, useState, type ReactNode } from 'react';
import { ScurveChart } from '../charts/ScurveChart';
import { TrendsPanel } from '../charts/TrendsPanel';
import { DrilldownDrawer } from '../dashboard/DrilldownDrawer';
import { GateFlowPanel } from '../dashboard/GateFlowPanel';
import { ReturnReasonPanel } from '../dashboard/ReturnReasonPanel';
import { Icon } from '../Icons';
import { Panel } from '../ui/Panel';
import { RefreshStamp } from '../ui/RefreshStamp';
import { SelectField } from '../ui/SelectField';
import { StatusBadge } from '../ui/StatusBadge';
import { fmtDate, fmtInt, fmtNum, fmtPct } from '../../domain/evaluate';
import { buildRoleTrends } from '../../domain/trends';
import { roleScopeLevel, type RoleScopeLevel } from '../../domain/roleScope';
import { KPI_DEFINITIONS } from '../../domain/kpiDefinitions';
import { POSITION_GROUP_BY_ID, ROLE_DASHBOARD_BY_ID, positionLabel } from '../../domain/roles';
import type {
  DrilldownPayload,
  ExecutiveDashboardView,
  KpiId,
  ModelQualityView,
  DemoUser,
  PeriodOption,
  PositionRoleView,
  ProjectDashboardView,
  RoleDrillRef,
  RolePanelBody,
  RolePanelSpec,
  RoleVisualId,
} from '../../domain/types';

interface RoleDashboardProps {
  roleView: PositionRoleView;
  project: ProjectDashboardView;
  exec: ExecutiveDashboardView;
  quality: ModelQualityView;
  user: DemoUser | null;
  onChangeName: () => void;
  periodId: string;
  periods: PeriodOption[];
  updatedAt: string;
  refreshing: boolean;
  onRefresh: () => void;
  onPeriodChange: (periodId: string) => void;
  onChangeRole: () => void;
}

const SCOPE_LEVEL_LABEL: Record<RoleScopeLevel, string> = {
  'toan-tct': 'Phạm vi: Toàn Tổng công ty',
  'du-an': 'Phạm vi: Dự án',
  'bo-mon': 'Phạm vi: Bộ môn',
  'don-vi': 'Phạm vi: Đơn vị',
  'ca-nhan': 'Phạm vi: Cá nhân',
  'goi-ngoai': 'Phạm vi: Gói ngoài',
};

const SCOPE_LEVEL_GUIDE: Record<RoleScopeLevel, string> = {
  'toan-tct': 'Nhìn toàn bộ hồ sơ, dự án và chỉ số của Tổng công ty.',
  'du-an': 'Chỉ xem dữ liệu thuộc dự án được phân công.',
  'bo-mon': 'Chỉ xem bản ghi thuộc bộ môn được phân công.',
  'don-vi': 'Chỉ xem hồ sơ và phần việc của đơn vị sản xuất.',
  'ca-nhan': 'Chỉ xem việc, hồ sơ bị trả lại, vấn đề và mô hình được giao.',
  'goi-ngoai': 'Chỉ xem hồ sơ trong gói hoặc tài khoản ngoài được chỉ định.',
};

function dashboardHref(
  dashboard: { route?: string; routeParams?: Record<string, string> },
  periodId: string,
): string | undefined {
  if (!dashboard.route) return undefined;
  const params = new URLSearchParams({ ky: periodId, ...(dashboard.routeParams ?? {}) });
  return `#/${dashboard.route}?${params.toString()}`;
}

function resolveDrill(
  ref: RoleDrillRef,
  roleView: PositionRoleView,
  project: ProjectDashboardView,
  quality: ModelQualityView,
  exec: ExecutiveDashboardView,
): DrilldownPayload | undefined {
  if (ref.scope === 'role') return roleView.drill[ref.category];
  if (ref.scope === 'project') return project.drill[ref.key];
  if (ref.scope === 'quality') return quality.drill[ref.key];
  return exec.drill[ref.key];
}

export function RoleDashboard({
  roleView,
  project,
  exec,
  quality,
  user: activeUser,
  onChangeName,
  periodId,
  periods,
  updatedAt,
  refreshing,
  onRefresh,
  onPeriodChange,
  onChangeRole,
}: RoleDashboardProps) {
  const { role, workspace } = roleView;
  const group = POSITION_GROUP_BY_ID[role.group];
  const scopeLevel = roleScopeLevel(role);
  const dashboards = role.dashboards
    .map((id) => ROLE_DASHBOARD_BY_ID[id])
    .filter((item): item is (typeof ROLE_DASHBOARD_BY_ID)[keyof typeof ROLE_DASHBOARD_BY_ID] => Boolean(item))
    .filter((item) => {
      if (scopeLevel === 'toan-tct') return true;
      if (scopeLevel === 'du-an') return item.route !== 'tong-cong-ty';
      if (scopeLevel === 'ca-nhan') return item.id === 'ca-nhan';
      return false;
    });
  const trends = useMemo(() => buildRoleTrends(project, quality), [project, quality]);
  const [functionId, setFunctionId] = useState(workspace.functions[0]?.id ?? '');
  const activeFunction = workspace.functions.find((item) => item.id === functionId) ?? workspace.functions[0];
  const [detail, setDetail] = useState<DrilldownPayload | null>(null);
  const open = (payload: DrilldownPayload | null | undefined) => {
    if (payload) setDetail(payload);
  };

  const openRef = (ref: RoleDrillRef) => {
    open(resolveDrill(ref, roleView, project, quality, exec));
  };

  const maxQueue = Math.max(1, ...exec.centerQueue.map((item) => item.count));
  const totalQueue = exec.centerQueue.reduce((sum, item) => sum + item.count, 0);

  const renderPanelBody = (spec: RolePanelSpec): ReactNode => {
    const body: RolePanelBody = spec.body;
    if (body.kind === 'list') {
      const limit = body.limit ?? 5;
      if (body.items.length === 0) {
        return <p className="empty-inline">{body.emptyText}</p>;
      }
      const visible = body.items.slice(0, limit);
      const more = body.items.length - visible.length;
      return (
        <>
          <div className="role-feed">
            {visible.map((item) => {
              const ref = item.drill ?? spec.action?.drill;
              const itemDrill = ref ? resolveDrill(ref, roleView, project, quality, exec) : undefined;
              const content = (
                <>
                  <span className="role-feed__main">
                    <span className="role-feed__title">{item.title}</span>
                    <span className="role-feed__meta">{item.meta}</span>
                  </span>
                  <span className="role-feed__side">
                    {item.status ? (
                      <StatusBadge status={item.tone ?? 'neutral'} label={item.status} small />
                    ) : null}
                    {item.side ? <span className="role-feed__age tabular">{item.side}</span> : null}
                  </span>
                </>
              );
              return itemDrill ? (
                <button
                  key={item.id}
                  type="button"
                  className="role-feed__item"
                  onClick={() => open(itemDrill)}
                >
                  {content}
                </button>
              ) : (
                <div key={item.id} className="role-feed__item role-feed__item--static">
                  {content}
                </div>
              );
            })}
          </div>
          {more > 0 ? (
            <p className="role-feed__more">
              {body.moreText ?? `Còn ${fmtInt(more)} bản ghi khác trong danh sách đầy đủ.`}
            </p>
          ) : null}
        </>
      );
    }

    if (body.kind === 'bars') {
      if (body.items.length === 0) {
        return <p className="empty-inline">Chưa có dữ liệu cho kỳ này.</p>;
      }
      const max = Math.max(1, ...body.items.map((item) => item.value));
      return (
        <>
          <div className="bar-list">
            {body.items.map((item) => {
              const itemDrill = item.drill ? resolveDrill(item.drill, roleView, project, quality, exec) : undefined;
              const inner = (
                <>
                  <span className="h-bar-row__label">
                    <span className="role-bar__name">{item.label}</span>
                    {item.sub ? <span className="role-bar__sub">{item.sub}</span> : null}
                  </span>
                  <span className="h-bar-row__track" aria-hidden="true">
                    <span
                      className="h-bar-row__fill"
                      style={{ width: `${Math.max(4, (item.value / max) * 100)}%` }}
                    />
                  </span>
                  <span className="h-bar-row__value tabular">{fmtNum(item.value, 0, 0)}</span>
                </>
              );
              return itemDrill ? (
                <button
                  key={item.label}
                  type="button"
                  className="h-bar-row"
                  onClick={() => open(itemDrill)}
                >
                  {inner}
                </button>
              ) : (
                <div key={item.label} className="h-bar-row h-bar-row--static">
                  {inner}
                </div>
              );
            })}
          </div>
          {body.totalLabel && body.totalValue ? (
            <p className="bar-total">
              <span>{body.totalLabel}</span>
              <strong className="tabular">{body.totalValue}</strong>
            </p>
          ) : null}
        </>
      );
    }

    if (body.kind === 'table') {
      if (body.rows.length === 0) {
        return <p className="empty-inline">{body.emptyText ?? 'Chưa có dữ liệu cho kỳ này.'}</p>;
      }
      return (
        <div className="table-wrap">
          <table className="data-table role-table">
            <thead>
              <tr>
                {body.columns.map((column, index) => (
                  <th
                    key={column}
                    scope="col"
                    className={`align-${body.align?.[index] ?? 'left'}`}
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.rows.map((row) => (
                <tr key={row.id}>
                  {row.cells.map((cell, index) => (
                    <td key={`${row.id}-${index}`} className={`align-${body.align?.[index] ?? 'left'} tabular`}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    if (body.kind === 'timeline') {
      if (body.items.length === 0) {
        return <p className="empty-inline">{body.emptyText}</p>;
      }
      return (
        <div className="role-timeline">
          {body.items.map((item) => {
            const itemDrill = item.drill ? resolveDrill(item.drill, roleView, project, quality, exec) : undefined;
            const content = (
              <>
                <span className="role-timeline__date tabular">{fmtDate(item.date)}</span>
                <span className="role-timeline__dot" aria-hidden="true" />
                <span className="role-timeline__main">
                  <span className="role-timeline__title">{item.title}</span>
                  {item.meta ? <span className="role-timeline__meta">{item.meta}</span> : null}
                </span>
                {item.status ? (
                  <StatusBadge status={item.tone ?? 'neutral'} label={item.status} small />
                ) : null}
              </>
            );
            return itemDrill ? (
              <button
                key={item.id}
                type="button"
                className="role-timeline__item"
                onClick={() => open(itemDrill)}
              >
                {content}
              </button>
            ) : (
              <div key={item.id} className="role-timeline__item role-timeline__item--static">
                {content}
              </div>
            );
          })}
        </div>
      );
    }

    if (body.kind === 'steps') {
      const stateLabel = { done: 'Hoàn tất', active: 'Đang xử lý', todo: 'Chờ làm' } as const;
      return (
        <ol className="role-steps">
          {body.items.map((item, index) => (
            <li key={item.id} className={`role-steps__item role-steps__item--${item.state}`}>
              <span className="role-steps__marker" aria-hidden="true">
                {item.state === 'done' ? <Icon name="check" size={14} /> : String(index + 1).padStart(2, '0')}
              </span>
              <span className="role-steps__main">
                <span className="role-steps__label">{item.label}</span>
                {item.meta ? <span className="role-steps__meta">{item.meta}</span> : null}
              </span>
              <span className="role-steps__state">{stateLabel[item.state]}</span>
            </li>
          ))}
        </ol>
      );
    }

    if (body.kind === 'matrix') {
      return (
        <>
          <div className="table-wrap">
            <table className="data-table role-matrix">
              <thead>
                <tr>
                  <th scope="col">Bộ môn</th>
                  {body.columns.map((column) => (
                    <th key={column} scope="col" className="align-center">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {body.rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.label}</th>
                    {row.cells.map((cell, columnIndex) => {
                      const cellDrill = cell.drill
                        ? resolveDrill(cell.drill, roleView, project, quality, exec)
                        : undefined;
                      const inner = (
                        <span className={`role-matrix__cell role-matrix__cell--${cell.tone ?? 'neutral'} tabular`}>
                          {cell.value}
                        </span>
                      );
                      return (
                        <td key={`${row.id}-${columnIndex}`} className="align-center">
                          {cellDrill ? (
                            <button
                              type="button"
                              className="role-matrix__btn"
                              onClick={() => open(cellDrill)}
                              aria-label={`${row.label} × ${body.columns[columnIndex]}: ${cell.value}. Bấm để xem bản ghi gốc`}
                            >
                              {inner}
                            </button>
                          ) : (
                            inner
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {body.totalLabel && body.totalValue ? (
            <p className="bar-total">
              <span>{body.totalLabel}</span>
              <strong className="tabular">{body.totalValue}</strong>
            </p>
          ) : null}
        </>
      );
    }

    return (
      <ul className="role-checks">
        {body.items.map((item) => (
          <li key={item.label}>
            <Icon name="check" size={15} />
            <span className="role-checks__main">
              <span className="role-checks__label">{item.label}</span>
              {item.sub ? <span className="role-checks__sub">{item.sub}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    );
  };

  const renderVisual = (visual: RoleVisualId): ReactNode => {
    switch (visual) {
      case 'trends':
        return (
          <Panel
            className="role-panel"
            title="Xu hướng vận hành 8 tuần"
            actions={
              <a className="cell-link" href={`#/du-an?ky=${periodId}`}>
                Mở dashboard dự án
              </a>
            }
          >
            <TrendsPanel trends={trends} />
          </Panel>
        );
      case 'scurve':
        return (
          <Panel
            className="role-panel"
            title="Tiến độ giao nộp theo MIDP"
            actions={
              <a className="cell-link" href={`#/du-an?ky=${periodId}`}>
                Mở dashboard dự án
              </a>
            }
          >
            <ScurveChart midp={project.midp} forecast={project.forecast} />
          </Panel>
        );
      case 'returns':
        return (
          <ReturnReasonPanel
            className="role-panel"
            rows={project.returns.rows}
            total={project.returns.total}
            weeksLabel={project.returns.weeksLabel}
            onOpen={(key) => open(project.drill[key])}
          />
        );
      case 'gates':
        return (
          <GateFlowPanel
            className="role-panel"
            buckets={project.gateQueue}
            onOpen={(key) => open(project.drill[key])}
          />
        );
      case 'queue':
        return (
          <Panel className="role-panel panel--queue" title="Hồ sơ đang chờ duyệt theo trung tâm">
            <div className="bar-list">
              {exec.centerQueue.map((item) => (
                <button
                  key={item.center}
                  type="button"
                  className="h-bar-row"
                  onClick={() => open(exec.drill[`center:${item.center}`])}
                >
                  <span className="h-bar-row__label">{item.center}</span>
                  <span className="h-bar-row__track" aria-hidden="true">
                    <span
                      className="h-bar-row__fill"
                      style={{ width: `${Math.max(4, (item.count / maxQueue) * 100)}%` }}
                    />
                  </span>
                  <span className="h-bar-row__value">{fmtInt(item.count)}</span>
                </button>
              ))}
            </div>
            <p className="bar-total">
              <span>Tổng cộng</span>
              <strong className="tabular">{fmtInt(totalQueue)} hồ sơ</strong>
            </p>
          </Panel>
        );
      case 'matrix':
        return (
          <Panel flush className="role-panel matrix-panel" title="Ma trận chỉ số theo dự án">
            <div className="table-wrap">
              <table className="data-table matrix-table">
                <thead>
                  <tr>
                    <th scope="col" className="matrix-th-project">
                      Dự án / Trung tâm
                    </th>
                    {KPI_DEFINITIONS.map((def) => (
                      <th key={def.id} scope="col" className="align-center matrix-th" title={def.name}>
                        <span className="matrix-th__code">{def.code}</span>
                        <span className="matrix-th__name">{def.shortName}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {exec.rows.map((row) => (
                    <tr key={row.id}>
                      <td className="matrix-project">
                        <span className="matrix-project__name">{row.name}</span>
                        <span className="matrix-project__center">{row.center}</span>
                      </td>
                      {KPI_DEFINITIONS.map((def) => {
                        const cell = row.cells[def.id as KpiId];
                        const content = cell.value === null ? 'Chưa có IFC' : cell.display;
                        const clickable = row.isSample && cell.value !== null;
                        const stateText =
                          cell.value === null ? null : cell.status === 'neutral' ? 'Đo nền' : cell.statusLabel;
                        return (
                          <td key={def.id} className={`matrix-cell align-center matrix-cell--${cell.status}`}>
                            {clickable ? (
                              <button
                                type="button"
                                className="matrix-cell__link"
                                onClick={() => open(project.drill[def.id])}
                              >
                                <span className="matrix-cell__val tabular">{content}</span>
                                {stateText ? <span className="matrix-cell__state">{stateText}</span> : null}
                              </button>
                            ) : (
                              <span className="matrix-cell__static">
                                <span className="matrix-cell__val tabular">{content}</span>
                                {stateText ? <span className="matrix-cell__state">{stateText}</span> : null}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        );
      case 'quality':
        return (
          <Panel
            className="role-panel"
            title="Chất lượng mô hình"
            actions={
              <a className="cell-link" href={`#/chat-luong-mo-hinh?ky=${periodId}`}>
                Mở Chất lượng mô hình
              </a>
            }
          >
            <div className="role-mini-stats role-mini-stats--3">
              <button type="button" className="role-mini-stat" onClick={() => open(quality.drill.naming)}>
                <span className="role-mini-stat__label">Đặt tên, siêu dữ liệu</span>
                <span className="role-mini-stat__value tabular">{fmtPct(quality.naming.rate)}</span>
                <span className="role-mini-stat__sub">
                  {fmtInt(quality.naming.passed)} / {fmtInt(quality.naming.total)} đạt
                </span>
              </button>
              <button type="button" className="role-mini-stat" onClick={() => open(quality.drill.ifc)}>
                <span className="role-mini-stat__label">IFC đạt quy tắc</span>
                <span className="role-mini-stat__value tabular">{fmtPct(quality.ifc.rate)}</span>
                <span className="role-mini-stat__sub">
                  {fmtInt(quality.ifc.passed)} / {fmtInt(quality.ifc.total)} mô hình
                </span>
              </button>
              <button type="button" className="role-mini-stat" onClick={() => open(quality.drill.failed_ifc)}>
                <span className="role-mini-stat__label">Lỗi chặn / 1.000 đối tượng</span>
                <span className="role-mini-stat__value tabular">
                  {quality.ifc.errorsPer1k === null ? '—' : fmtNum(quality.ifc.errorsPer1k, 1, 1)}
                </span>
                <span className="role-mini-stat__sub">
                  {fmtInt(quality.ifc.blockingErrors)} lỗi / {fmtInt(quality.ifc.objects)} đối tượng
                </span>
              </button>
            </div>
            <div className="role-quality-list">
              {quality.byDiscipline.map((row) => (
                <div key={row.discipline} className="role-quality-row">
                  <span className="role-quality-row__label">{row.label}</span>
                  <span className="role-quality-row__value tabular">
                    Naming {fmtPct(row.namingRate)} · IFC {fmtPct(row.ifcRate)}
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        );
      case 'rules':
        return (
          <Panel
            className="role-panel"
            title="Bộ quy tắc IFC"
            actions={
              <button type="button" className="cell-link" onClick={() => open(quality.drill.failed_ifc)}>
                Xem file lỗi
              </button>
            }
          >
            <div className="role-rules">
              {quality.rules.map((rule) => (
                <button
                  key={`${rule.ruleSet}-${rule.ruleVersion}`}
                  type="button"
                  className="role-rule"
                  onClick={() => open(quality.drill.failed_ifc)}
                >
                  <span className="role-rule__main">
                    <span className="role-rule__name">
                      {rule.ruleSet} · {rule.ruleVersion}
                    </span>
                    <span className="role-rule__meta">
                      {fmtInt(rule.files)} tệp, {fmtInt(rule.passed)} đạt, {fmtInt(rule.failed)} lỗi
                    </span>
                  </span>
                  <StatusBadge status={rule.status} label={rule.statusLabel} small />
                </button>
              ))}
            </div>
          </Panel>
        );
    }
  };

  return (
    <div className="page page--role-dashboard" data-role={role.code} data-scope={scopeLevel}>
      <header className="masthead">
        <div className="masthead__main">
          <nav className="breadcrumb" aria-label="Vị trí trang">
            <a href="#/vi-tri">TEDI CDE</a>
            <span className="breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <a href="#/vi-tri">Chọn vai trò</a>
            <span className="breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="breadcrumb__current">{role.name}</span>
          </nav>
          <div className="title-row">
            <h1 className="page-title">{role.name}</h1>
            <span className="chip chip--scope">{role.code}</span>
            <span className="chip">{group?.label ?? role.group}</span>
            <span className="chip chip--scope-level" title={`Phạm vi dữ liệu: ${role.scope}`}>
              {SCOPE_LEVEL_LABEL[scopeLevel]}
            </span>
          </div>
        </div>
        <div className="masthead__controls">
          <RefreshStamp updatedAt={updatedAt} refreshing={refreshing} onRefresh={onRefresh} />
          <SelectField
            label="Kỳ báo cáo"
            value={periodId}
            options={periods.map((period) => ({ value: period.id, label: period.label }))}
            onChange={onPeriodChange}
          />
          <button
            type="button"
            className="btn masthead__action"
            onClick={onChangeRole}
            aria-label="Đổi vai trò"
          >
            <Icon name="roles" size={16} />
            <span className="masthead__action-label">Đổi vai trò</span>
          </button>
        </div>
      </header>

      {activeUser ? (
        <section className="role-users" aria-label="Người dùng đang xem">
          <span className="role-users__label">Người dùng</span>
          <div className="role-users__list" role="group" aria-label="Hồ sơ người dùng">
            <button
              type="button"
              className="role-user is-active"
              aria-pressed="true"
              onClick={onChangeName}
              title="Bấm để đổi họ và tên"
            >
              <span className="role-user__name">{activeUser.name}</span>
              <span className="role-user__unit">{activeUser.unit} · Đổi họ tên</span>
            </button>
          </div>
        </section>
      ) : null}

      <section className="role-scope-bar" aria-label="Phạm vi dữ liệu được xem">
        <span className="role-scope-bar__icon" aria-hidden="true">
          <Icon name="info" size={15} />
        </span>
        <span className="role-scope-bar__text">
          <span className="role-scope-bar__title">Phạm vi dữ liệu: {role.scope}</span>
          <span className="role-scope-bar__hint">{SCOPE_LEVEL_GUIDE[scopeLevel]}</span>
        </span>
      </section>

      <section className="role-metrics" aria-label="Chỉ số trọng tâm của vai trò">
        {workspace.metrics.map((item) => {
          const drill = item.drill ? resolveDrill(item.drill, roleView, project, quality, exec) : undefined;
          const content = (
            <>
              <span className="role-metric__label">{item.label}</span>
              <span className="role-metric__value tabular">
                {item.value}
                {item.unit ? <span className="role-metric__unit">{item.unit}</span> : null}
              </span>
              <span className="role-metric__sub">{item.sub}</span>
            </>
          );
          return drill ? (
            <button
              key={item.key}
              type="button"
              className={`role-metric role-metric--${item.tone ?? 'neutral'}`}
              onClick={() => open(drill)}
              aria-label={`${item.label}: ${item.value}. ${item.sub}. Bấm để xem bản ghi gốc`}
            >
              {content}
              <span className="role-metric__go" aria-hidden="true">
                <Icon name="arrowRight" size={14} />
              </span>
            </button>
          ) : (
            <div
              key={item.key}
              className={`role-metric role-metric--${item.tone ?? 'neutral'} role-metric--static`}
            >
              {content}
            </div>
          );
        })}
      </section>

      <section className="role-functions" aria-label="Chức năng của vai trò">
        <div className="role-functions__tabs" role="tablist" aria-label={`Chức năng theo vai trò ${role.code}`}>
          {workspace.functions.map((tab, index) => {
            const selected = tab.id === activeFunction.id;
            return (
              <button
                key={tab.id}
                id={`role-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`role-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                className={`role-function-tab${selected ? ' is-active' : ''}`}
                onClick={() => setFunctionId(tab.id)}
                onKeyDown={(event) => {
                  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                  event.preventDefault();
                  const offset = event.key === 'ArrowRight' ? 1 : -1;
                  const next = workspace.functions[(index + offset + workspace.functions.length) % workspace.functions.length];
                  setFunctionId(next.id);
                  document.getElementById(`role-tab-${next.id}`)?.focus();
                }}
              >
                <span className="role-function-tab__label">{tab.label}</span>
                {tab.badge ? <span className="role-function-tab__badge tabular">{tab.badge}</span> : null}
              </button>
            );
          })}
        </div>
      </section>

      <div
        className="role-grid"
        role="tabpanel"
        id={`role-panel-${activeFunction.id}`}
        aria-labelledby={`role-tab-${activeFunction.id}`}
      >
        {activeFunction.panels.map((spec) => {
          const action = spec.action;
          return (
            <div key={spec.key} className={`role-block role-block--${spec.span}`} data-panel={spec.key}>
              <Panel
                className="role-panel"
                title={spec.title}
                meta={spec.meta}
                actions={
                  action ? (
                    <button type="button" className="cell-link" onClick={() => openRef(action.drill)}>
                      {action.label}
                    </button>
                  ) : undefined
                }
              >
                {renderPanelBody(spec)}
              </Panel>
            </div>
          );
        })}
        {(activeFunction.visuals ?? []).map((visual) => (
          <div key={visual} className="role-block role-block--full" data-visual={visual}>
            {renderVisual(visual)}
          </div>
        ))}
      </div>

      {dashboards.length > 0 ? (
        <p className="role-links">
          <span className="role-links__label">Dashboard liên quan</span>
          {dashboards.map((dashboard) => {
            const href = dashboardHref(dashboard, periodId);
            return href ? (
              <a key={dashboard.id} className="cell-link" href={href}>
                {dashboard.routeLabel}
                <Icon name="arrowRight" size={13} />
              </a>
            ) : null;
          })}
        </p>
      ) : null}

      <p className="page-note">
        Vai trò {positionLabel(role.code)} · phạm vi {role.scope.toLowerCase()}
        {activeUser ? ` · hồ sơ ${activeUser.name} (${activeUser.unit})` : ''}. Mọi con số trên dashboard lấy từ bản
        ghi gốc kỳ {project.periodLabel}; bấm thẻ hoặc dòng để mở danh sách chi tiết khớp 100% (UAT-12).
      </p>

      <DrilldownDrawer key={detail?.key ?? 'closed'} payload={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
