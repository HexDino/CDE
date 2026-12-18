import type {
  PositionRole,
  ProjectDataset,
  RoleDrillRef,
  RolePanelBody,
  RolePanelSpec,
  RoleWorkspace,
} from './types.ts';

export type RoleScopeLevel = 'toan-tct' | 'du-an' | 'bo-mon' | 'don-vi' | 'ca-nhan' | 'goi-ngoai';

const ROLE_SCOPE_LEVEL: Record<string, RoleScopeLevel> = {
  TGD: 'toan-tct',
  PTLT_QLCL: 'toan-tct',
  QLHD: 'du-an',
  QLCL: 'toan-tct',
  GDDH: 'du-an',
  CN_DA: 'du-an',
  CNKS: 'bo-mon',
  CNTK: 'bo-mon',
  BIM_MGR: 'du-an',
  LD_DVSX: 'don-vi',
  TP_DVSX: 'don-vi',
  KCS_TT: 'don-vi',
  PTLT_DVSX: 'don-vi',
  CTTK: 'bo-mon',
  KS_TH: 'ca-nhan',
  BIM_MODELER: 'ca-nhan',
  BIM_COORD: 'bo-mon',
  LD_TP: 'goi-ngoai',
  CNKS_TP: 'goi-ngoai',
  KS_TH_TP: 'goi-ngoai',
  THAM_TRA: 'goi-ngoai',
  THAM_DINH: 'goi-ngoai',
  CDE_ADMIN: 'toan-tct',
  SEC_OFFICER: 'toan-tct',
};

const ROLE_DEPARTMENT_DISCIPLINE: Record<string, PositionRole['discipline']> = {
  KCS_TT: 'CAU',
};

export function roleScopeLevel(role: PositionRole): RoleScopeLevel {
  return ROLE_SCOPE_LEVEL[role.code] ?? 'ca-nhan';
}

export function roleScopeDiscipline(role: PositionRole) {
  return role.discipline ?? ROLE_DEPARTMENT_DISCIPLINE[role.code];
}

function everyNth<T>(items: readonly T[], step: number): T[] {
  return items.filter((_, index) => index % step === 0);
}

/**
 * Trả về tập bản ghi đúng phạm vi nhìn của vai trò:
 * toàn TCT / dự án / bộ môn / đơn vị / cá nhân / gói ngoài.
 * Cấp thấp không bao giờ nhận bản ghi toàn công ty.
 */
