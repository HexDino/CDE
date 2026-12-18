import type {
  DisciplineOption,
  ExecutiveDashboardView,
  ExecutiveDataset,
  KpiRepository,
  PeriodOption,
  ProjectDashboardView,
  ProjectDataset,
} from '../../domain/types.ts';
import { findDemoUser } from '../../domain/demoUsers.ts';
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

function cacheKey(periodId: string, userId: string | undefined): string {
  return `${periodId}|${userId ?? 'base'}`;
}

function datasetFor(periodId: string, userId?: string): ProjectDataset {
  const id = normalizePeriod(periodId);
  const user = findDemoUser(userId);
  const key = cacheKey(id, user?.id);
  let ds = datasetCache.get(key);
  if (!ds) {
    ds = user ? buildUserProjectDataset(id, user) : buildProjectDataset(id);
    datasetCache.set(key, ds);
  }
  return ds;
}

function execDatasetFor(periodId: string, userId?: string): ExecutiveDataset {
  const id = normalizePeriod(periodId);
  const user = findDemoUser(userId);
  const key = cacheKey(id, user?.id);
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
 * Adapter dữ liệu minh họa. Mỗi vai trò có 3 hồ sơ người dùng demo; khi có `userId`
 * bộ bản ghi gốc được sinh khác nhau theo người dùng và kỳ, nhưng vẫn tuân thủ
 * nguyên tắc số liệu trên mọi thẻ, cổng, biểu đồ được tính từ chính bản ghi gốc.
 */
export const mockKpiRepository: KpiRepository = {
  async listPeriods() {
    return [...PERIODS];
  },

  async listDisciplines() {
    return [...DISCIPLINES];
  },

  async getProjectDashboard({ periodId, discipline, userId }): Promise<ProjectDashboardView> {
    const ds = datasetFor(periodId, userId);
    const prevId = prevPeriodId(ds.meta.periodId);
    const prev = prevId ? datasetFor(prevId, userId) : null;
    return buildProjectView(ds, prev, discipline);
  },

  async getExecutiveDashboard({ periodId, userId }): Promise<ExecutiveDashboardView> {
    return buildExecutiveView(execDatasetFor(periodId, userId));
  },

  async getMyTasks({ periodId }) {
    const ds = datasetFor(periodId);
    return buildMyTasksView(ds, ds.meta.periodLabel);
  },

  async getModelQuality({ periodId, userId }) {
    const ds = datasetFor(periodId, userId);
    return buildModelQualityView(ds, ds.meta.periodLabel);
  },

  async getSearchIndex({ periodId }) {
    const ds = datasetFor(periodId);
    return buildSearchView(ds, ds.meta.periodLabel);
  },

  async getPositions({ periodId, userId }) {
    const ds = datasetFor(periodId, userId);
    return buildPositionsView(ds, ds.meta.periodLabel);
  },
};
