import type { KpiView } from '../../domain/types.ts';
import { Icon } from '../Icons';

interface AttentionBandProps {
  kpis: KpiView[];
  periodLabel: string;
  onOpen: (key: string) => void;
}

const FLAG_ORDER: Record<string, number> = { danger: 0, warn: 1 };

export function AttentionBand({ kpis, periodLabel, onOpen }: AttentionBandProps) {
  const flagged = kpis
    .filter((k) => k.status === 'danger' || k.status === 'warn')
    .sort((a, b) => (FLAG_ORDER[a.status] ?? 9) - (FLAG_ORDER[b.status] ?? 9));

  if (flagged.length === 0) {
    return (
      <section className="attention attention--clear" aria-label="Chỉ số cần chú ý">
        <h2 className="attention__title">Không có chỉ số nào vượt ngưỡng, {periodLabel}</h2>
      </section>
    );
  }

  return (
    <section className="attention" aria-label="Chỉ số cần chú ý">
      <h2 className="attention__title">Cần chú ý trong tuần này</h2>
      <div className="attention__list">
        {flagged.map((kpi) => (
          <button
            key={kpi.id}
            type="button"
            className={`attention__item attention__item--${kpi.status}`}
            onClick={() => onOpen(kpi.id)}
            aria-label={`${kpi.code} ${kpi.label}: ${kpi.valueText}, ${kpi.statusLabel}. ${kpi.detailText}. Bấm để xem danh sách bản ghi gốc`}
          >
            <span className="attention__top">
              <span className="attention__code">{kpi.code}</span>
              <Icon name="arrowRight" size={14} className="attention__go" />
            </span>
            <span className="attention__name">{kpi.label}</span>
            <span className="attention__value-row">
              <span className="attention__value">{kpi.valueText}</span>
              <span className="attention__flag">{kpi.statusLabel}</span>
            </span>
            <span className="attention__note">{kpi.detailText}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
