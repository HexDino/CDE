import { fmtNum } from '../../domain/evaluate.ts';
import type { GateQueueBucket } from '../../domain/types.ts';
import { Panel } from '../ui/Panel';

interface GateFlowPanelProps {
  buckets: GateQueueBucket[];
  onOpen: (key: string) => void;
  className?: string;
}

export function GateFlowPanel({ buckets, onOpen, className }: GateFlowPanelProps) {
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));
  return (
    <Panel className={className} title="Hồ sơ đang nằm ở từng cổng">
      <div className="gate-flow">
        {buckets.map((b) => {
          const width = b.count === 0 ? 0 : Math.max(5, (b.count / maxCount) * 100);
          const tone = b.exceeded ? 'is-danger' : b.gate.external ? 'is-external' : 'is-normal';
          const ageText = b.medianAge === null ? '—' : fmtNum(b.medianAge, 1, 1);
          const slaText = b.gate.external
            ? 'chờ ngoài'
            : b.gate.slaDays !== null
              ? `SLA ${b.slaLabel} ngày`
              : 'chưa đặt SLA';
          return (
            <button
              key={b.gate.id}
              type="button"
              className={`gate-row ${tone}`}
              onClick={() => onOpen(`gate:${b.gate.id}`)}
              aria-label={`Cổng ${b.gate.id} ${b.gate.name}: ${b.count} hồ sơ, tuổi trung vị ${ageText} ngày, ${slaText}. Bấm để xem danh sách hồ sơ`}
            >
              <span className="gate-row__top">
                <span className="gate-row__code">{b.gate.id}</span>
                <span className="gate-row__name">{b.gate.name}</span>
                {b.exceeded ? <span className="gate-row__flag">Vượt SLA</span> : null}
                <span className="gate-row__count tabular">{b.count}</span>
              </span>
              <span className="gate-row__bar-row">
                <span className="gate-row__track" aria-hidden="true">
                  <span className="gate-row__fill" style={{ width: `${width}%` }} />
                </span>
                <span className="gate-row__meta tabular">
                  {ageText} ngày / {slaText}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </Panel>
  );
}
