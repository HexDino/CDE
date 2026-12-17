import { useMemo } from 'react';
import { downloadWeeklyReport } from '../lib/exportReport';
import { useHashRoute } from '../app/useHashRoute';
import { AttentionBand } from '../components/dashboard/AttentionBand';
import { GateFlowPanel } from '../components/dashboard/GateFlowPanel';
import { KpiCard } from '../components/dashboard/KpiCard';
import { ReturnReasonPanel } from '../components/dashboard/ReturnReasonPanel';
import { DrilldownDrawer } from '../components/dashboard/DrilldownDrawer';
import { ScurveChart } from '../components/charts/ScurveChart';
import { Icon } from '../components/Icons';
import { Panel } from '../components/ui/Panel';
import { RefreshStamp } from '../components/ui/RefreshStamp';
import { SelectField } from '../components/ui/SelectField';
import { DashboardSkeleton, ErrorState } from '../components/ui/States';
import { kpiRepository } from '../data/repository';
import { fmtNum } from '../domain/evaluate';
import { DISCIPLINE_LABELS, roleLabel } from '../domain/kpiDefinitions';
import type { Discipline, DisciplineOption, DrilldownPayload, PeriodOption, ProjectDashboardView } from '../domain/types';
import { useAsyncData } from '../hooks/useAsyncData';