export function scopedDatasetForRole(role: PositionRole, ds: ProjectDataset): ProjectDataset {
  const level = roleScopeLevel(role);
  if (level === 'toan-tct' || level === 'du-an') return ds;

  const codes = new Set(role.scopeCodes ?? []);
  const discipline = roleScopeDiscipline(role);

  if (level === 'bo-mon' || level === 'don-vi') {
    if (!discipline) return ds;
    const byDiscipline = <T extends { discipline: ProjectDataset['onTime'][number]['discipline'] }>(items: readonly T[]) =>
      items.filter((item) => item.discipline === discipline);
    return {
      meta: { ...ds.meta },
      onTime: byDiscipline(ds.onTime),
      gateVisits: byDiscipline(ds.gateVisits),
      kcsVisits: byDiscipline(ds.kcsVisits),
      publishedRounds: byDiscipline(ds.publishedRounds),
      overdueTasks: byDiscipline(ds.overdueTasks),
      naming: byDiscipline(ds.naming),
      ifcChecks: byDiscipline(ds.ifcChecks),
      gateQueue: byDiscipline(ds.gateQueue),
      returns: byDiscipline(ds.returns),
      issues: byDiscipline(ds.issues),
      gateCompliance: ds.gateCompliance.map((item) => ({ ...item })),
      midp: { ...ds.midp, points: ds.midp.points.map((point) => ({ ...point })) },
    };
  }

  if (level === 'ca-nhan') {
    return {
      meta: { ...ds.meta },
      onTime: discipline ? everyNth(ds.onTime.filter((item) => item.discipline === discipline), 4) : [],
      gateVisits: discipline ? everyNth(ds.gateVisits.filter((item) => item.discipline === discipline), 4) : [],
      kcsVisits: discipline ? everyNth(ds.kcsVisits.filter((item) => item.discipline === discipline), 4) : [],
      publishedRounds: discipline ? everyNth(ds.publishedRounds.filter((item) => item.discipline === discipline), 4) : [],
      naming: discipline ? everyNth(ds.naming.filter((item) => item.discipline === discipline), 4) : [],
      ifcChecks: discipline ? everyNth(ds.ifcChecks.filter((item) => item.discipline === discipline), 3) : [],
      overdueTasks: ds.overdueTasks.filter((item) => codes.has(item.holderRole)),
      gateQueue: ds.gateQueue.filter((item) => codes.has(item.holderRole)),
      returns: ds.returns.filter((item) => Boolean(item.ownerRole && codes.has(item.ownerRole))),
      issues: ds.issues.filter((item) => codes.has(item.assignee)),
      gateCompliance: ds.gateCompliance.map((item) => ({ ...item })),
      midp: { ...ds.midp, points: ds.midp.points.map((point) => ({ ...point })) },
    };
  }

  return {
    meta: { ...ds.meta },
    onTime: [],
    gateVisits: [],
    kcsVisits: [],
    publishedRounds: [],
    naming: [],
    ifcChecks: [],
    overdueTasks: ds.overdueTasks.filter((item) => codes.has(item.holderRole)),
    gateQueue: ds.gateQueue.filter((item) => codes.has(item.holderRole)),
    returns: ds.returns.filter((item) => Boolean(item.ownerRole && codes.has(item.ownerRole))),
    issues: ds.issues.filter((item) => codes.has(item.assignee)),
    gateCompliance: [],
    midp: { ...ds.midp, points: [] },
  };
}

function isRoleScoped(ref: RoleDrillRef | undefined): boolean {
  return !ref || ref.scope === 'role';
}

function sanitizeBody(body: RolePanelBody): RolePanelBody {
  if (body.kind === 'list') {
    return {
      ...body,
      items: body.items.map((item) =>
        isRoleScoped(item.drill) ? item : { ...item, drill: undefined },
      ),
    };
  }
  if (body.kind === 'bars') {
    return {
      ...body,
      items: body.items.map((item) =>
        isRoleScoped(item.drill) ? item : { ...item, drill: undefined },
      ),
    };
  }
  if (body.kind === 'timeline') {
    return {
      ...body,
      items: body.items.map((item) =>
        isRoleScoped(item.drill) ? item : { ...item, drill: undefined },
      ),
    };
  }
  if (body.kind === 'matrix') {
    return {
      ...body,
      rows: body.rows.map((row) => ({
        ...row,
        cells: row.cells.map((cell) =>
          isRoleScoped(cell.drill) ? cell : { ...cell, drill: undefined },
        ),
      })),
    };
  }
  return body;
}

function sanitizePanel(spec: RolePanelSpec): RolePanelSpec {
  const { action: oldAction, ...rest } = spec;
  const action =
    oldAction && oldAction.drill.scope === 'role'
      ? oldAction
      : undefined;
  return {
    ...rest,
    body: sanitizeBody(spec.body),
    ...(action ? { action } : {}),
  };
}

/**
 * Cấp bộ môn trở xuống chỉ được liên kết tới danh sách khoan sâu trong phạm vi
 * vai trò (`role:*`); bỏ liên kết và biểu đồ toàn dự án/toàn công ty.
 */
export function scopeWorkspaceForRole(role: PositionRole, workspace: RoleWorkspace): RoleWorkspace {
  const level = roleScopeLevel(role);
  if (level === 'toan-tct' || level === 'du-an') return workspace;
  return {
    metrics: workspace.metrics.map((item) =>
      isRoleScoped(item.drill) ? item : { ...item, drill: undefined },
    ),
    functions: workspace.functions.map((tab) => ({
      ...tab,
      panels: tab.panels.map(sanitizePanel),
      visuals: [],
    })),
  };
}
