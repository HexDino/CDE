import { useMemo, useState } from 'react';
import type { RoleTrendPoint, RoleTrendsView } from '../../domain/types.ts';
import { clamp, monotoneArea, monotonePath, type ChartPoint } from './chart.ts';
import { useChartWidth } from './useChartWidth.ts';

type TrendKey = Exclude<keyof RoleTrendPoint, 'week'>;
type TrendTone = 'ontime' | 'pass' | 'forecast' | 'plan';

interface TrendSeriesConfig {
  key: TrendKey;
  label: string;
  tone: TrendTone;
}

interface TrendChartConfig {
  id: string;
  title: string;
  unit: 'percent' | 'count';
  higherIsBetter: boolean;
  series: TrendSeriesConfig[];
}

const CHARTS: readonly TrendChartConfig[] = [
  {
    id: 'on-time',
    title: 'Phát hành đúng hạn',
    unit: 'percent',
    higherIsBetter: true,
    series: [{ key: 'onTime', label: 'Đúng hạn', tone: 'ontime' }],
  },
  {
    id: 'first-pass',
    title: 'Đạt lần đầu KCS',
    unit: 'percent',
    higherIsBetter: true,
    series: [{ key: 'firstPass', label: 'Đạt lần đầu', tone: 'pass' }],
  },
  {
    id: 'backlog',
    title: 'Hồ sơ chờ cổng và việc quá hạn',
    unit: 'count',
    higherIsBetter: false,
    series: [
      { key: 'pending', label: 'Chờ tại cổng', tone: 'plan' },
      { key: 'overdue', label: 'Việc quá hạn', tone: 'forecast' },
    ],
  },
  {
    id: 'data-quality',
    title: 'Chất lượng dữ liệu hồ sơ',
    unit: 'percent',
    higherIsBetter: true,
    series: [
      { key: 'naming', label: 'Đúng quy tắc đặt tên', tone: 'ontime' },
      { key: 'ifc', label: 'IFC đạt QA/QC', tone: 'pass' },
    ],
  },
];

const FALLBACK_WIDTH = 480;
const CHART_HEIGHT = 148;

function valueText(value: number, unit: TrendChartConfig['unit']): string {
  return unit === 'percent' ? `${value}%` : `${value}`;
}

function deltaText(delta: number, unit: TrendChartConfig['unit']): string {
  if (unit === 'percent') {
    if (delta > 0) return `▲ ${delta} điểm so với tuần trước`;
    if (delta < 0) return `▼ ${Math.abs(delta)} điểm so với tuần trước`;
    return 'Không đổi so với tuần trước';
  }
  if (delta > 0) return `+${delta} so với tuần trước`;
  if (delta < 0) return `${delta} so với tuần trước`;
  return 'Không đổi so với tuần trước';
}

function scaleFor(
  config: TrendChartConfig,
  points: readonly RoleTrendPoint[],
): { yMin: number; yMax: number; ticks: number[] } {
  if (config.unit === 'percent') return { yMin: 50, yMax: 100, ticks: [50, 75, 100] };
  const rawMax = points.reduce((max, point) => {
    const pointMax = Math.max(...config.series.map((series) => point[series.key]));
    return Math.max(max, pointMax);
  }, 0);
  const niceMax =
    rawMax <= 20 ? Math.max(4, Math.ceil(rawMax / 4) * 4) : Math.ceil(rawMax / 20) * 20;
  return { yMin: 0, yMax: niceMax, ticks: [0, Math.round(niceMax / 2), niceMax] };
}

