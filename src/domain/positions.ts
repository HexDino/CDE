import { DISCIPLINE_LABELS, GATE_MAP, RETURN_REASON_LABELS } from './kpiDefinitions.ts';
import { fmtDate, fmtInt, fmtNum } from './evaluate.ts';
import { buildRoleWorkspace } from './roleWorkspaces.ts';
import { POSITION_ROLES, positionName } from './roles.ts';
import { roleScopeDiscipline, roleScopeLevel } from './roleScope.ts';
import type {
  DrilldownPayload,
  GateId,
  GateQueueRecord,
  IssueRecord,
  OverdueTaskRecord,
  PositionCategory,
  PositionRole,
  PositionRoleView,
  PositionsView,
  ProjectDataset,
  ReturnEventRecord,
} from './types.ts';

const KCS_GATES: readonly GateId[] = ['C3', 'C5'];

function gateLabel(gate: GateId | null): string {
  return gate ? `${gate} · ${GATE_MAP[gate].name}` : '—';
}

function roleDrillFootnote(role: PositionRole, periodLabel: string): string {
  return `Nguồn: bản ghi gốc kỳ ${periodLabel}. Phạm vi vị trí: ${role.scope}.`;
}

function scopedOverdue(role: PositionRole, ds: ProjectDataset): OverdueTaskRecord[] {
  const codes = new Set(role.scopeCodes ?? []);
  const discipline = roleScopeDiscipline(role);
  const kcsDepartment = role.code === 'KCS_TT' && discipline !== undefined;
  return ds.overdueTasks
    .filter((task) => {
      if (role.scoping === 'org') return true;
      if (role.scoping === 'quality') {
        const kcsGate = task.gate !== null && KCS_GATES.includes(task.gate);
        if (kcsDepartment) return (kcsGate && task.discipline === discipline) || codes.has(task.holderRole);
        return kcsGate || codes.has(task.holderRole);
      }
      if (roleScopeLevel(role) === 'bo-mon' || roleScopeLevel(role) === 'don-vi') {
        return discipline ? task.discipline === discipline && codes.has(task.holderRole) : codes.has(task.holderRole);
      }
      return codes.has(task.holderRole);
    })
    .slice()
    .sort((a, b) => b.daysOverdue - a.daysOverdue || a.id.localeCompare(b.id));
}

function scopedPending(role: PositionRole, ds: ProjectDataset): GateQueueRecord[] {
  const codes = new Set(role.scopeCodes ?? []);
  const discipline = roleScopeDiscipline(role);
  const kcsDepartment = role.code === 'KCS_TT' && discipline !== undefined;
  return ds.gateQueue
    .filter((item) => {
      if (role.scoping === 'org') return true;
      if (role.scoping === 'quality') {
        const kcsGate = KCS_GATES.includes(item.gate);
        if (kcsDepartment) return (kcsGate && item.discipline === discipline) || codes.has(item.holderRole);
        return kcsGate || codes.has(item.holderRole);
      }
      if (roleScopeLevel(role) === 'bo-mon' || roleScopeLevel(role) === 'don-vi') {
        return discipline ? item.discipline === discipline && codes.has(item.holderRole) : codes.has(item.holderRole);
      }
      return codes.has(item.holderRole);
    })
    .slice()
    .sort((a, b) => b.ageDays - a.ageDays || a.docId.localeCompare(b.docId));
}

function scopedIssues(role: PositionRole, ds: ProjectDataset): IssueRecord[] {
  const codes = new Set(role.scopeCodes ?? []);
  const discipline = roleScopeDiscipline(role);
  return ds.issues
    .filter((issue) => {
      if (role.scoping === 'org') return true;
      if (role.scoping === 'quality') {
        return role.code === 'KCS_TT' ? codes.has(issue.assignee) : true;
      }
      if (roleScopeLevel(role) === 'bo-mon' || roleScopeLevel(role) === 'don-vi') {
        return discipline ? issue.discipline === discipline && codes.has(issue.assignee) : codes.has(issue.assignee);
      }
      return codes.has(issue.assignee);
    })
    .slice()
    .sort((a, b) => b.ageDays - a.ageDays || a.id.localeCompare(b.id));
}

function scopedReturns(role: PositionRole, ds: ProjectDataset): ReturnEventRecord[] {
  const all = ds.returns.slice().sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  const level = roleScopeLevel(role);
  const codes = new Set(role.scopeCodes ?? []);
  if (level === 'toan-tct' || level === 'du-an') return all;
  if (level === 'ca-nhan' || level === 'goi-ngoai') {
    return all.filter((item) => Boolean(item.ownerRole && codes.has(item.ownerRole)));
  }
  const discipline = roleScopeDiscipline(role);
  if (discipline) return all.filter((item) => item.discipline === discipline);
  return all.filter((item) => Boolean(item.ownerRole && codes.has(item.ownerRole)));
}

