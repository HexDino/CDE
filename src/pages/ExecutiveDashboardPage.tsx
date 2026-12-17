import { useMemo } from 'react';
import { useHashRoute } from '../app/useHashRoute';
import { buildHash } from '../app/router';
import { TrendChart } from '../components/charts/TrendChart';
import { DrilldownDrawer } from '../components/dashboard/DrilldownDrawer';
import { Icon } from '../components/Icons';
import { Panel } from '../components/ui/Panel';
import { RefreshStamp } from '../components/ui/RefreshStamp';
import { SelectField } from '../components/ui/SelectField';
import { DashboardSkeleton, ErrorState } from '../components/ui/States';
import { kpiRepository } from '../data/repository';
import { fmtInt } from '../domain/evaluate';
import { KPI_DEFINITIONS } from '../domain/kpiDefinitions';
import type { DrilldownPayload, KpiId, PeriodOption } from '../domain/types';
import { useAsyncData } from '../hooks/useAsyncData';
import { downloadExecutiveMatrixCsv } from '../lib/exportReport';

interface ExecutiveDashboardPageProps {
  periodOptions: PeriodOption[];
}

const FALLBACK_PERIODS: PeriodOption[] = [{ id: '2026-T51', label: 'Tuần 51/2026' }];

export function ExecutiveDashboardPage({ periodOptions }: ExecutiveDashboardPageProps) {
  const { params, navigate } = useHashRoute();
  const periods = periodOptions.length > 0 ? periodOptions : FALLBACK_PERIODS;
  const periodId = params.ky && periods.some((p) => p.id === params.ky) ? params.ky : periods[0].id;
  const activeDrillKey = params.kpi ?? null;

  const state = useAsyncData(() => kpiRepository.getExecutiveDashboard({ periodId }), [periodId]);

  const drillPayload = useMemo<DrilldownPayload | null>(() => {
    if (!state.data || !activeDrillKey) return null;
    return state.data.drill[activeDrillKey] ?? null;
  }, [state.data, activeDrillKey]);

  const setPeriod = (value: string) => {
    navigate('tong-cong-ty', { ky: value, kpi: undefined });
  };

  const openDrill = (key: string) => {
    navigate('tong-cong-ty', { ...params, kpi: key });
  };

  const closeDrill = () => {
    navigate('tong-cong-ty', { ...params, kpi: undefined });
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

  const { summary } = view;
  const firstPassDelta = summary.firstPassDelta;

  const summaryCards = [
    {
      key: 'projects',
      label: 'Dự án trên CDE',
      value: fmtInt(summary.projectCount),
      unit: 'dự án',
      sub: 'Thí điểm giai đoạn 2026',
      subTone: undefined as 'positive' | 'negative' | undefined,
    },
    {
      key: 'intervention',
      label: 'Cần can thiệp',
      value: fmtInt(summary.interventionCount),
      unit: 'dự án',
      sub: '≥ 2 chỉ số vượt ngưỡng',
      subTone: undefined,
    },
    {
      key: 'pending',
      label: 'Hồ sơ đang chờ duyệt',
      value: fmtInt(summary.pendingCount),
      unit: 'hồ sơ',
      sub: `${fmtInt(summary.pendingAtKcsTct)} tại KCS Tổng công ty`,
      subTone: undefined,
    },
    {
      key: 'firstpass',
      label: 'Đạt lần đầu KCS (TCT)',
      value: `${summary.firstPassValue}%`,
      unit: undefined,
      sub: `${firstPassDelta >= 0 ? '▲' : '▼'} ${Math.abs(firstPassDelta)} điểm so tuần trước`,
      subTone: (firstPassDelta >= 0 ? 'positive' : 'negative') as 'positive' | 'negative',
    },
  ];

  const maxQueue = Math.max(1, ...view.centerQueue.map((c) => c.count));
  const totalQueue = view.centerQueue.reduce((sum, c) => sum + c.count, 0);

  return (
    <div className="page">
      <header className="masthead">
        <div className="masthead__main">
          <nav className="breadcrumb" aria-label="Vị trí trang">
            <a href="#/tong-cong-ty">TEDI CDE</a>
            <span className="breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="breadcrumb__current">Tổng quan Tổng công ty</span>
          </nav>
          <div className="title-row">
            <h1 className="page-title">Tổng quan Tổng công ty</h1>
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
            onClick={() => downloadExecutiveMatrixCsv(view)}
            aria-label="Xuất CSV ma trận"
          >
            <Icon name="download" size={16} />
            <span className="masthead__action-label">Xuất CSV ma trận</span>
          </button>
        </div>
      </header>

      <section className="stat-strip" aria-label="Chỉ số tổng quan Tổng công ty">
        {summaryCards.map((card) => (
          <button
            key={card.key}
            type="button"
            className="stat"
            onClick={() => openDrill(card.key)}
            aria-label={`${card.label}: ${card.value}. ${card.sub}. Bấm để xem chi tiết`}
          >
            <span className="stat__label">{card.label}</span>
            <span className="stat__value tabular">
              {card.value}
              {card.unit ? <span className="stat__unit">{card.unit}</span> : null}
            </span>
            <span className={`stat__sub${card.subTone ? ` stat__sub--${card.subTone}` : ''}`}>{card.sub}</span>
            <span className="stat__go" aria-hidden="true">
              <Icon name="arrowRight" size={15} />
            </span>
          </button>
        ))}
      </section>

      <Panel flush className="matrix-panel" title="Ma trận chỉ số theo dự án">
        <div className="table-wrap">
          <table className="data-table matrix-table">
            <thead>
              <tr>
                <th scope="col" className="matrix-th-project">
                  Dự án / Trung tâm
                </th>
                {KPI_DEFINITIONS.map((def) => (
                  <th key={def.id} scope="col" className="align-center matrix-th" title={`${def.code} · ${def.name}`}>
                    <span className="matrix-th__code">{def.code}</span>
                    <span className="matrix-th__name">{def.shortName}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {view.rows.map((row) => (
                <tr key={row.id}>
                  <td className="matrix-project">
                    <span className="matrix-project__name">
                      {row.isSample ? (
                        <a
                          className="cell-link matrix-project__link"
                          href={buildHash('du-an', { ky: periodId })}
                          title="Mở dashboard dự án và danh sách bản ghi gốc"
                        >
                          {row.name}
                        </a>
                      ) : (
                        row.name
                      )}
                    </span>
                    <span className="matrix-project__center">{row.center}</span>
                  </td>
                  {KPI_DEFINITIONS.map((def) => {
                    const cell = row.cells[def.id as KpiId];
                    const content = cell.value === null ? 'Chưa có IFC' : cell.display;
                    const clickable = row.isSample && cell.value !== null;
                    const stateText =
                      cell.value === null ? null : cell.status === 'neutral' ? 'Đo nền' : cell.statusLabel;
                    const cellTitle =
                      cell.value === null
                        ? `${def.code} · ${def.name}: Chưa có dữ liệu IFC`
                        : `${def.code} · ${def.name}: ${cell.statusLabel}${clickable ? '. Mở danh sách bản ghi gốc' : ''}`;
                    return (
                      <td key={def.id} className={`matrix-cell align-center matrix-cell--${cell.status}`}>
                        {clickable ? (
                          <a
                            className="matrix-cell__link"
                            href={buildHash('du-an', { ky: periodId, kpi: def.id })}
                            title={cellTitle}
                          >
                            <span className="matrix-cell__val tabular">{content}</span>
                            {stateText ? <span className="matrix-cell__state">{stateText}</span> : null}
                          </a>
                        ) : (
                          <span className="matrix-cell__static" title={cellTitle}>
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

      <div className="sheet">
        <Panel className="sheet__narrow panel--queue" title="Hồ sơ đang chờ duyệt theo trung tâm">
          <div className="bar-list">
            {view.centerQueue.map((c) => (
              <button
                key={c.center}
                type="button"
                className="h-bar-row"
                onClick={() => openDrill(`center:${c.center}`)}
                aria-label={`${c.center}: ${c.count} hồ sơ chờ duyệt. Bấm để xem danh sách`}
              >
                <span className="h-bar-row__label">{c.center}</span>
                <span className="h-bar-row__track" aria-hidden="true">
                  <span
                    className="h-bar-row__fill"
                    style={{ width: `${Math.max(4, (c.count / maxQueue) * 100)}%` }}
                  />
                </span>
                <span className="h-bar-row__value">{fmtInt(c.count)}</span>
              </button>
            ))}
          </div>
          <p className="bar-total">
            <span>Tổng cộng</span>
            <strong className="tabular">{fmtInt(totalQueue)} hồ sơ</strong>
          </p>
        </Panel>

        <Panel className="sheet__wide" title="Xu hướng 8 tuần của Tổng công ty">
          <TrendChart data={view.trend} />
        </Panel>
      </div>

      <p className="page-note">
        Phạm vi: {view.summary.projectCount} dự án thí điểm giai đoạn 2026, số liệu tính từ nhật ký workflow, audit trail và QA/QC IFC. Chỉ số
        theo dự án và trung tâm, không xếp hạng cá nhân; KPI-03 và KPI-07 đang đo nền, chưa đặt ngưỡng.
      </p>

      <DrilldownDrawer key={drillPayload?.key ?? 'closed'} payload={drillPayload} onClose={closeDrill} />
    </div>
  );
}