function TrendCard({
  config,
  points,
}: {
  config: TrendChartConfig;
  points: readonly RoleTrendPoint[];
}) {
  const [plotRef, width] = useChartWidth(FALLBACK_WIDTH);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const { yMin, yMax, ticks } = useMemo(() => scaleFor(config, points), [config, points]);

  const W = width;
  const H = CHART_HEIGHT;
  const PAD = { left: 32, right: 10, top: 12, bottom: 22 };
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const baseY = H - PAD.bottom;
  const count = points.length;

  const xOf = (index: number): number => {
    if (count <= 1) return PAD.left + innerW / 2;
    return PAD.left + (index / (count - 1)) * innerW;
  };
  const yOf = (value: number): number =>
    PAD.top + (1 - (clamp(value, yMin, yMax) - yMin) / (yMax - yMin)) * innerH;
  const toPoints = (key: TrendKey): ChartPoint[] =>
    points.map((point, index) => ({ x: xOf(index), y: yOf(point[key]) }));

  const primary = config.series[0];
  const last = count > 0 ? points[count - 1] : null;
  const previous = count > 1 ? points[count - 2] : null;
  const latestValue = last ? last[primary.key] : 0;
  const delta = last && previous ? latestValue - previous[primary.key] : 0;
  const favorable = config.higherIsBetter ? delta > 0 : delta < 0;
  const deltaClass = delta === 0 ? '' : favorable ? ' is-good' : ' is-bad';
  const labelIndexes = new Set<number>(
    count <= 4
      ? points.map((_, index) => index)
      : [...points.keys()].filter((index) => index % 2 === 0 || index === count - 1),
  );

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

  const hovered = hoverIndex === null ? null : points[hoverIndex] ?? null;
  const tooltipPct = hoverIndex === null ? 0 : (xOf(hoverIndex) / W) * 100;

  return (
    <article className="trend-card">
      <header className="trend-card__head">
        <div>
          <h3 className="trend-card__title">{config.title}</h3>
          <p className="trend-card__sub">8 tuần gần nhất</p>
        </div>
        <div className="trend-card__latest">
          <span className="trend-card__value tabular">{valueText(latestValue, config.unit)}</span>
          <span className={`trend-card__delta${deltaClass}`}>{deltaText(delta, config.unit)}</span>
        </div>
      </header>

      <div className="chart trend-card__chart" ref={plotRef}>
        <div className="chart__plot">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="chart__svg"
            role="img"
            aria-label={`Xu hướng ${config.title.toLowerCase()} 8 tuần: hiện tại ${valueText(latestValue, config.unit)}`}
            onMouseMove={onMove}
            onMouseLeave={() => setHoverIndex(null)}
          >
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={PAD.left}
                  x2={W - PAD.right}
                  y1={yOf(tick)}
                  y2={yOf(tick)}
                  className={`chart-grid${tick === yMin ? ' chart-grid--base' : ''}`}
                />
                <text x={PAD.left - 6} y={yOf(tick) + 3.5} textAnchor="end" className="chart-axis-text">
                  {config.unit === 'percent' ? `${tick}%` : tick}
                </text>
              </g>
            ))}

            {points.map((point, index) =>
              labelIndexes.has(index) ? (
                <text
                  key={point.week}
                  x={xOf(index)}
                  y={H - 6}
                  textAnchor={index === 0 ? 'start' : index === count - 1 ? 'end' : 'middle'}
                  className="chart-axis-text"
                >
                  {point.week}
                </text>
              ) : null,
            )}

            {hoverIndex !== null ? (
              <line
                x1={xOf(hoverIndex)}
                x2={xOf(hoverIndex)}
                y1={PAD.top}
                y2={baseY}
                className="chart-hover-line"
              />
            ) : null}

            <path
              d={monotoneArea(toPoints(primary.key), baseY)}
              className={`trend-area trend-area--${primary.tone}`}
            />

            {config.series.map((series) => (
              <path
                key={series.key}
                d={monotonePath(toPoints(series.key))}
                className={`trend-line trend-line--${series.tone}`}
              />
            ))}

            {config.series.map((series) => (
              <g key={series.key} pointerEvents="none">
                {points.map((point, index) => (
                  <circle
                    key={point.week}
                    cx={xOf(index)}
                    cy={yOf(point[series.key])}
                    r={index === count - 1 ? 3.5 : 2.4}
                    className={`trend-dot trend-dot--${series.tone}`}
                  />
                ))}
              </g>
            ))}

            {hoverIndex !== null && hovered ? (
              <g pointerEvents="none">
                {config.series.map((series) => (
                  <circle
                    key={series.key}
                    cx={xOf(hoverIndex)}
                    cy={yOf(hovered[series.key])}
                    r={4.25}
                    className={`trend-hover-dot trend-hover-dot--${series.tone}`}
                  />
                ))}
              </g>
            ) : null}
          </svg>

          {hoverIndex !== null && hovered ? (
            <div
              className={`chart-tooltip${tooltipPct > 58 ? ' chart-tooltip--left' : ''}`}
              style={{ left: `${tooltipPct}%`, top: 6 }}
            >
              <div className="chart-tooltip__title">Tuần {hovered.week.replace(/^T/, '')}</div>
              {config.series.map((series) => (
                <div className="chart-tooltip__row" key={series.key}>
                  <span className="chart-tooltip__key">
                    <span className={`tooltip-dot tooltip-dot--${series.tone}`} />
                    {series.label}
                  </span>
                  <span className="tabular">{valueText(hovered[series.key], config.unit)}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {config.series.length > 1 ? (
        <ul className="chart-legend trend-card__legend" aria-label="Chú giải biểu đồ">
          {config.series.map((series) => (
            <li key={series.key}>
              <span className={`trend-swatch trend-swatch--${series.tone}`} aria-hidden="true" />
              {series.label}: {last ? valueText(last[series.key], config.unit) : '—'}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

export function TrendsPanel({ trends }: { trends: RoleTrendsView }) {
  return (
    <div className="trends-grid">
      {CHARTS.map((config) => (
        <TrendCard key={config.id} config={config} points={trends.points} />
      ))}
    </div>
  );
}
