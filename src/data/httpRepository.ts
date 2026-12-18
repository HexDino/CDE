import type {
  DemoUser,
  Discipline,
  DisciplineOption,
  ExecutiveDashboardView,
  KpiRepository,
  ModelQualityView,
  MyTasksView,
  PeriodOption,
  PositionsView,
  ProjectDashboardView,
  SearchView,
} from '../domain/types.ts';

/**
 * Adapter HTTP cho backend thật. Cùng chữ ký `KpiRepository` với adapter mock nên chỉ cần
 * đổi nơi chọn repository (xem `src/data/repository.ts`) khi backend sẵn sàng.
 *
 * Hợp đồng dự kiến:
 *   GET {base}/api/v1/dashboard/periods
 *   GET {base}/api/v1/dashboard/disciplines
 *   GET {base}/api/v1/dashboard/project?period={id}&discipline={ALL|CAU|DUONG|HAM}&user={user.id}
 *   GET {base}/api/v1/dashboard/executive?period={id}&user={user.id}
 *   GET {base}/api/v1/dashboard/my-tasks?period={id}
 *   GET {base}/api/v1/dashboard/model-quality?period={id}&user={user.id}
 *   GET {base}/api/v1/dashboard/search?period={id}
 *   GET {base}/api/v1/dashboard/positions?period={id}&user={user.id}
 */
export class HttpKpiRepository implements KpiRepository {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async getJson<T>(path: string): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
    });
    if (!res.ok) {
      throw new Error(`Máy chủ trả về lỗi ${res.status} khi tải ${path}`);
    }
    return (await res.json()) as T;
  }

  listPeriods(): Promise<PeriodOption[]> {
    return this.getJson<PeriodOption[]>('/api/v1/dashboard/periods');
  }

  listDisciplines(): Promise<DisciplineOption[]> {
    return this.getJson<DisciplineOption[]>('/api/v1/dashboard/disciplines');
  }

  getProjectDashboard(params: {
    periodId: string;
    discipline: Discipline | 'ALL';
    user?: DemoUser;
  }): Promise<ProjectDashboardView> {
    const qs = new URLSearchParams({ period: params.periodId, discipline: params.discipline });
    if (params.user) qs.set('user', params.user.id);
    return this.getJson<ProjectDashboardView>(`/api/v1/dashboard/project?${qs.toString()}`);
  }

  getExecutiveDashboard(params: { periodId: string; user?: DemoUser }): Promise<ExecutiveDashboardView> {
    const qs = new URLSearchParams({ period: params.periodId });
    if (params.user) qs.set('user', params.user.id);
    return this.getJson<ExecutiveDashboardView>(`/api/v1/dashboard/executive?${qs.toString()}`);
  }

  getMyTasks(params: { periodId: string }): Promise<MyTasksView> {
    const qs = new URLSearchParams({ period: params.periodId });
    return this.getJson<MyTasksView>(`/api/v1/dashboard/my-tasks?${qs.toString()}`);
  }

  getModelQuality(params: { periodId: string; user?: DemoUser }): Promise<ModelQualityView> {
    const qs = new URLSearchParams({ period: params.periodId });
    if (params.user) qs.set('user', params.user.id);
    return this.getJson<ModelQualityView>(`/api/v1/dashboard/model-quality?${qs.toString()}`);
  }

  getSearchIndex(params: { periodId: string }): Promise<SearchView> {
    const qs = new URLSearchParams({ period: params.periodId });
    return this.getJson<SearchView>(`/api/v1/dashboard/search?${qs.toString()}`);
  }

  getPositions(params: { periodId: string; user?: DemoUser }): Promise<PositionsView> {
    const qs = new URLSearchParams({ period: params.periodId });
    if (params.user) qs.set('user', params.user.id);
    return this.getJson<PositionsView>(`/api/v1/dashboard/positions?${qs.toString()}`);
  }
}
