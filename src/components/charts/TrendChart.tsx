import { useState } from 'react';
import { fmtNum } from '../../domain/evaluate.ts';
import { clamp, monotonePath, type ChartPoint } from './chart.ts';
import { useChartWidth } from './useChartWidth.ts';

interface TrendPoint {
  week: string;
  onTime: number;
  firstPass: number;
}

interface TrendChartProps {
  data: TrendPoint[];
}

const FALLBACK_WIDTH = 520;
const Y_MIN = 50;
const Y_MAX = 100;
const Y_TICKS = [50, 75, 100];

export function TrendChart({ data }: TrendChartProps) {
  const [plotRef, width] = useChartWidth(FALLBACK_WIDTH);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const W = width;
  const compact = W < 460;
  const H = compact ? 200 : 212;
  const PAD = compact
    ? { left: 34, right: 14, top: 22, bottom: 28 }
    : { left: 38, right: 30, top: 22, bottom: 28 };
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const baseY = H - PAD.bottom;

  const count = data.length;
  const last = data[count - 1];
  const xOf = (index: number): number => {
    if (count <= 1) return PAD.left + innerW / 2;
    return PAD.left + (index / (count - 1)) * innerW;
  };
  const yOf = (value: number): number => {
    const clamped = clamp(value, Y_MIN, Y_MAX);
    return PAD.top + (1 - (clamped - Y_MIN) / (Y_MAX - Y_MIN)) * innerH;
  };
  const toPoints = (key: 'onTime' | 'firstPass'): ChartPoint[] =>
    data.map((d, i) => ({ x: xOf(i), y: yOf(d[key]) }));

  const onMove = (event: React.MouseEvent<SVGSVGElement>) => {
    if (count === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const svgX = ((event.clientX - rect.left) / rect.width) * W;
    const ratio = (svgX - PAD.left) / innerW;
    if (ratio < -0.04 || ratio > 1.04) {
      setHoverIndex(null);
      return;
    }
    setHoverIndex(Math.round(clamp(ratio, 0, 1) * (count - 1)));
  };

  const hovered = hoverIndex === null ? null : data[hoverIndex] ?? null;
  const tooltipPct = hoverIndex === null ? 0 : (xOf(hoverIndex) / W) * 100;
  const lastX = xOf(count - 1);

  return (
    <div className="chart">
      <div className="chart__plot" ref={plotRef}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="chart__svg"
          role="img"
          aria-label={`Xu hướng 8 tuần của Tổng công ty: phát hành đúng hạn ${last?.onTime ?? '—'}%, đạt lần đầu KCS (TCT) ${last?.firstPass ?? '—'}%`}
          onMouseMove={onMove}
          onMouseLeave={() => setHoverIndex(null)}
        >
          {Y_TICKS.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={yOf(tick)}
                y2={yOf(tick)}
                className={`chart-grid${tick === Y_MIN ? ' chart-grid--base' : ''}`}
              />
              <text x={PAD.left - 7} y={yOf(tick) + 3.5} textAnchor="end" className="chart-axis-text">
                {tick}%
              </text>
            </g>
          ))}

          {data.map((d, i) => (
            <text
              key={d.week}
              x={xOf(i)}
              y={H - 8}
              textAnchor={i === 0 ? 'start' : i === count - 1 ? 'end' : 'middle'}
              className="chart-axis-text"
            >
              {d.week}
            </text>
          ))}

          {hoverIndex !== null ? (
            <line
              x1={xOf(hoverIndex)}
              x2={xOf(hoverIndex)}
              y1={PAD.top}
              y2={baseY}
              className="chart-hover-line"
            />
          ) : null}

          <path d={monotonePath(toPoints('firstPass'))} className="chart-line chart-line--pass" />
          <path d={monotonePath(toPoints('onTime'))} className="chart-line chart-line--ontime" />

          {data.map((d, i) => (
            <g key={d.week} pointerEvents="none">
              <circle
                cx={xOf(i)}
                cy={yOf(d.firstPass)}
                r={i === count - 1 ? 3.75 : 2.75}
                className="chart-dot chart-dot--pass"
              />
              <circle
                cx={xOf(i)}
                cy={yOf(d.onTime)}
                r={i === count - 1 ? 3.75 : 2.75}
                className="chart-dot chart-dot--ontime"
              />
            </g>
          ))}

          {hoverIndex !== null && hovered ? (
            <g pointerEvents="none">
              <circle
                cx={xOf(hoverIndex)}
                cy={yOf(hovered.firstPass)}
                r={4.5}
                className="chart-hover-dot chart-hover-dot--pass"
              />
              <circle
                cx={xOf(hoverIndex)}
                cy={yOf(hovered.onTime)}
                r={4.5}
                className="chart-hover-dot chart-hover-dot--ontime"
              />
            </g>
          ) : null}

          {last ? (
            <>
              <text
                x={lastX + 4}
                y={clamp(yOf(last.onTime) - 10, PAD.top + 10, baseY - 6)}
                textAnchor="end"
                className="chart-point-label chart-point-label--ontime"
              >
                {fmtNum(last.onTime, 0, 0)}%
              </text>
              <text
                x={lastX + 4}
                y={clamp(yOf(last.firstPass) + 18, PAD.top + 14, baseY - 2)}
                textAnchor="end"
                className="chart-point-label chart-point-label--pass"
              >
                {fmtNum(last.firstPass, 0, 0)}%
              </text>
            </>
          ) : null}
        </svg>

        {hoverIndex !== null && hovered ? (
          <div
            className={`chart-tooltip${tooltipPct > 60 ? ' chart-tooltip--left' : ''}`}
            style={{ left: `${tooltipPct}%` }}
          >
            <div className="chart-tooltip__title">Tuần {hovered.week.replace(/^T/, '')}/2026</div>
            <div className="chart-tooltip__row">
              <span className="chart-tooltip__key">
                <span className="tooltip-dot tooltip-dot--ontime" />
                Phát hành đúng hạn
              </span>
              <span className="tabular">{fmtNum(hovered.onTime, 0, 0)}%</span>
            </div>
            <div className="chart-tooltip__row">
              <span className="chart-tooltip__key">
                <span className="tooltip-dot tooltip-dot--pass" />
                Đạt lần đầu KCS (TCT)
              </span>
              <span className="tabular">{fmtNum(hovered.firstPass, 0, 0)}%</span>
            </div>
          </div>
        ) : null}
      </div>

      <ul className="chart-legend" aria-label="Chú giải xu hướng">
        <li>
          <span className="legend-line legend-line--actual" aria-hidden="true" />
          Phát hành đúng hạn: {last ? `${fmtNum(last.onTime, 0, 0)}%` : '—'}
        </li>
        <li>
          <span className="legend-line legend-line--pass" aria-hidden="true" />
          Đạt lần đầu KCS (TCT): {last ? `${fmtNum(last.firstPass, 0, 0)}%` : '—'}
        </li>
      </ul>
    </div>
  );
}
