import type { ReturnReasonRow } from '../../domain/types.ts';
import { Panel } from '../ui/Panel';

interface ReturnReasonPanelProps {
  rows: ReturnReasonRow[];
  total: number;
  weeksLabel: string;
  onOpen: (key: string) => void;
  className?: string;
}

export function ReturnReasonPanel({ rows, total, weeksLabel, onOpen, className }: ReturnReasonPanelProps) {
  const maxCount = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Panel
      className={className}
      title="Vì sao hồ sơ bị trả lại"
      actions={<span className="panel__aside">{weeksLabel}, {total} lượt</span>}
    >
      {rows.length === 0 ? (
        <p className="empty-inline">Không có lượt trả lại nào trong phạm vi đang lọc.</p>
      ) : (
        <div className="pareto">
          {rows.map((r) => (
            <button
              key={r.code}
              type="button"
              className="pareto-row"
              onClick={() => onOpen(`reason:${r.code}`)}
              aria-label={`${r.code} ${r.label}: ${r.count} lượt. Bấm để xem danh sách bản ghi`}
            >
              <span className="pareto-row__top">
                <span className="pareto-row__code">{r.code}</span>
                <span className="pareto-row__label">{r.label}</span>
                <span className="pareto-row__value tabular">{r.count}</span>
              </span>
              <span className="pareto-row__track" aria-hidden="true">
                <span
                  className="pareto-row__fill"
                  style={{ width: `${Math.max(3, (r.count / maxCount) * 100)}%` }}
                />
              </span>
            </button>
          ))}
        </div>
      )}
    </Panel>
  );
}