function buildDrills(role: PositionRole, ds: ProjectDataset, periodLabel: string) {
  const overdue = scopedOverdue(role, ds);
  const pending = scopedPending(role, ds);
  const issues = scopedIssues(role, ds);
  const returns = scopedReturns(role, ds);
  const subtitle = `${role.code} · ${role.name} · ${role.scope} · ${periodLabel}`;
  const footnote = roleDrillFootnote(role, periodLabel);

  const overdueDrill: DrilldownPayload = {
    key: `position:${role.code}:overdue`,
    title: 'Việc quá hạn theo vị trí',
    subtitle,
    columns: [
      { key: 'id', label: 'Mã việc' },
      { key: 'title', label: 'Nội dung' },
      { key: 'gate', label: 'Cổng đang giữ' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'holder', label: 'Vị trí giữ' },
      { key: 'overdue', label: 'Quá hạn (ngày)', align: 'right' },
      { key: 'status', label: 'Trạng thái' },
    ],
    rows: overdue.map((task) => ({
      id: task.id,
      tone: 'danger' as const,
      cells: {
        id: task.id,
        title: task.title,
        gate: task.gateLabel || gateLabel(task.gate),
        discipline: DISCIPLINE_LABELS[task.discipline],
        holder: task.holderRole === '—' ? 'Chưa giao' : positionName(task.holderRole),
        overdue: fmtInt(task.daysOverdue),
        status: 'Quá hạn',
      },
    })),
    footnote,
  };

  const pendingDrill: DrilldownPayload = {
    key: `position:${role.code}:pending`,
    title: 'Hồ sơ chờ xử lý tại cổng',
    subtitle,
    columns: [
      { key: 'docId', label: 'Mã hồ sơ' },
      { key: 'title', label: 'Nội dung' },
      { key: 'gate', label: 'Cổng' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'holder', label: 'Vị trí giữ' },
      { key: 'age', label: 'Tuổi tại cổng (ngày)', align: 'right' },
      { key: 'status', label: 'Trạng thái' },
    ],
    rows: pending.map((item) => ({
      id: item.docId,
      tone: 'warn' as const,
      cells: {
        docId: item.docId,
        title: item.title,
        gate: gateLabel(item.gate),
        discipline: DISCIPLINE_LABELS[item.discipline],
        holder: positionName(item.holderRole),
        age: fmtNum(item.ageDays, 0, 1),
        status: 'Chờ xử lý',
      },
    })),
    footnote,
  };

  const issuesDrill: DrilldownPayload = {
    key: `position:${role.code}:issues`,
    title: 'Vấn đề đang mở theo vị trí',
    subtitle,
    columns: [
      { key: 'id', label: 'Mã vấn đề' },
      { key: 'title', label: 'Nội dung' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'assignee', label: 'Người xử lý' },
      { key: 'age', label: 'Tuổi (ngày)', align: 'right' },
      { key: 'status', label: 'Trạng thái' },
    ],
    rows: issues.map((issue) => ({
      id: issue.id,
      tone: issue.ageDays > 20 ? ('danger' as const) : ('warn' as const),
      cells: {
        id: issue.id,
        title: issue.title,
        discipline: DISCIPLINE_LABELS[issue.discipline],
        assignee: positionName(issue.assignee),
        age: fmtNum(issue.ageDays, 0, 1),
        status: issue.ageDays > 20 ? 'Quá hạn' : 'Đang mở',
      },
    })),
    footnote,
  };

  const returnsDrill: DrilldownPayload = {
    key: `position:${role.code}:returns`,
    title: 'Hồ sơ bị trả lại theo vị trí',
    subtitle,
    columns: [
      { key: 'id', label: 'Mã trả lại' },
      { key: 'docId', label: 'Hồ sơ' },
      { key: 'title', label: 'Nội dung' },
      { key: 'gate', label: 'Cổng trả lại' },
      { key: 'discipline', label: 'Bộ môn' },
      { key: 'reason', label: 'Lý do trả lại' },
      { key: 'date', label: 'Ngày trả' },
      { key: 'status', label: 'Trạng thái' },
    ],
    rows: returns.map((item) => ({
      id: item.id,
      tone: 'danger' as const,
      cells: {
        id: item.id,
        docId: item.docId,
        title: item.title,
        gate: gateLabel(item.gate),
        discipline: DISCIPLINE_LABELS[item.discipline],
        reason: `${item.reasonCode} · ${RETURN_REASON_LABELS[item.reasonCode] ?? item.reasonCode}`,
        date: fmtDate(item.date),
        status: 'Bị trả lại',
      },
    })),
    footnote,
  };

  const summary = {
    overdue: overdueDrill.rows.length,
    pending: pendingDrill.rows.length,
    issues: issuesDrill.rows.length,
    returns: returnsDrill.rows.length,
  };

  const drill: Record<PositionCategory, DrilldownPayload> = {
    overdue: overdueDrill,
    pending: pendingDrill,
    issues: issuesDrill,
    returns: returnsDrill,
  };

  return { summary, drill };
}

export function buildPositionsView(ds: ProjectDataset, periodLabel: string): PositionsView {
  const roles: PositionRoleView[] = POSITION_ROLES.map((role) => {
    const drills = buildDrills(role, ds, periodLabel);
    return {
      role,
      ...drills,
      workspace: buildRoleWorkspace(role, ds, drills.summary, drills.drill),
    };
  });
  return { meta: ds.meta, periodLabel, roles };
}
