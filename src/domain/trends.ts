import type {
  ModelQualityView,
  ProjectDashboardView,
  RoleTrendPoint,
  RoleTrendsView,
} from './types.ts';

/*
 * Chuỗi 8 tuần cho dashboard vai trò, lấy cảm hứng từ các bảng điều khiển CDE:
 * xu hướng phát hành đúng hạn (Aconex/ACC), đạt lần đầu KCS, tồn hàng đợi và
 * chất lượng dữ liệu (ProjectWise/Forma). Điểm cuối tuần hiện tại luôn lấy đúng
 * số liệu gốc của kỳ đang xem để không lệch với thẻ KPI và danh sách khoan sâu.
 */

const WEEK_COUNT = 8;

const WEEK_OFFSETS: Record<Exclude<keyof RoleTrendPoint, 'week'>, readonly number[]> = {
  onTime: [9, 6, 8, 5, 4, 2, 3, 0],
  firstPass: [4, -2, 1, -3, -4, 0, -2, 0],
  overdue: [-4, -3, -5, -2, -1, 2, 0, 0],
  pending: [-8, -6, -10, -4, -2, -3, -1, 0],
  naming: [-3, -2, -2, -1, -1, 0, -1, 0],
  ifc: [-4, -3, -2, -2, -1, -1, 0, 0],
};

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function clampCount(value: number): number {
  return Math.max(0, Math.round(value));
}

function endWeekOf(periodId: string): number {
  const match = /T(\d+)$/.exec(periodId);
  return match ? Number(match[1]) : 51;
}

function kpiValue(project: ProjectDashboardView, id: string): number | null {
  const kpi = project.kpis.find((item) => item.id === id);
  return kpi ? kpi.meter.value : null;
}

export function buildRoleTrends(
  project: ProjectDashboardView,
  quality: ModelQualityView,
): RoleTrendsView {
  const overdue = project.drill.overdue.rows.length;
  const pending = project.gateQueue.reduce((sum, bucket) => sum + bucket.count, 0);
  const latest = {
    onTime: clampPercent(kpiValue(project, 'on_time') ?? 0),
    firstPass: clampPercent(kpiValue(project, 'first_pass') ?? 0),
    overdue: clampCount(overdue),
    pending: clampCount(pending),
    naming: clampPercent(quality.naming.rate ?? 0),
    ifc: clampPercent(quality.ifc.rate ?? 0),
  };

  const endWeek = endWeekOf(project.meta.periodId);
  const points: RoleTrendPoint[] = Array.from({ length: WEEK_COUNT }, (_, index) => {
    const week = `T${endWeek - (WEEK_COUNT - 1 - index)}`;
    return {
      week,
      onTime: clampPercent(latest.onTime + WEEK_OFFSETS.onTime[index]),
      firstPass: clampPercent(latest.firstPass + WEEK_OFFSETS.firstPass[index]),
      overdue: clampCount(latest.overdue + WEEK_OFFSETS.overdue[index]),
      pending: clampCount(latest.pending + WEEK_OFFSETS.pending[index]),
      naming: clampPercent(latest.naming + WEEK_OFFSETS.naming[index]),
      ifc: clampPercent(latest.ifc + WEEK_OFFSETS.ifc[index]),
    };
  });

  return {
    meta: project.meta,
    periodLabel: project.periodLabel,
    points,
  };
}
