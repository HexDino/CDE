import type {
  DemoUser,
  DisciplineOption,
  ExecutiveDashboardView,
  ExecutiveDataset,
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
import { buildUserExecutiveDataset, buildUserProjectDataset } from './userVariants.ts';

const PERIODS: PeriodOption[] = PERIOD_IDS.map((id) => ({ id, label: PERIOD_META[id].label }));

const DISCIPLINES: DisciplineOption[] = [
  { id: 'ALL', label: 'Tất cả bộ môn' },
  { id: 'CAU', label: 'Cầu' },
  { id: 'DUONG', label: 'Đường' },
  { id: 'HAM', label: 'Hầm' },
];

const datasetCache = new Map<string, ProjectDataset>();
const execCache = new Map<string, ExecutiveDataset>();

function normalizePeriod(periodId: string): string {
  return PERIOD_IDS.includes(periodId as (typeof PERIOD_IDS)[number]) ? periodId : PERIOD_IDS[0];
}

function cacheKey(periodId: string, user: DemoUser | undefined): string {
  return `${periodId}|${user?.id ?? 'base'}`;
}

function datasetFor(periodId: string, user?: DemoUser): ProjectDataset {
  const id = normalizePeriod(periodId);
  const key = cacheKey(id, user);
  let ds = datasetCache.get(key);
  if (!ds) {
    ds = user ? buildUserProjectDataset(id, user) : buildProjectDataset(id);
    datasetCache.set(key, ds);
  }
  return ds;
}

function execDatasetFor(periodId: string, user?: DemoUser): ExecutiveDataset {
  const id = normalizePeriod(periodId);
  const key = cacheKey(id, user);
  let ds = execCache.get(key);
  if (!ds) {
    ds = user ? buildUserExecutiveDataset(id, user) : buildExecutiveDataset(id);
    execCache.set(key, ds);
  }
  return ds;
}

function prevPeriodId(periodId: string): string | null {
  const idx = PERIOD_IDS.indexOf(periodId as (typeof PERIOD_IDS)[number]);
  if (idx < 0) return null;
  return PERIOD_IDS[idx + 1] ?? null;
}

/**
 * Adapter dữ liệu minh họa. Hồ sơ người dùng đến từ họ tên đã nhập ở popup vào vai trò;
 * bản ghi gốc được sinh khác nhau theo hồ sơ và kỳ nhưng vẫn tuân thủ nguyên tắc số liệu
 * trên mọi thẻ, cổng, biểu đồ đều được tính từ chính bản ghi gốc.
 */
export const mockKpiRepository: KpiRepository = {
  async listPeriods() {
    return [...PERIODS];
  },

  async listDisciplines() {
    return [...DISCIPLINES];
  },

  async getProjectDashboard({ periodId, discipline, user }): Promise<ProjectDashboardView> {
    const ds = datasetFor(periodId, user);
    const prevId = prevPeriodId(ds.meta.periodId);
    const prev = prevId ? datasetFor(prevId, user) : null;
    return buildProjectView(ds, prev, discipline);
  },

  async getExecutiveDashboard({ periodId, user }): Promise<ExecutiveDashboardView> {
    return buildExecutiveView(execDatasetFor(periodId, user));
  },

  async getMyTasks({ periodId }) {
    const ds = datasetFor(periodId);
    return buildMyTasksView(ds, ds.meta.periodLabel);
  },

  async getModelQuality({ periodId, user }) {
    const ds = datasetFor(periodId, user);
    return buildModelQualityView(ds, ds.meta.periodLabel);
  },

  async getSearchIndex({ periodId }) {
    const ds = datasetFor(periodId);
    return buildSearchView(ds, ds.meta.periodLabel);
  },

  async getPositions({ periodId, user }) {
    const ds = datasetFor(periodId, user);
    return buildPositionsView(ds, ds.meta.periodLabel);
  },
};
