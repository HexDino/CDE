import type {
  DisciplineOption,
  ExecutiveDashboardView,
  KpiRepository,
  PeriodOption,
  ProjectDashboardView,
  ProjectDataset,
} from '../../domain/types.ts';
import { buildExecutiveView, buildProjectView } from '../../domain/evaluate.ts';
import { buildModelQualityView, buildMyTasksView, buildSearchView } from '../../domain/pages.ts';
import { buildPositionsView } from '../../domain/positions.ts';
import {
  PERIOD_IDS,
  PERIOD_META,
  buildExecutiveDataset,
  buildProjectDataset,
} from './fixtures.ts';

const PERIODS: PeriodOption[] = PERIOD_IDS.map((id) => ({ id, label: PERIOD_META[id].label }));

const DISCIPLINES: DisciplineOption[] = [
  { id: 'ALL', label: 'Tất cả bộ môn' },
  { id: 'CAU', label: 'Cầu' },
  { id: 'DUONG', label: 'Đường' },
  { id: 'HAM', label: 'Hầm' },
];

const datasetCache = new Map<string, ProjectDataset>();

function normalizePeriod(periodId: string): string {
  return PERIOD_IDS.includes(periodId as (typeof PERIOD_IDS)[number]) ? periodId : PERIOD_IDS[0];
}

function datasetFor(periodId: string): ProjectDataset {
  const id = normalizePeriod(periodId);
  let ds = datasetCache.get(id);
  if (!ds) {
    ds = buildProjectDataset(id);
    datasetCache.set(id, ds);
  }
  return ds;
}

function prevPeriodId(periodId: string): string | null {
  const idx = PERIOD_IDS.indexOf(periodId as (typeof PERIOD_IDS)[number]);
  if (idx < 0) return null;
  return PERIOD_IDS[idx + 1] ?? null;
}

/**
 * Adapter dữ liệu minh họa. Số liệu trên mọi thẻ, cổng, biểu đồ được tính từ chính
 * các bản ghi gốc bên dưới bằng `buildProjectView` / `buildExecutiveView`, nên danh sách
 * khoan sâu luôn khớp 100% với con số hiển thị.
 */
export const mockKpiRepository: KpiRepository = {
  async listPeriods() {
    return [...PERIODS];
  },

  async listDisciplines() {
    return [...DISCIPLINES];
  },

  async getProjectDashboard({ periodId, discipline }): Promise<ProjectDashboardView> {
    const ds = datasetFor(periodId);
    const prevId = prevPeriodId(ds.meta.periodId);
    const prev = prevId ? datasetFor(prevId) : null;
    return buildProjectView(ds, prev, discipline);
  },

  async getExecutiveDashboard({ periodId }): Promise<ExecutiveDashboardView> {
    const id = normalizePeriod(periodId);
    return buildExecutiveView(buildExecutiveDataset(id));
  },

  async getMyTasks({ periodId }) {
    const ds = datasetFor(periodId);
    return buildMyTasksView(ds, ds.meta.periodLabel);
  },

  async getModelQuality({ periodId }) {
    const ds = datasetFor(periodId);
    return buildModelQualityView(ds, ds.meta.periodLabel);
  },

  async getSearchIndex({ periodId }) {
    const ds = datasetFor(periodId);
    return buildSearchView(ds, ds.meta.periodLabel);
  },

  async getPositions({ periodId }) {
    const ds = datasetFor(periodId);
    return buildPositionsView(ds, ds.meta.periodLabel);
  },
};
