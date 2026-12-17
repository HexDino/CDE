import { useState, type ReactNode } from 'react';
import { ScurveChart } from '../charts/ScurveChart';
import { TrendChart } from '../charts/TrendChart';
import { AttentionBand } from '../dashboard/AttentionBand';
import { GateFlowPanel } from '../dashboard/GateFlowPanel';
import { KpiCard } from '../dashboard/KpiCard';
import { ReturnReasonPanel } from '../dashboard/ReturnReasonPanel';
import { DrilldownDrawer } from '../dashboard/DrilldownDrawer';
import { Icon } from '../Icons';
import { Panel } from '../ui/Panel';
import { RefreshStamp } from '../ui/RefreshStamp';
import { SelectField } from '../ui/SelectField';
import { StatusBadge } from '../ui/StatusBadge';
import { fmtDelta, fmtInt, fmtNum, fmtPct } from '../../domain/evaluate';
import { KPI_DEFINITIONS } from '../../domain/kpiDefinitions';
import {
  POSITION_GROUP_BY_ID,
  ROLE_DASHBOARD_BY_ID,
  positionLabel,
  roleLayout,
  type RoleBlockId,
} from '../../domain/roles';
import type {
  DrilldownPayload,
  ExecutiveDashboardView,
  KpiId,
  ModelQualityView,
  PeriodOption,
  PositionCategory,
  PositionRoleView,
  ProjectDashboardView,
  StatusLevel,
} from '../../domain/types';

interface RoleDashboardProps {
  roleView: PositionRoleView;
  project: ProjectDashboardView;
  exec: ExecutiveDashboardView;
  quality: ModelQualityView;
  periodId: string;
  periods: PeriodOption[];
  updatedAt: string;
  refreshing: boolean;
  onRefresh: () => void;
  onPeriodChange: (periodId: string) => void;
  onChangeRole: () => void;
}

const FULL_BLOCKS: ReadonlySet<RoleBlockId> = new Set<RoleBlockId>([
  'scoped',
  'kpis',
  'attention',
  'scurve',
  'gates',
  'matrix',
]);

const CATEGORY_META: { key: PositionCategory; label: string; sub: string }[] = [
  { key: 'overdue', label: 'Việc quá hạn', sub: 'Việc được giao đã quá hạn xử lý' },
  { key: 'pending', label: 'Hồ sơ chờ tại cổng', sub: 'Hồ sơ đang dừng tại cổng kiểm soát' },
  { key: 'issues', label: 'Vấn đề đang mở', sub: 'Vấn đề được giao cho vị trí' },
  { key: 'returns', label: 'Hồ sơ bị trả lại', sub: 'Lượt trả lại trong 4 tuần' },
];

function dashboardHref(
  dashboard: { route?: string; routeParams?: Record<string, string> },
  periodId: string,
): string | undefined {
  if (!dashboard.route) return undefined;
  const params = new URLSearchParams({ ky: periodId, ...(dashboard.routeParams ?? {}) });
  return `#/${dashboard.route}?${params.toString()}`;
}

