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
import { compactRoleWorkspace } from '../../domain/roleConsole';
import { buildRoleTrends } from '../../domain/trends';
import { roleScopeLevel } from '../../domain/roleScope';
import { KPI_DEFINITIONS } from '../../domain/kpiDefinitions';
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
  RoleVisualId,
} from '../../domain/types';
import type { RoleConsoleBody, RoleConsolePanel } from '../../domain/roleConsole';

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

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.at(-1)?.[0] ?? '')).toUpperCase();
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

function PanelAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="console-action" onClick={onClick} aria-label={label} title={label}>
      <Icon name="arrowRight" size={16} />
    </button>
  );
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
  const scopeLevel = roleScopeLevel(role);
  const consoleView = useMemo(() => compactRoleWorkspace(role.code, workspace), [role.code, workspace]);
  const trends = useMemo(() => buildRoleTrends(project, quality), [project, quality]);
  const [functionId, setFunctionId] = useState(consoleView.functions[0]?.id ?? '');
  const activeFunction = consoleView.functions.find((item) => item.id === functionId) ?? consoleView.functions[0];
  const [detail, setDetail] = useState<DrilldownPayload | null>(null);

  const open = (payload: DrilldownPayload | null | undefined) => {
    if (payload) setDetail(payload);
  };
  const openRef = (ref: RoleDrillRef) => open(resolveDrill(ref, roleView, project, quality, exec));

  const maxQueue = Math.max(1, ...exec.centerQueue.map((item) => item.count));

  const renderBody = (panel: RoleConsolePanel): ReactNode => {
    const body: RoleConsoleBody = panel.body;

    if (body.kind === 'list') {
      if (body.items.length === 0) return <p className="empty-inline">{body.emptyText}</p>;
      return (
        <div className="console-feed">
          {body.items.map((item) => {
            const ref = item.drill ?? panel.actionDrill;
            const content = (
              <>
                <span className="console-row__main">
                  <span className="console-row__title" title={item.detail}>
                    {item.title}
                  </span>
                </span>
                <span className="console-row__end">
                  {item.badge ? <StatusBadge status={item.tone} label={item.badge} small /> : null}
                  {item.value ? <span className="console-row__value tabular">{item.value}</span> : null}
                  {ref ? <Icon name="chevronDown" size={14} className="console-row__cue" /> : null}
                </span>
              </>
            );
            return ref ? (
              <button key={item.id} type="button" className="console-row" onClick={() => openRef(ref)}>
                {content}
              </button>
            ) : (
              <div key={item.id} className="console-row console-row--static">
                {content}
              </div>
            );
          })}
        </div>
      );
    }

    if (body.kind === 'bars') {
      if (body.items.length === 0) return <p className="empty-inline">Chưa có dữ liệu cho kỳ này.</p>;
      const max = Math.max(1, ...body.items.map((item) => item.value));
      return (
        <ol className="console-bars">
          {body.items.map((item) => {
            const row = (
              <>
                <span className="console-bar__label" title={item.detail}>
                  {item.label}
                </span>
                <span className="console-bar__track" aria-hidden="true">
                  <span
                    className={`console-bar__fill console-bar__fill--${item.tone}`}
                    style={{ width: `${Math.max(3, (item.value / max) * 100)}%` }}
                  />
                </span>
                <span className="console-bar__value tabular">{fmtNum(item.value, 0, 0)}</span>
                {item.drill ? <Icon name="chevronDown" size={14} className="console-bar__cue" /> : null}
              </>
            );
            return (
              <li key={item.id}>
                {item.drill ? (
                  <button type="button" className="console-bar-row" onClick={() => openRef(item.drill!)}>
                    {row}
                  </button>
                ) : (
                  <div className="console-bar-row console-bar-row--static">{row}</div>
                )}
              </li>
            );
          })}
        </ol>
      );
    }

    if (body.kind === 'table') {
      if (body.rows.length === 0) return <p className="empty-inline">{body.emptyText}</p>;
      return (
        <div className="table-wrap">
          <table className="data-table console-table">
            <thead>
              <tr>
                {body.columns.map((column, index) => (
                  <th key={column} scope="col" className={`align-${body.align?.[index] ?? 'left'}`}>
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
      if (body.items.length === 0) return <p className="empty-inline">{body.emptyText}</p>;
      return (
        <ol className="console-timeline">
          {body.items.map((item) => {
            const content = (
              <>
                <time className="console-timeline__date tabular" dateTime={item.date}>
                  {fmtDate(item.date)}
                </time>
                <span className={`console-timeline__dot console-timeline__dot--${item.tone}`} aria-hidden="true" />
                <span className="console-timeline__title" title={item.detail}>
                  {item.title}
                </span>
                {item.badge ? <StatusBadge status={item.tone} label={item.badge} small /> : null}
              </>
            );
            return item.drill ? (
              <li key={item.id}>
                <button type="button" className="console-timeline__item" onClick={() => openRef(item.drill!)}>
                  {content}
                </button>
              </li>
            ) : (
              <li key={item.id} className="console-timeline__item console-timeline__item--static">
                {content}
              </li>
            );
          })}
        </ol>
      );
    }

    if (body.kind === 'steps') {
      return (
        <ol className="console-steps">
          {body.items.map((item, index) => (
            <li key={item.id} className={`console-step console-step--${item.state}`} title={item.detail}>
              <span className="console-step__marker" aria-hidden="true">
                {item.state === 'done' ? <Icon name="check" size={13} /> : String(index + 1).padStart(2, '0')}
              </span>
              <span className="console-step__label">{item.label}</span>
            </li>
          ))}
        </ol>
      );
    }

    if (body.kind === 'checks') {
      return (
        <ul className="console-checks">
          {body.items.map((item) => (
            <li
              key={item.id}
              className={`console-check console-check--${item.tone}`}
              title={item.detail ?? item.label}
            >
              <Icon name="check" size={15} />
              <span className="console-check__label">{item.label}</span>
            </li>
          ))}
        </ul>
      );
    }

    return (
      <div className="table-wrap">
        <table className="data-table console-matrix">
          <thead>
            <tr>
              <th scope="col">Đơn vị</th>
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
                  const cellDrill = cell.drill;
                  const inner = (
                    <span className={`console-matrix__cell console-matrix__cell--${cell.tone ?? 'neutral'} tabular`}>
                      {cell.value}
                    </span>
                  );
                  return (
                    <td key={`${row.id}-${columnIndex}`} className="align-center">
                      {cellDrill ? (
                        <button
                          type="button"
                          className="console-matrix__btn"
                          onClick={() => openRef(cellDrill)}
                          aria-label={`${row.label} × ${body.columns[columnIndex]}: ${cell.value}. Xem bản ghi gốc`}
                          title={`${row.label} × ${body.columns[columnIndex]}: ${cell.value}`}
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
    );
  };

  const renderVisual = (visual: RoleVisualId): ReactNode => {
    switch (visual) {
      case 'trends':
        return (
          <Panel
            className="role-panel"
            title="Xu hướng 8 tuần"
            actions={
              <a
                className="console-action"
                href={`#/du-an?ky=${periodId}`}
                aria-label="Mở dashboard dự án"
                title="Mở dashboard dự án"
              >
                <Icon name="arrowRight" size={16} />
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
            title="Tiến độ MIDP"
            actions={
              <a
                className="console-action"
                href={`#/du-an?ky=${periodId}`}
                aria-label="Mở dashboard dự án"
                title="Mở dashboard dự án"
              >
                <Icon name="arrowRight" size={16} />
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
          <Panel className="role-panel" title="Hàng đợi">
            <ol className="console-bars">
              {exec.centerQueue.map((item) => (
                <li key={item.center}>
                  <button
                    type="button"
                    className="console-bar-row"
                    onClick={() => open(exec.drill[`center:${item.center}`])}
                  >
                    <span className="console-bar__label">{item.center}</span>
                    <span className="console-bar__track" aria-hidden="true">
                      <span
                        className="console-bar__fill console-bar__fill--neutral"
                        style={{ width: `${Math.max(3, (item.count / maxQueue) * 100)}%` }}
                      />
                    </span>
                    <span className="console-bar__value tabular">{fmtInt(item.count)}</span>
                    <Icon name="chevronDown" size={14} className="console-bar__cue" />
                  </button>
                </li>
              ))}
            </ol>
          </Panel>
        );
      case 'matrix':
        return (
          <Panel flush className="role-panel matrix-panel" title="Ma trận chỉ số">
            <div className="table-wrap">
              <table className="data-table matrix-table">
                <thead>
                  <tr>
                    <th scope="col" className="matrix-th-project">
                      Dự án
                    </th>
                    {KPI_DEFINITIONS.map((def) => (
                      <th key={def.id} scope="col" className="align-center matrix-th" title={def.name}>
                        <span className="matrix-th__code">{def.code}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {exec.rows.map((row) => (
                    <tr key={row.id}>
                      <th scope="row" className="matrix-project" title={`${row.name} · ${row.center}`}>
                        <span className="matrix-project__name">{row.name}</span>
                      </th>
                      {KPI_DEFINITIONS.map((def) => {
                        const cell = row.cells[def.id as KpiId];
                        const content = cell.value === null ? '—' : cell.display;
                        const clickable = row.isSample && cell.value !== null;
                        const cellTitle = `${row.name} · ${def.code}: ${content}`;
                        return (
                          <td key={def.id} className={`matrix-cell align-center matrix-cell--${cell.status}`}>
                            {clickable ? (
                              <button
                                type="button"
                                className="matrix-cell__link"
                                onClick={() => open(project.drill[def.id])}
                                title={cellTitle}
                              >
                                <span className="matrix-cell__val tabular">{content}</span>
                              </button>
                            ) : (
                              <span className="matrix-cell__static" title={cellTitle}>
                                <span className="matrix-cell__val tabular">{content}</span>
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
              <a
                className="console-action"
                href={`#/chat-luong-mo-hinh?ky=${periodId}`}
                aria-label="Mở Chất lượng mô hình"
                title="Mở Chất lượng mô hình"
              >
                <Icon name="arrowRight" size={16} />
              </a>
            }
          >
            <div className="console-stat-row">
              <button type="button" className="console-stat" onClick={() => open(quality.drill.naming)}>
                <span className="console-stat__label">Đặt tên</span>
                <span className="console-stat__value tabular">{fmtPct(quality.naming.rate)}</span>
              </button>
              <button type="button" className="console-stat" onClick={() => open(quality.drill.ifc)}>
                <span className="console-stat__label">IFC đạt</span>
                <span className="console-stat__value tabular">{fmtPct(quality.ifc.rate)}</span>
              </button>
              <button type="button" className="console-stat" onClick={() => open(quality.drill.failed_ifc)}>
                <span className="console-stat__label">Lỗi chặn</span>
                <span className="console-stat__value tabular">
                  {quality.ifc.errorsPer1k === null ? '—' : fmtNum(quality.ifc.errorsPer1k, 1, 1)}
                </span>
              </button>
            </div>
            <div className="console-legend">
              {quality.byDiscipline.map((row) => (
                <span key={row.discipline} className="console-legend__item" title={`${row.label}: Naming ${fmtPct(row.namingRate)} · IFC ${fmtPct(row.ifcRate)}`}>
                  <strong>{row.discipline}</strong>
                  <span className="tabular">{fmtPct(row.ifcRate)}</span>
                </span>
              ))}
            </div>
          </Panel>
        );
      case 'rules':
        return (
          <Panel
            className="role-panel"
            title="Bộ quy tắc IFC"
            actions={<PanelAction label="Xem file lỗi" onClick={() => open(quality.drill.failed_ifc)} />}
          >
            <table className="data-table console-table">
              <thead>
                <tr>
                  <th scope="col">Quy tắc</th>
                  <th scope="col">Phiên bản</th>
                  <th scope="col" className="align-right">Lỗi</th>
                </tr>
              </thead>
              <tbody>
                {quality.rules.map((rule) => (
                  <tr key={`${rule.ruleSet}-${rule.ruleVersion}`}>
                    <th scope="row">{rule.ruleSet}</th>
                    <td>{rule.ruleVersion}</td>
                    <td className="align-right tabular">
                      <button
                        type="button"
                        className="console-inline-action"
                        onClick={() => open(quality.drill.failed_ifc)}
                        title={`${fmtInt(rule.files)} tệp, ${fmtInt(rule.passed)} đạt, ${fmtInt(rule.failed)} lỗi`}
                      >
                        {fmtInt(rule.failed)}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        );
    }
  };

  return (
    <div className="page page--role-dashboard page--role-console" data-role={role.code} data-scope={scopeLevel}>
      <header className="masthead masthead--console">
        <div className="masthead__main">
          <div className="title-row">
            <h1 className="page-title">{role.name}</h1>
            {activeUser ? (
              <button
                type="button"
                className="console-user"
                onClick={onChangeName}
                aria-label={`Đổi họ tên người dùng: ${activeUser.name}`}
                title={`${activeUser.unit} · Đổi họ tên`}
              >
                <span className="console-user__initials" aria-hidden="true">
                  {initialsOf(activeUser.name)}
                </span>
                <span className="console-user__name">{activeUser.name}</span>
              </button>
            ) : null}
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
            className="console-role-button"
            onClick={onChangeRole}
            aria-label="Đổi vai trò"
            title="Đổi vai trò"
          >
            <Icon name="roles" size={17} />
          </button>
        </div>
      </header>

      <section className="console-metrics" aria-label="Chỉ số trọng tâm">
        {consoleView.metrics.map((item) => {
          const content = (
            <>
              <span className="console-metric__top">
                <span className={`console-metric__dot console-metric__dot--${item.tone}`} aria-hidden="true" />
                <span className="console-metric__label">{item.label}</span>
              </span>
              <span className="console-metric__value tabular">
                {item.value}
                {item.unit ? <span className="console-metric__unit">{item.unit}</span> : null}
              </span>
            </>
          );
          return item.drill ? (
            <button
              key={item.key}
              type="button"
              className={`console-metric console-metric--${item.tone}`}
              onClick={() => openRef(item.drill!)}
              aria-label={`${item.label}: ${item.value}${item.unit ?? ''}. ${item.detail}`}
              title={item.detail}
            >
              {content}
              <span className="console-metric__go" aria-hidden="true">
                <Icon name="arrowRight" size={14} />
              </span>
            </button>
          ) : (
            <div key={item.key} className={`console-metric console-metric--static console-metric--${item.tone}`} title={item.detail}>
              {content}
            </div>
          );
        })}
      </section>

      <nav className="console-tabs-wrap" aria-label="Chức năng">
        <div className="console-tabs" role="tablist" aria-label={`Chức năng theo vai trò ${role.code}`}>
          {consoleView.functions.map((tab, index) => {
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
                className={`console-tab${selected ? ' is-active' : ''}`}
                onClick={() => setFunctionId(tab.id)}
                onKeyDown={(event) => {
                  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                  event.preventDefault();
                  const offset = event.key === 'ArrowRight' ? 1 : -1;
                  const next =
                    consoleView.functions[(index + offset + consoleView.functions.length) % consoleView.functions.length];
                  setFunctionId(next.id);
                  document.getElementById(`role-tab-${next.id}`)?.focus();
                }}
              >
                <span>{tab.label}</span>
                {tab.badge ? <span className="console-tab__badge tabular">{tab.badge}</span> : null}
              </button>
            );
          })}
        </div>
      </nav>

      <div
        className="console-grid"
        role="tabpanel"
        id={`role-panel-${activeFunction.id}`}
        aria-labelledby={`role-tab-${activeFunction.id}`}
      >
        {activeFunction.panels.map((panel) => (
          <div key={panel.key} className={`console-block console-block--${panel.span}`} data-panel={panel.key}>
            <Panel
              className="role-panel"
              title={panel.title}
              actions={
                panel.actionDrill ? (
                  <PanelAction label={`Xem tất cả ${panel.title}`} onClick={() => openRef(panel.actionDrill!)} />
                ) : undefined
              }
            >
              {renderBody(panel)}
            </Panel>
          </div>
        ))}
        {activeFunction.visuals.map((visual) => (
          <div key={visual} className="console-block console-block--full" data-visual={visual}>
            {renderVisual(visual)}
          </div>
        ))}
      </div>

      <DrilldownDrawer key={detail?.key ?? 'closed'} payload={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
