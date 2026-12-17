import { KPI_DEFINITIONS } from '../domain/kpiDefinitions';

interface FieldRow {
  label: string;
  value: string;
}

export function DefinitionsPage() {
  return (
    <div className="page">
      <header className="masthead">
        <div className="masthead__main">
          <nav className="breadcrumb" aria-label="Vị trí trang">
            <a href="#/du-an">TEDI CDE</a>
            <span className="breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="breadcrumb__current">Định nghĩa chỉ số</span>
          </nav>
          <h1 className="page-title">Phiếu định nghĩa chỉ số vận hành</h1>
        </div>
      </header>

      <section className="def-grid" aria-label="Phiếu định nghĩa KPI-01 đến KPI-07">
        {KPI_DEFINITIONS.map((def) => {
          const rows: FieldRow[] = [
            { label: 'Mục đích', value: def.purpose },
            { label: 'Công thức', value: def.formula },
            { label: 'Ngưỡng', value: def.thresholdText },
            { label: 'Khoan sâu tới', value: def.drillTarget },
            { label: 'Nguồn', value: def.source },
            { label: 'Tần suất', value: def.frequency },
            { label: 'Chủ sở hữu', value: def.owner },
            { label: 'Phân rã', value: def.decompose },
            ...(def.scope ? [{ label: 'Phạm vi cổng', value: def.scope }] : []),
            ...(def.viewers ? [{ label: 'Người xem', value: def.viewers }] : []),
            { label: 'Rủi ro sai lệch', value: def.risk },
          ];
          return (
            <article key={def.id} className="def-card">
              <header className="def-card__head">
                <span className="def-card__code">{def.code}</span>
                <h2 className="def-card__name">{def.name}</h2>
              </header>
              <p className="def-card__formula">{def.formula}</p>
              <dl className="kv kv--compact">
                {rows.map((row) => (
                  <div className="kv__row" key={row.label}>
                    <dt>{row.label}</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
            </article>
          );
        })}
      </section>

    </div>
  );
}