function feedbackText(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

interface FeedItem {
  id: string;
  title: string;
  meta: string;
  side: string;
  status: string;
  tone: StatusLevel;
}

function feedFor(roleView: PositionRoleView, category: PositionCategory): FeedItem[] {
  const rows = roleView.drill[category].rows;
  return rows.map((row) => {
    const c = row.cells;
    if (category === 'pending') {
      return {
        id: row.id,
        title: feedbackText(c.title),
        meta: [c.docId, c.gate, c.discipline, c.holder].map(feedbackText).join(' · '),
        side: `${feedbackText(c.age)} ngày`,
        status: feedbackText(c.status) || 'Chờ xử lý',
        tone: 'warn',
      };
    }
    if (category === 'overdue') {
      return {
        id: row.id,
        title: feedbackText(c.title),
        meta: [c.id, c.gate, c.discipline, c.holder].map(feedbackText).join(' · '),
        side: `${feedbackText(c.overdue)} ngày`,
        status: feedbackText(c.status) || 'Quá hạn',
        tone: 'danger',
      };
    }
    if (category === 'returns') {
      return {
        id: row.id,
        title: feedbackText(c.title),
        meta: [c.docId, c.gate, c.discipline, c.reason].map(feedbackText).join(' · '),
        side: feedbackText(c.date),
        status: feedbackText(c.status) || 'Bị trả lại',
        tone: 'danger',
      };
    }
    return {
      id: row.id,
      title: feedbackText(c.title),
      meta: [c.id, c.discipline, c.assignee].map(feedbackText).join(' · '),
      side: `${feedbackText(c.age)} ngày`,
      status: feedbackText(c.status) || 'Đang mở',
      tone: row.tone ?? 'warn',
    };
  });
}

function pickRecordCategory(roleView: PositionRoleView): PositionCategory {
  const order: PositionCategory[] = ['pending', 'overdue', 'issues', 'returns'];
  return order.find((key) => roleView.summary[key] > 0) ?? 'pending';
}

const RECORD_TITLE: Record<PositionCategory, string> = {
  overdue: 'Việc quá hạn trong phạm vi',
  pending: 'Hồ sơ trong phạm vi',
  issues: 'Vấn đề trong phạm vi',
  returns: 'Hồ sơ bị trả lại trong phạm vi',
};

export function RoleDashboard({
  roleView,
  project,
  exec,
  quality,
  periodId,
  periods,
  updatedAt,
  refreshing,
  onRefresh,
  onPeriodChange,
  onChangeRole,
}: RoleDashboardProps) {
  const { role } = roleView;
  const group = POSITION_GROUP_BY_ID[role.group];
  const dashboards = role.dashboards
    .map((id) => ROLE_DASHBOARD_BY_ID[id])
    .filter((item): item is (typeof ROLE_DASHBOARD_BY_ID)[keyof typeof ROLE_DASHBOARD_BY_ID] => Boolean(item));
  const layout = roleLayout(role.code);
  const [detail, setDetail] = useState<DrilldownPayload | null>(null);
  const open = (payload: DrilldownPayload | null | undefined) => {
    if (payload) setDetail(payload);
  };

  const summary = exec.summary;
  const maxQueue = Math.max(1, ...exec.centerQueue.map((item) => item.count));
  const totalQueue = exec.centerQueue.reduce((sum, item) => sum + item.count, 0);
  const recordCategory = pickRecordCategory(roleView);
  const recordFeed = feedFor(roleView, recordCategory);
  const recordDrill = roleView.drill[recordCategory];

  const renderBlock = (id: RoleBlockId): ReactNode => {
    switch (id) {
      case 'scoped':
        return (
          <section className="stat-strip role-stats" aria-label="Phạm vi số liệu trong kỳ">
            {CATEGORY_META.map((meta) => {
              const value = roleView.summary[meta.key];
              return (
                <button
                  key={meta.key}
                  type="button"
                  className="stat"
                  onClick={() => open(roleView.drill[meta.key])}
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
          </section>
        );
      case 'kpis':
        return (
          <Panel
            className="role-panel"
            title="7 chỉ số vận hành dự án"
            actions={
              <a className="cell-link" href={`#/du-an?ky=${periodId}`}>
                Mở dashboard dự án
              </a>
            }
          >
            <div className="kpi-grid">
              {project.kpis.map((kpi) => (
                <KpiCard key={kpi.id} kpi={kpi} onOpen={() => open(project.drill[kpi.id])} />
              ))}
            </div>
          </Panel>
        );
      case 'attention':
        return (
          <AttentionBand
            kpis={project.kpis}
            periodLabel={project.periodLabel}
            onOpen={(key) => open(project.drill[key])}
          />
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
      case 'gates':
        return (
          <GateFlowPanel
            className="role-panel"
            buckets={project.gateQueue}
            onOpen={(key) => open(project.drill[key])}
          />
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
      case 'exec': {
        const cards: {
          key: string;
          label: string;
          value: string;
          unit?: string;
          sub: string;
        }[] = [
          {
            key: 'projects',
            label: 'Dự án trên CDE',
            value: fmtInt(summary.projectCount),
            unit: 'dự án',
            sub: 'Thí điểm giai đoạn 2026',
          },
          {
            key: 'intervention',
            label: 'Cần can thiệp',
            value: fmtInt(summary.interventionCount),
            unit: 'dự án',
            sub: '≥ 2 chỉ số vượt ngưỡng',
          },
          {
            key: 'pending',
            label: 'Hồ sơ đang chờ duyệt',
            value: fmtInt(summary.pendingCount),
            unit: 'hồ sơ',
            sub: `${fmtInt(summary.pendingAtKcsTct)} tại KCS Tổng công ty`,
          },
          {
            key: 'firstpass',
            label: 'Đạt lần đầu KCS (TCT)',
            value: `${summary.firstPassValue}%`,
            sub: `${fmtDelta(summary.firstPassDelta)} so tuần trước`,
          },
        ];
        return (
          <Panel
            className="role-panel"
            title="Điều hành Tổng công ty"
            actions={
              <a className="cell-link" href={`#/tong-cong-ty?ky=${periodId}`}>
                Mở Tổng quan
              </a>
            }
          >
            <div className="role-mini-stats">
              {cards.map((card) => (
                <button
                  key={card.key}
                  type="button"
                  className="role-mini-stat"
                  onClick={() => open(exec.drill[card.key])}
                >
                  <span className="role-mini-stat__label">{card.label}</span>
                  <span className="role-mini-stat__value tabular">
                    {card.value}
                    {card.unit ? <span className="role-mini-stat__unit">{card.unit}</span> : null}
                  </span>
                  <span className="role-mini-stat__sub">{card.sub}</span>
                </button>
              ))}
            </div>
          </Panel>
        );
      }
      case 'trend':
        return (
          <Panel className="role-panel" title="Xu hướng 8 tuần của Tổng công ty">
            <TrendChart data={exec.trend} />
          </Panel>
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
      case 'issues': {
        const drill = roleView.drill.issues;
        const feed = feedFor(roleView, 'issues');
        return (
          <Panel
            className="role-panel"
            title="Vấn đề đang mở"
            actions={
              <button type="button" className="cell-link" onClick={() => open(drill)}>
                {fmtInt(drill.rows.length)} vấn đề
              </button>
            }
          >
            {feed.length === 0 ? (
              <p className="empty-inline">Không có vấn đề nào trong phạm vi vai trò này.</p>
            ) : (
              <div className="role-feed">
                {feed.slice(0, 5).map((item) => (
                  <button key={item.id} type="button" className="role-feed__item" onClick={() => open(drill)}>
                    <span className="role-feed__main">
                      <span className="role-feed__title">{item.title}</span>
                      <span className="role-feed__meta">{item.meta}</span>
                    </span>
                    <span className="role-feed__side">
                      <StatusBadge status={item.tone} label={item.status} small />
                      <span className="role-feed__age tabular">{item.side}</span>
                    </span>
                  </button>
                ))}
                {feed.length > 5 ? (
                  <p className="role-feed__more">Còn {feed.length - 5} vấn đề khác trong danh sách đầy đủ.</p>
                ) : null}
              </div>
            )}
          </Panel>
        );
      }
      case 'records':
        return (
          <Panel
            className="role-panel"
            title={RECORD_TITLE[recordCategory]}
            actions={
              <button type="button" className="cell-link" onClick={() => open(recordDrill)}>
                {fmtInt(recordFeed.length)} bản ghi
              </button>
            }
          >
            {recordFeed.length === 0 ? (
              <p className="empty-inline">Chưa có bản ghi nào trong phạm vi vai trò ở kỳ này.</p>
            ) : (
              <div className="role-feed">
                {recordFeed.slice(0, 5).map((item) => (
                  <button key={item.id} type="button" className="role-feed__item" onClick={() => open(recordDrill)}>
                    <span className="role-feed__main">
                      <span className="role-feed__title">{item.title}</span>
                      <span className="role-feed__meta">{item.meta}</span>
                    </span>
                    <span className="role-feed__side">
                      <StatusBadge status={item.tone} label={item.status} small />
                      <span className="role-feed__age tabular">{item.side}</span>
                    </span>
                  </button>
                ))}
                {recordFeed.length > 5 ? (
                  <p className="role-feed__more">
                    Còn {recordFeed.length - 5} bản ghi khác trong danh sách đầy đủ.
                  </p>
                ) : null}
              </div>
            )}
          </Panel>
        );
      case 'permissions':
        return (
          <Panel className="role-panel" title="Quyền và nhiệm vụ">
            <ul className="role-perms">
              {role.permissions.map((permission) => (
                <li key={permission}>
                  <Icon name="check" size={15} />
                  <span>{permission}</span>
                </li>
              ))}
            </ul>
            <dl className="role-perm-meta">
              <div>
                <dt>Chức danh ERP</dt>
                <dd>{role.erpRef}</dd>
              </div>
              <div>
                <dt>Phạm vi dữ liệu</dt>
                <dd>{role.scope}</dd>
              </div>
            </dl>
          </Panel>
        );
      case 'links':
        return (
          <Panel className="role-panel" title="Dashboard liên quan">
            <div className="role-dash-list role-dash-list--single">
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
          </Panel>
        );
    }
  };

  return (
    <div className="page page--role-dashboard" data-role={role.code}>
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

      <section className="role-hero" aria-label="Thông tin vai trò đang xem">
        <span className="role-code" aria-hidden="true">
          {role.code}
        </span>
        <div className="role-hero__body">
          <p className="role-hero__mission">{role.mission}</p>
          <div className="role-hero__tags">
            <span className="chip">{role.scope}</span>
            <span className="chip chip--scope">
              Dashboard: {dashboards.map((dashboard) => dashboard.label).join(' · ')}
            </span>
            <span className="chip">Chức danh ERP: {role.erpRef}</span>
          </div>
        </div>
      </section>

      <div className="role-grid">
        {layout.map((blockId) => (
          <div
            key={blockId}
            className={`role-block role-block--${FULL_BLOCKS.has(blockId) ? 'full' : 'half'}`}
            data-block={blockId}
          >
            {renderBlock(blockId)}
          </div>
        ))}
      </div>

      <p className="page-note">
        Vai trò {positionLabel(role.code)} · phạm vi {role.scope.toLowerCase()}. Mọi con số trên dashboard lấy từ bản
        ghi gốc kỳ {project.periodLabel}; bấm thẻ hoặc dòng để mở danh sách chi tiết khớp 100% (UAT-12).
      </p>

      <DrilldownDrawer key={detail?.key ?? 'closed'} payload={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