interface ProjectDashboardPageProps {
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

function normalizeDiscipline(value: string | undefined): Discipline | 'ALL' {
  return value === 'CAU' || value === 'DUONG' || value === 'HAM' ? value : 'ALL';
}

function exceptionPayload(view: ProjectDashboardView, docId: string): DrilldownPayload | null {
  const ex = view.exceptions.find((e) => e.docId === docId);
  if (!ex) return null;
  return {
    key: `exception:${docId}`,
    kpiCode: 'KPI-05',
    title: `Hồ sơ cần xử lý · ${docId}`,
    subtitle: ex.title,
    columns: [
      { key: 'docId', label: 'Mã hồ sơ' },
      { key: 'title', label: 'Nội dung' },
      { key: 'revision', label: 'Bản hiệu chỉnh', align: 'center' },
      { key: 'gate', label: 'Cổng đang giữ' },
      { key: 'holder', label: 'Vị trí xử lý' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'overdue', label: 'Quá hạn (ngày)', align: 'right' },
    ],
    rows: [
      {
        id: ex.id,
        tone: 'danger',
        cells: {
          docId: ex.docId ?? ex.id,
          title: ex.title,
          revision: ex.revision ?? '—',
          gate: ex.gateLabel,
          holder: roleLabel(ex.holderRole),
          discipline: DISCIPLINE_LABELS[ex.discipline],
          overdue: String(ex.daysOverdue),
        },
      },
    ],
    footnote:
      'Bản ghi gốc theo yêu cầu UAT-12: mọi con số trên dashboard đều mở được tới bản ghi gốc. Ngày làm việc theo lịch TEDI.',
  };
}

export function ProjectDashboardPage({ periodOptions, disciplineOptions }: ProjectDashboardPageProps) {
  const { params, navigate } = useHashRoute();
  const periods = periodOptions.length > 0 ? periodOptions : FALLBACK_PERIODS;
  const disciplines = disciplineOptions.length > 0 ? disciplineOptions : FALLBACK_DISCIPLINES;

  const periodId = params.ky && periods.some((p) => p.id === params.ky) ? params.ky : periods[0].id;
  const discipline = normalizeDiscipline(params.mon);
  const activeDrillKey = params.kpi ?? null;

  const state = useAsyncData(
    () => kpiRepository.getProjectDashboard({ periodId, discipline }),
    [periodId, discipline],
  );

  const drillPayload = useMemo<DrilldownPayload | null>(() => {
    if (!state.data || !activeDrillKey) return null;
    if (activeDrillKey.startsWith('exception:')) {
      return exceptionPayload(state.data, activeDrillKey.slice('exception:'.length));
    }
    return state.data.drill[activeDrillKey] ?? null;
  }, [state.data, activeDrillKey]);

  const openDrill = (key: string) => {
    navigate('du-an', { ...params, kpi: key });
  };

  const closeDrill = () => {
    navigate('du-an', { ...params, kpi: undefined });
  };

  const setPeriod = (value: string) => {
    navigate('du-an', { ...params, ky: value, kpi: undefined });
  };

  const setDiscipline = (value: string) => {
    navigate('du-an', { ...params, mon: value === 'ALL' ? undefined : value, kpi: undefined });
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

  return (
    <div className="page page--project">
      <header className="masthead">
        <div className="masthead__main">
          <nav className="breadcrumb" aria-label="Vị trí trang">
            <a href="#/du-an">Dự án</a>
            <span className="breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span>{view.meta.center}</span>
            <span className="breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="breadcrumb__current">{view.meta.projectName}</span>
          </nav>
          <div className="title-row">
            <h1 className="page-title">Chỉ số vận hành dự án</h1>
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
          <SelectField
            label="Bộ môn"
            value={discipline}
            options={disciplines.map((d) => ({ value: d.id, label: d.label }))}
            onChange={setDiscipline}
          />
          <button
            type="button"
            className="btn btn--primary masthead__action"
            onClick={() => downloadWeeklyReport(view)}
            aria-label="Xuất báo cáo tuần"
          >
            <Icon name="download" size={16} />
            <span className="masthead__action-label">Xuất báo cáo tuần</span>
          </button>
        </div>
      </header>

      <AttentionBand kpis={view.kpis} periodLabel={view.periodLabel} onOpen={openDrill} />

      <Panel flush className="kpi-board" title="Bảy chỉ số vận hành">
        <div className="kpi-grid">
          {view.kpis.map((kpi) => (
            <KpiCard
              key={kpi.id}
              kpi={kpi}
              count={view.drill[kpi.id]?.rows.length}
              onOpen={() => openDrill(kpi.id)}
            />
          ))}
        </div>
      </Panel>

      <div className="sheet sheet--overview">
        <Panel
          className="sheet__wide panel--chart"
          title="Tiến độ giao nộp theo MIDP (lũy kế)"
          actions={
            <div className="panel__stats">
              <span>
                Kế hoạch <strong className="tabular">{fmtNum(view.midp.planAtCurrent, 0, 1)}%</strong>
              </span>
              <span>
                Thực tế <strong className="tabular">{fmtNum(view.midp.actualAtCurrent, 0, 1)}%</strong>
              </span>
              <span>
                Dự báo <strong>{view.midp.completionLabel}</strong>
              </span>
            </div>
          }
        >
          <ScurveChart midp={view.midp} forecast={view.forecast} />
        </Panel>

        <Panel
          className="sheet__narrow panel--gates"
          title="Cổng kiểm soát dự án"
          actions={
            <button
              type="button"
              className="icon-btn"
              onClick={() => openDrill('gates')}
              aria-label="Xem chi tiết cổng kiểm soát"
              title="Xem chi tiết cổng kiểm soát"
            >
              <Icon name="arrowRight" size={15} />
            </button>
          }
        >
          <ul className="gate-cert-list">
            {view.gates.map((g) => (
              <li key={g.code}>
                <button
                  type="button"
                  className={`gate-cert gate-cert--${g.status}`}
                  onClick={() => openDrill('gates')}
                  title={g.detail}
                  aria-label={`Cổng ${g.code} ${g.name}: ${g.valueLabel}. ${g.detail}`}
                >
                  <span className="gate-cert__code">{g.code}</span>
                  <span className="gate-cert__body">
                    <span className="gate-cert__name">{g.name}</span>
                    <span className="gate-cert__detail">{g.detail}</span>
                  </span>
                  <span className="gate-cert__value">{g.valueLabel}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="issue-line">
            <span className="issue-line__item">
              Vấn đề mở <strong className="tabular">{view.issues.open}</strong>
            </span>
            <span className="issue-line__item">
              Tuổi trung vị <strong className="tabular">{fmtNum(view.issues.medianAgeDays, 0, 1)} ngày</strong>
            </span>
            <button type="button" className="link-btn" onClick={() => openDrill('issues')}>
              <strong className="tabular">{view.issues.over20}</strong> vấn đề &gt; 20 ngày
            </button>
          </div>
        </Panel>
      </div>

      <div className="sheet sheet--flow">
        <GateFlowPanel className="sheet__wide" buckets={view.gateQueue} onOpen={openDrill} />
        <ReturnReasonPanel
          className="sheet__narrow"
          rows={view.returns.rows}
          total={view.returns.total}
          weeksLabel={view.returns.weeksLabel}
          onOpen={openDrill}
        />
      </div>

      <Panel
        flush
        className="panel--exceptions"
        title="Hồ sơ cần xử lý"
        actions={
          view.exceptions.length > 0 ? (
            <span className="panel__aside tabular">{view.exceptions.length} hồ sơ</span>
          ) : undefined
        }
      >
        {view.exceptions.length === 0 ? (
          <p className="empty-inline">Không có hồ sơ nào quá hạn trong phạm vi đang lọc.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table exceptions-table">
              <thead>
                <tr>
                  <th scope="col">Mã hồ sơ</th>
                  <th scope="col">Nội dung</th>
                  <th scope="col" className="align-center">
                    Rev.
                  </th>
                  <th scope="col">Cổng đang giữ</th>
                  <th scope="col">Vị trí xử lý</th>
                  <th scope="col" className="align-right">
                    Quá hạn
                  </th>
                </tr>
              </thead>
              <tbody>
                {view.exceptions.map((ex) => (
                  <tr key={ex.id} onClick={() => openDrill(`exception:${ex.docId}`)}>
                    <td>
                      <button
                        type="button"
                        className="cell-link"
                        onClick={(event) => {
                          event.stopPropagation();
                          openDrill(`exception:${ex.docId}`);
                        }}
                      >
                        {ex.docId}
                      </button>
                    </td>
                    <td className="exceptions-table__title">{ex.title}</td>
                    <td className="align-center tabular">{ex.revision}</td>
                    <td>{ex.gateLabel}</td>
                    <td>{roleLabel(ex.holderRole)}</td>
                    <td className="align-right tabular overdue-cell">{ex.daysOverdue} ngày</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <DrilldownDrawer key={drillPayload?.key ?? 'closed'} payload={drillPayload} onClose={closeDrill} />
    </div>
  );
}
