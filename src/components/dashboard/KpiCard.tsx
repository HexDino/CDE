import type { KpiView } from '../../domain/types.ts';
import { Icon } from '../Icons';
import { StatusBadge } from '../ui/StatusBadge';

interface KpiCardProps {
  kpi: KpiView;
  count?: number;
  onOpen: () => void;
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[·.,%]/g, ' ')
    .replace(/\b(nguong|vong)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function kpiHint(kpi: KpiView): string | undefined {
  if (kpi.id === 'cycle_time') {
    return 'P90: 90% hồ sơ được duyệt hoặc trả lại trong thời gian này hoặc ngắn hơn.';
  }
  if (kpi.status === 'neutral') {
    return 'Chưa đặt ngưỡng: chỉ số đang đo nền trong 8 tuần thí điểm.';
  }
  return undefined;
}

export function KpiCard({ kpi, count, onOpen }: KpiCardProps) {
  const meter = kpi.meter;
  const hint = kpiHint(kpi);
  const fillPct = Math.min(100, Math.max(0, (meter.value / meter.max) * 100));
  const tickPct =
    meter.threshold === null ? null : Math.min(100, Math.max(0, (meter.threshold / meter.max) * 100));
  const showCaption = !normalize(kpi.detailText).includes(normalize(meter.caption));
  return (
    <button
      type="button"
      className={`kpi-tile kpi-tile--${kpi.status}`}
      onClick={onOpen}
      title={hint}
      aria-label={`${kpi.code} ${kpi.label}: ${kpi.valueText}. ${kpi.detailText}. ${kpi.statusLabel}.${count !== undefined ? ` ${count} bản ghi.` : ''} Bấm để xem danh sách bản ghi gốc`}
    >
      <span className="kpi-tile__top">
        <span className="kpi-tile__code">{kpi.code}</span>
        <StatusBadge status={kpi.status} label={kpi.statusLabel} small />
      </span>
      <span className="kpi-tile__name">{kpi.label}</span>
      <span className="kpi-tile__line2">
        <span className="kpi-tile__value tabular">{kpi.valueText}</span>
        <span className="kpi-tile__meta">
          <span className="kpi-tile__detail">{kpi.detailText}</span>
          {showCaption ? <span className="meter__caption">{meter.caption}</span> : null}
        </span>
      </span>
      <span className="kpi-tile__meter" aria-hidden="true">
        <span className="meter__track">
          <span className="meter__fill" style={{ width: `${fillPct}%` }} />
          {tickPct !== null ? <span className="meter__tick" style={{ left: `${tickPct}%` }} /> : null}
        </span>
      </span>
      <span className="kpi-tile__drill" aria-hidden="true">
        {count !== undefined ? <span className="kpi-tile__count">{count} bản ghi</span> : null}
        <Icon name="arrowRight" size={14} />
      </span>
    </button>
  );
}
