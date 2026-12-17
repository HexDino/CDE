import { useMemo, useState } from 'react';
import type { MidpCurve } from '../../domain/types.ts';
import { fmtNum, weekLabel } from '../../domain/evaluate.ts';
import { clamp, monotoneArea, monotonePath, type ChartPoint } from './chart.ts';
import { useChartWidth } from './useChartWidth.ts';

interface ScurveChartProps {
  midp: MidpCurve & { planAtCurrent: number; actualAtCurrent: number };
  forecast: { weekIndex: number; value: number }[];
}

interface SeriesPoint {
  weekIndex: number;
  value: number;
}

const FALLBACK_WIDTH = 760;

function shortWeek(week: number): string {
  return week <= 52 ? `T${week}` : `T${String(week - 52).padStart(2, '0')}/27`;
}

function pctText(value: number | null): string {
  return value === null ? '—' : `${fmtNum(value, 0, 1)}%`;
}

export function ScurveChart({ midp, forecast }: ScurveChartProps) {
  const [plotRef, width] = useChartWidth(FALLBACK_WIDTH);
  const [hoverWeek, setHoverWeek] = useState<number | null>(null);

  const model = useMemo(() => {
    const W = width;
    const compact = W < 560;
    const H = compact ? 232 : Math.round(clamp(W * 0.42, 252, 300));
    const PAD = compact
      ? { left: 34, right: 12, top: 34, bottom: 30 }
      : { left: 42, right: 14, top: 34, bottom: 32 };
    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    const baseY = H - PAD.bottom;

    const planPts: SeriesPoint[] = midp.points
      .filter((p) => p.plan !== null)
      .map((p) => ({ weekIndex: p.weekIndex, value: p.plan as number }));
    const actualPts: SeriesPoint[] = midp.points
      .filter((p) => p.actual !== null)
      .map((p) => ({ weekIndex: p.weekIndex, value: p.actual as number }));
    const forecastPts: SeriesPoint[] = forecast.map((p) => ({ weekIndex: p.weekIndex, value: p.value }));

    const xMin = midp.points[0]?.weekIndex ?? 40;
    const completionWeek =
      forecastPts.length > 0 ? forecastPts[forecastPts.length - 1].weekIndex : midp.endWeekIndex;
    const xMax = Math.max(midp.endWeekIndex, completionWeek);

    const xOf = (week: number): number =>
      PAD.left + ((week - xMin) / Math.max(1, xMax - xMin)) * innerW;
    const yOf = (value: number): number =>
      PAD.top + (1 - clamp(value, 0, 100) / 100) * innerH;
    const toPoints = (pts: SeriesPoint[]): ChartPoint[] =>
      pts.map((p) => ({ x: xOf(p.weekIndex), y: yOf(p.value) }));

    const actualXY = toPoints(actualPts);
    const tickWeeks = [
      ...new Set(
        compact
          ? [xMin, 48, midp.currentWeekIndex, xMax]
          : [xMin, 44, 48, midp.currentWeekIndex, 52, midp.endWeekIndex, xMax],
      ),
    ]
      .filter((week) => week >= xMin && week <= xMax)
      .sort((a, b) => a - b);
    const xTicks = tickWeeks.map((week) => ({
      week,
      label: midp.points.find((p) => p.weekIndex === week)?.shortLabel ?? shortWeek(week),
    }));

    return {
      W,
      H,
      PAD,
      innerW,
      innerH,
      baseY,
      compact,
      actualPts,
      forecastPts,
      completionWeek,
      xMin,
      xMax,
      xOf,
      yOf,
      planPath: monotonePath(toPoints(planPts)),
      actualPath: monotonePath(actualXY),
      actualArea: monotoneArea(actualXY, baseY),
      forecastPath: monotonePath(toPoints(forecastPts)),
      xTicks,
    };
  }, [midp, forecast, width]);

  const { W, H, PAD, innerW, baseY, xOf, yOf, xMin, xMax } = model;

  const hoverPoint =
    hoverWeek === null
      ? null
      : {
          week: hoverWeek,
          label: weekLabel(hoverWeek),
          plan: midp.points.find((p) => p.weekIndex === hoverWeek)?.plan ?? null,
          actual: midp.points.find((p) => p.weekIndex === hoverWeek)?.actual ?? null,
          forecast: forecast.find((p) => p.weekIndex === hoverWeek)?.value ?? null,
        };

  const onMove = (event: React.MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const svgX = ((event.clientX - rect.left) / rect.width) * W;
    const ratio = (svgX - PAD.left) / innerW;
    if (ratio < -0.03 || ratio > 1.03) {
      setHoverWeek(null);
      return;
    }
    setHoverWeek(Math.round(xMin + clamp(ratio, 0, 1) * (xMax - xMin)));
  };

  const lastForecast = model.forecastPts[model.forecastPts.length - 1];
  const showForecastEnd = lastForecast !== undefined && model.completionWeek !== midp.currentWeekIndex;
  const tooltipPct = hoverWeek !== null ? (xOf(hoverWeek) / W) * 100 : 0;
  const nowX = xOf(midp.currentWeekIndex);

  return (
    <div className="chart">
      <div className="chart__plot" ref={plotRef}>
        <div className="chart__flags" aria-hidden="true">
          {!model.compact ? (
            <span className="chart-flag chart-flag--now" style={{ left: `${(nowX / W) * 100}%` }}>
              Hiện tại · {weekLabel(midp.currentWeekIndex)}
            </span>
          ) : null}
          {lastForecast ? (
            <span className="chart-flag chart-flag--forecast">
              <span className="chart-flag__dot" />
              {model.compact ? 'Dự báo' : 'Dự báo hoàn thành'} · {midp.completionLabel}
            </span>
          ) : null}
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="chart__svg"
          role="img"
          aria-label={`Biểu đồ tiến độ giao nộp MIDP lũy kế: kế hoạch ${fmtNum(midp.planAtCurrent, 0, 1)}%, thực tế ${fmtNum(midp.actualAtCurrent, 0, 1)}%, dự báo hoàn thành ${midp.completionLabel}`}
          onMouseMove={onMove}
          onMouseLeave={() => setHoverWeek(null)}
        >
          {lastForecast ? (
            <rect
              x={nowX}
              y={PAD.top}
              width={Math.max(0, xOf(model.completionWeek) - nowX)}
              height={model.innerH}
              className="chart-zone"
            />
          ) : null}

          <path d={model.actualArea} className="chart-area chart-area--actual" />

          {[0, 25, 50, 75, 100].map((tick) => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={yOf(tick)}
                y2={yOf(tick)}
                className={`chart-grid${tick === 0 ? ' chart-grid--base' : ''}`}
              />
              <text x={PAD.left - 7} y={yOf(tick) + 3.5} textAnchor="end" className="chart-axis-text">
                {tick === 0 ? '0' : `${tick}%`}
              </text>
            </g>
          ))}

          {model.xTicks.map((tick) => (
            <text
              key={tick.week}
              x={xOf(tick.week)}
              y={H - 10}
              textAnchor={tick.week === xMin ? 'start' : tick.week === xMax ? 'end' : 'middle'}
              className="chart-axis-text"
            >
              {tick.label}
            </text>
          ))}

          <line x1={nowX} x2={nowX} y1={PAD.top} y2={baseY} className="chart-now" />

          <path d={model.planPath} className="chart-line chart-line--plan" />
          <path d={model.actualPath} className="chart-line chart-line--actual" />
          <path d={model.forecastPath} className="chart-line chart-line--forecast" />

          {model.actualPts.map((p, index) =>
            index === model.actualPts.length - 1 ? null : (
              <circle
                key={p.weekIndex}
                cx={xOf(p.weekIndex)}
                cy={yOf(p.value)}
                r={2.25}
                className="chart-dot chart-dot--actual"
              />
            ),
          )}

          {showForecastEnd && lastForecast ? (
            <circle
              cx={xOf(lastForecast.weekIndex)}
              cy={yOf(lastForecast.value)}
              r={4.25}
              className="chart-dot-end chart-dot-end--forecast"
            />
          ) : null}

          <circle
            cx={nowX}
            cy={yOf(midp.actualAtCurrent)}
            r={9}
            className="chart-halo chart-halo--actual"
          />
          <circle cx={nowX} cy={yOf(midp.actualAtCurrent)} r={4.5} className="chart-dot-now" />

          {hoverWeek !== null && hoverPoint ? (
            <g pointerEvents="none">
              <line
                x1={xOf(hoverWeek)}
                x2={xOf(hoverWeek)}
                y1={PAD.top}
                y2={baseY}
                className="chart-hover-line"
              />
              {hoverPoint.plan !== null ? (
                <circle
                  cx={xOf(hoverWeek)}
                  cy={yOf(hoverPoint.plan)}
                  r={3.25}
                  className="chart-hover-dot chart-hover-dot--plan"
                />
              ) : null}
              {hoverPoint.actual !== null ? (
                <circle
                  cx={xOf(hoverWeek)}
                  cy={yOf(hoverPoint.actual)}
                  r={4.5}
                  className="chart-hover-dot chart-hover-dot--actual"
                />
              ) : null}
              {hoverPoint.forecast !== null ? (
                <circle
                  cx={xOf(hoverWeek)}
                  cy={yOf(hoverPoint.forecast)}
                  r={4}
                  className="chart-hover-dot chart-hover-dot--forecast"
                />
              ) : null}
            </g>
          ) : null}
        </svg>

        {hoverWeek !== null && hoverPoint ? (
          <div
            className={`chart-tooltip${tooltipPct > 60 ? ' chart-tooltip--left' : ''}`}
            style={{ left: `${tooltipPct}%` }}
          >
            <div className="chart-tooltip__title">{hoverPoint.label}</div>
            <div className="chart-tooltip__row">
              <span className="chart-tooltip__key">
                <span className="tooltip-dot tooltip-dot--plan" />
                Kế hoạch
              </span>
              <span className="tabular">{pctText(hoverPoint.plan)}</span>
            </div>
            <div className="chart-tooltip__row">
              <span className="chart-tooltip__key">
                <span className="tooltip-dot tooltip-dot--actual" />
                Thực tế
              </span>
              <span className="tabular">{pctText(hoverPoint.actual)}</span>
            </div>
            <div className="chart-tooltip__row">
              <span className="chart-tooltip__key">
                <span className="tooltip-dot tooltip-dot--forecast" />
                Dự báo
              </span>
              <span className="tabular">{pctText(hoverPoint.forecast)}</span>
            </div>
          </div>
        ) : null}
      </div>

      <ul className="chart-legend" aria-label="Chú giải biểu đồ">
        <li>
          <span className="legend-line legend-line--plan" aria-hidden="true" />
          Kế hoạch MIDP
        </li>
        <li>
          <span className="legend-line legend-line--actual" aria-hidden="true" />
          Thực tế (đã phát hành)
        </li>
        <li>
          <span className="legend-line legend-line--forecast" aria-hidden="true" />
          Dự báo theo tốc độ 4 tuần gần nhất
        </li>
      </ul>
    </div>
  );
}
