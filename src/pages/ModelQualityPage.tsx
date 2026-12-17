import { useState } from 'react';
import { useHashRoute } from '../app/useHashRoute';
import { DrilldownDrawer } from '../components/dashboard/DrilldownDrawer';
import { Icon } from '../components/Icons';
import { Panel } from '../components/ui/Panel';
import { RefreshStamp } from '../components/ui/RefreshStamp';
import { SelectField } from '../components/ui/SelectField';
import { DashboardSkeleton, ErrorState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';
import { kpiRepository } from '../data/repository';
import { fmtInt, fmtNum, fmtPct } from '../domain/evaluate';
import type { DrillRow, DrilldownPayload, PeriodOption } from '../domain/types';
import { useAsyncData } from '../hooks/useAsyncData';

interface ModelQualityPageProps {
  periodOptions: PeriodOption[];
}

const FALLBACK_PERIODS: PeriodOption[] = [{ id: '2026-T51', label: 'Tuần 51/2026' }];

function resultTone(text: string): 'ok' | 'danger' | 'neutral' {
  if (text === 'Đạt quy tắc' || text === 'Đạt ngay lần đầu') return 'ok';
  if (text === 'Có lỗi mức chặn' || text === 'Bị chặn') return 'danger';
  return 'neutral';
}

export function ModelQualityPage({ periodOptions }: ModelQualityPageProps) {
  const { params, navigate } = useHashRoute();
  const periods = periodOptions.length > 0 ? periodOptions : FALLBACK_PERIODS;
  const periodId = params.ky && periods.some((p) => p.id === params.ky) ? params.ky : periods[0].id;

  const state = useAsyncData(() => kpiRepository.getModelQuality({ periodId }), [periodId]);
  const [detail, setDetail] = useState<DrilldownPayload | null>(null);

  const setPeriod = (value: string) => {
    navigate('chat-luong-mo-hinh', { ky: value });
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

  const summaryCards: {
    key: 'naming' | 'ifc' | 'issues';
    label: string;
    value: string;
    sub: string;
    tone?: 'positive' | 'negative';
  }[] = [
    {
      key: 'naming',
      label: 'Tuân thủ naming & metadata',
      value: fmtPct(view.naming.rate),
      sub: `${view.naming.blocked} bị chặn / ${view.naming.total} hồ sơ nộp`,
      tone: view.naming.blocked > 0 ? 'negative' : 'positive',
    },
    {
      key: 'ifc',
      label: 'IFC đạt quy tắc TEDI-CS',
      value: fmtPct(view.ifc.rate),
      sub: `${view.ifc.passed}/${view.ifc.total} file kiểm tra · ${view.ifc.statusLabel}`,
    },
    {
      key: 'ifc',
      label: 'Lỗi chặn / 1.000 đối tượng',
      value: fmtNum(view.ifc.errorsPer1k ?? 0, 0, 1),
      sub: `${fmtInt(view.ifc.blockingErrors)} lỗi trên ${fmtInt(view.ifc.objects)} đối tượng`,
    },
    {
      key: 'issues',
      label: 'Vấn đề mở',
      value: fmtInt(view.issues.open),
      sub: `${view.issues.over20} vấn đề > 20 ngày · trung vị ${fmtNum(view.issues.medianAgeDays, 0, 1)} ngày`,
      tone: view.issues.over20 > 0 ? 'negative' : undefined,
    },
  ];

  const failed = view.drill.failed_ifc;
  const blocked = view.drill.blocked_naming;

  const openSingle = (base: DrilldownPayload, row: DrillRow, title: string, subtitle: string) => {
    setDetail({ ...base, key: `${base.key}:${row.id}`, title, subtitle, rows: [row] });
  };

  return (
    <div className="page">
      <header className="masthead">
        <div className="masthead__main">
          <nav className="breadcrumb" aria-label="Vị trí trang">
            <a href="#/du-an">TEDI CDE</a>
            <span className="breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="breadcrumb__current">Chất lượng mô hình</span>
          </nav>
          <div className="title-row">
            <h1 className="page-title">Chất lượng mô hình</h1>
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

      <section className="stat-strip" aria-label="Tóm tắt chất lượng mô hình">
        {summaryCards.map((card, index) => (
          <button
            key={`${card.key}-${index}`}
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

      <Panel flush title="Chất lượng theo bộ môn">
          <div className="table-wrap stack-wrap">
            <table className="data-table stack-table">
              <thead>
                <tr>
                  <th scope="col">Bộ môn</th>
                  <th scope="col" className="align-right">
                    Hồ sơ nộp
                  </th>
                  <th scope="col" className="align-right">
                    Naming đạt
                  </th>
                  <th scope="col" className="align-right">
                    Bị chặn
                  </th>
                  <th scope="col" className="align-right">
                    IFC đạt
                  </th>
                  <th scope="col" className="align-right">
                    Lỗi/1.000
                  </th>
                  <th scope="col" className="align-right">
                    Vấn đề mở
                  </th>
                </tr>
              </thead>
              <tbody>
                {view.byDiscipline.map((row) => (
                  <tr key={row.discipline}>
                    <td data-label="Bộ môn">{row.label}</td>
                    <td data-label="Hồ sơ nộp" className="align-right tabular">
                      {fmtInt(row.namingTotal)}
                    </td>
                    <td data-label="Naming đạt" className="align-right tabular">
                      {fmtPct(row.namingRate)}
                    </td>
                    <td data-label="Bị chặn" className="align-right tabular">
                      {fmtInt(row.namingBlocked)}
                    </td>
                    <td data-label="IFC đạt" className="align-right tabular">
                      {row.ifcPassed}/{row.ifcTotal}
                    </td>
                    <td data-label="Lỗi/1.000" className="align-right tabular">
                      {row.errorsPer1k === null ? '—' : fmtNum(row.errorsPer1k, 1, 1)}
                    </td>
                    <td data-label="Vấn đề mở" className="align-right tabular">
                      {fmtInt(row.issuesOpen)}
                      {row.issuesOver20 > 0 ? ` (${row.issuesOver20} > 20n)` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

      <Panel flush title="Bộ quy tắc QA/QC IFC">
          <div className="table-wrap stack-wrap">
            <table className="data-table stack-table">
              <thead>
                <tr>
                  <th scope="col">Bộ quy tắc & phiên bản</th>
                  <th scope="col" className="align-right">
                    File kiểm tra
                  </th>
                  <th scope="col" className="align-right">
                    Đạt quy tắc
                  </th>
                  <th scope="col" className="align-right">
                    Không đạt
                  </th>
                  <th scope="col" className="align-right">
                    Lỗi mức chặn
                  </th>
                  <th scope="col" className="align-right">
                    Lỗi/1.000
                  </th>
                  <th scope="col">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {view.rules.map((rule) => (
                  <tr
                    key={`${rule.ruleSet}|${rule.ruleVersion}`}
                    className="is-clickable"
                    onClick={() => setDetail(view.drill.ifc)}
                  >
                    <td data-label="Bộ quy tắc & phiên bản">
                      <button
                        type="button"
                        className="cell-link"
                        onClick={(event) => {
                          event.stopPropagation();
                          setDetail(view.drill.ifc);
                        }}
                      >
                        {rule.ruleSet} · {rule.ruleVersion}
                      </button>
                    </td>
                    <td data-label="File kiểm tra" className="align-right tabular">
                      {fmtInt(rule.files)}
                    </td>
                    <td data-label="Đạt quy tắc" className="align-right tabular">
                      {fmtInt(rule.passed)}
                    </td>
                    <td data-label="Không đạt" className="align-right tabular">
                      {fmtInt(rule.failed)}
                    </td>
                    <td data-label="Lỗi mức chặn" className="align-right tabular">
                      {fmtInt(rule.blockingErrors)}
                    </td>
                    <td data-label="Lỗi/1.000" className="align-right tabular">
                      {rule.errorsPer1k === null ? '—' : fmtNum(rule.errorsPer1k, 1, 1)}
                    </td>
                    <td data-label="Trạng thái">
                      <StatusBadge status={rule.status} label={rule.statusLabel} small />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

      <div className="sheet">
        <Panel flush className="sheet__wide" title="File IFC có lỗi mức chặn">
          <div className="table-wrap stack-wrap">
            <table className="data-table stack-table">
              <thead>
                <tr>
                  <th scope="col">File IFC</th>
                  <th scope="col">Bộ môn</th>
                  <th scope="col" className="align-right">
                    Lỗi chặn
                  </th>
                  <th scope="col" className="align-right">
                    Lỗi/1.000
                  </th>
                  <th scope="col">Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {failed.rows.map((row) => (
                  <tr key={row.id} className="is-clickable" onClick={() => openSingle(failed, row, `File IFC · ${row.cells.file}`, `${row.cells.discipline} · ${row.cells.rule}`)}>
                    <td data-label="File IFC">
                      <button
                        type="button"
                        className="cell-link"
                        onClick={(event) => {
                          event.stopPropagation();
                          openSingle(failed, row, `File IFC · ${row.cells.file}`, `${row.cells.discipline} · ${row.cells.rule}`);
                        }}
                      >
                        {String(row.cells.file)}
                      </button>
                    </td>
                    <td data-label="Bộ môn">{String(row.cells.discipline)}</td>
                    <td data-label="Lỗi chặn" className="align-right tabular">
                      {String(row.cells.errors)}
                    </td>
                    <td data-label="Lỗi/1.000" className="align-right tabular">
                      {String(row.cells.per1k)}
                    </td>
                    <td data-label="Kết quả">
                      <StatusBadge status={resultTone(String(row.cells.result))} label={String(row.cells.result)} small />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel flush className="sheet__narrow" title="Hồ sơ bị chặn khi nộp">
          <div className="table-wrap stack-wrap">
            <table className="data-table stack-table">
              <thead>
                <tr>
                  <th scope="col">Mã hồ sơ</th>
                  <th scope="col">Nội dung</th>
                  <th scope="col">Vi phạm</th>
                </tr>
              </thead>
              <tbody>
                {blocked.rows.map((row) => (
                  <tr
                    key={row.id}
                    className="is-clickable"
                    onClick={() => openSingle(blocked, row, `Hồ sơ · ${row.cells.docId}`, String(row.cells.title))}
                  >
                    <td data-label="Mã hồ sơ">
                      <button
                        type="button"
                        className="cell-link"
                        onClick={(event) => {
                          event.stopPropagation();
                          openSingle(blocked, row, `Hồ sơ · ${row.cells.docId}`, String(row.cells.title));
                        }}
                      >
                        {String(row.cells.docId)}
                      </button>
                    </td>
                    <td data-label="Nội dung">{String(row.cells.title)}</td>
                    <td data-label="Vi phạm">{String(row.cells.violation)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      <p className="page-note">
        Bảng theo dõi chất lượng mô hình (S9): tuân thủ đặt tên/siêu dữ liệu khi nộp, lỗi QA/QC IFC theo bộ quy tắc TEDI-CS và
        vấn đề mở. Va chạm và phủ mã TEDI-CS thuộc giai đoạn 2027, chưa có dữ liệu trong bản minh họa.
      </p>

      <DrilldownDrawer key={detail?.key ?? 'closed'} payload={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
