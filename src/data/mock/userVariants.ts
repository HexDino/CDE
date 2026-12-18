import { GATE_MAP } from '../../domain/kpiDefinitions.ts';
import { POSITION_BY_CODE } from '../../domain/roles.ts';
import { roleScopeDiscipline, roleScopeLevel } from '../../domain/roleScope.ts';
import type {
  DemoUser,
  Discipline,
  ExecutiveDataset,
  GateId,
  GateQueueRecord,
  GateVisitRecord,
  IfcCheckRecord,
  IssueRecord,
  KcsVisitRecord,
  KpiId,
  KpiSnapshot,
  NamingSubmissionRecord,
  OnTimeRecord,
  OverdueTaskRecord,
  ProjectDataset,
  PublishedRoundRecord,
  ReturnEventRecord,
} from '../../domain/types.ts';
import { buildExecutiveDataset, buildProjectDataset } from './fixtures.ts';

type Rng = () => number;

const DISCIPLINES: readonly Discipline[] = ['CAU', 'DUONG', 'HAM'];
const GATES: readonly GateId[] = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9'];
const RETURN_GATES: readonly GateId[] = ['C1', 'C2', 'C3', 'C4', 'C5'];
const REASONS = ['R01', 'R02', 'R03', 'R04', 'R05'];
const RETURN_WEEKS = ['T48/2026', 'T49/2026', 'T50/2026', 'T51/2026'];
const VIOLATIONS = [
  'Thiếu trường Mã dự án',
  'Tên tệp sai quy tắc đặt tên',
  'Thiếu mã bộ môn (ROLE)',
  'Thiếu trường Rev.',
  'Thiếu trường Cấp phê duyệt',
];
const HOLDER_POOL = [
  'KS_TH',
  'CTTK',
  'CN_DA',
  'CNKS',
  'CNTK',
  'BIM_MGR',
  'BIM_COORD',
  'BIM_MODELER',
  'LD_DVSX',
  'TP_DVSX',
  'KCS_TT',
  'QLCL',
  'PTLT_DVSX',
  'THAM_TRA',
  'THAM_DINH',
  'LĐ TT',
];
const UNIT_POOL = ['TT Cầu', 'TT Đường', 'TT Hầm', 'QLCL', 'CoreBIM'];
const KPI_IDS: readonly KpiId[] = [
  'on_time',
  'cycle_time',
  'first_pass',
  'revisions',
  'overdue',
  'naming',
  'ifc',
];

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function makeRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function int(rng: Rng, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pick<T>(rng: Rng, values: readonly T[]): T {
  return values[Math.floor(rng() * values.length)] ?? values[0];
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function indexSet(rng: Rng, total: number, count: number): Set<number> {
  const set = new Set<number>();
  const target = Math.min(total, count);
  let guard = 0;
  while (set.size < target && guard < target * 20) {
    set.add(int(rng, 0, total - 1));
    guard += 1;
  }
  while (set.size < target) set.add(set.size);
  return set;
}

function addDaysIso(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function codeForDiscipline(discipline: Discipline): string {
  if (discipline === 'CAU') return 'KC';
  if (discipline === 'DUONG') return 'DU';
  return 'HM';
}

function personalGate(roleCode: string, rng: Rng): GateId {
  if (roleCode === 'KCS_TT' || roleCode === 'QLCL' || roleCode === 'PTLT_QLCL') {
    return rng() < 0.5 ? 'C3' : 'C5';
  }
  if (roleCode === 'THAM_TRA') return 'C7';
  if (roleCode === 'THAM_DINH') return 'C8';
  return pick(rng, ['C1', 'C2', 'C3', 'C4'] as const);
}

function snapshotFor(
  id: KpiId,
  base: KpiSnapshot,
  rng: Rng,
  deltas: { onTime: number; firstPass: number; overdue: number },
): KpiSnapshot {
  switch (id) {
    case 'on_time':
      return { ...base, value: clampNumber((base.value ?? 82) + deltas.onTime, 52, 99) };
    case 'cycle_time': {
      const factor = 0.82 + rng() * 0.42;
      return {
        ...base,
        value: round1(clampNumber((base.value ?? 3.2) * factor, 1.2, 7.4)),
        p90: round1(clampNumber((base.p90 ?? 5) * factor, 2, 17)),
      };
    }
    case 'first_pass':
      return { ...base, value: clampNumber((base.value ?? 68) + deltas.firstPass, 38, 94) };
    case 'revisions':
      return {
        ...base,
        value: round1(clampNumber((base.value ?? 1.5) * (0.86 + rng() * 0.34), 1.1, 2.8)),
      };
    case 'overdue': {
      const value = Math.max(0, (base.value ?? 0) + deltas.overdue);
      const over10 = Math.max(
        0,
        Math.min(value, (base.over10 ?? 0) + (deltas.overdue > 2 ? 2 : deltas.overdue < -2 ? -1 : 0)),
      );
      return { ...base, value, over10 };
    }
    case 'naming':
      return { ...base, value: clampNumber((base.value ?? 95) + int(rng, -6, 4), 78, 100) };
    case 'ifc':
      return base.value === null
        ? { ...base, value: null }
        : { ...base, value: clampNumber(base.value + int(rng, -10, 9), 35, 98) };
  }
}

export function buildUserProjectDataset(periodId: string, user: DemoUser): ProjectDataset {
  const base = buildProjectDataset(periodId);
  const role = POSITION_BY_CODE[user.roleCode];
  /* Bộ bản ghi gốc chỉ phụ thuộc họ tên + kỳ để mọi vai trò cùng một người nhìn thấy
     các lát cắt lồng nhau của cùng một tập dữ liệu; vai trò chỉ quyết định phần được giao. */
  const nameKey = user.name.toLocaleLowerCase('vi');
  const rng = makeRng(hashSeed(`${nameKey}|project|${periodId}`));
  const roleRng = makeRng(hashSeed(`${user.id}|role|${periodId}`));
  const personalCode = role?.scopeCodes?.[0] ?? role?.code ?? user.roleCode;
  const roleDiscipline = role ? roleScopeDiscipline(role) : undefined;
  const personalOwner = role
    ? roleScopeLevel(role) === 'ca-nhan' || (role.scoping === 'own' && !roleDiscipline)
    : false;
  const suffix = `u${hashSeed(nameKey).toString(36)}`;


  /* Hồ sơ theo hạn phát hành */
  const docCount = int(rng, 17, 27);
  const lateCount = Math.min(docCount, int(rng, 2, 7));
  const lateIndexes = indexSet(rng, docCount, lateCount);
  const onTime: OnTimeRecord[] = Array.from({ length: docCount }, (_, i) => {
    const src = base.onTime[i % base.onTime.length];
    const late = lateIndexes.has(i);
    const daysLate = late ? int(rng, 1, 9) : 0;
    const plannedDate = addDaysIso('2026-11-02', i * 2);
    const publishedDate = late ? addDaysIso(plannedDate, daysLate) : addDaysIso(plannedDate, -1);
    const gate = late ? pick(rng, ['C1', 'C2', 'C3', 'C4', 'C5'] as const) : null;
    return {
      id: `TEDI-${suffix}-${String(1000 + i)}`,
      title: src.title,
      discipline: src.discipline,
      plannedDate,
      publishedDate,
      onTime: !late,
      daysLate,
      holdingGate: gate,
      holderRole: late ? pick(rng, HOLDER_POOL) : '—',
      holderUnit: late ? pick(rng, UNIT_POOL) : '—',
    };
  });

  /* Lượt qua cổng */
  const visitCount = int(rng, 15, 24);
  const gateVisits: GateVisitRecord[] = Array.from({ length: visitCount }, (_, i) => {
    const src = base.gateVisits[i % base.gateVisits.length];
    const workingDays = round1(1 + rng() * 8.4);
    const entered = addDaysIso('2026-11-10', i);
    return {
      id: `VIS-${suffix}-${String(i + 1).padStart(3, '0')}`,
      docId: `TEDI-${suffix}-V-${String(i + 1).padStart(3, '0')}`,
      title: src.title,
      discipline: src.discipline,
      gate: pick(rng, GATES),
      enteredDate: entered,
      completedDate: addDaysIso(entered, Math.max(1, Math.round(workingDays))),
      workingDays,
      result: rng() < 0.18 ? 'returned' : 'approved',
      slaDays: src.slaDays,
    };
  });

  /* Lượt KCS */
  const kcsCount = int(rng, 18, 30);
  const kcsFailCount = Math.min(kcsCount - 2, int(rng, 4, Math.ceil(kcsCount * 0.45)));
  const kcsFailIndexes = indexSet(rng, kcsCount, kcsFailCount);
  const kcsVisits: KcsVisitRecord[] = Array.from({ length: kcsCount }, (_, i) => {
    const src = base.kcsVisits[i % base.kcsVisits.length];
    const failed = kcsFailIndexes.has(i);
    return {
      id: `KCS-${suffix}-${periodId}-${String(i + 1).padStart(3, '0')}`,
      docId: `TEDI-${suffix}-K-${String(i + 1).padStart(3, '0')}`,
      title: src.title,
      discipline: pick(rng, DISCIPLINES),
      gate: rng() < 0.55 ? 'C3' : 'C5',
      firstPass: !failed,
      reasonCode: failed ? pick(rng, REASONS) : null,
      date: addDaysIso('2026-11-18', i),
    };
  });
  if (roleDiscipline) {
    const firstPassIndex = kcsVisits.findIndex((item) => item.firstPass);
    kcsVisits.forEach((item, i) => {
      if (!item.firstPass || i < 8 || i === firstPassIndex) item.discipline = roleDiscipline;
    });
  }

  /* Vòng trình duyệt */
  const publishedCount = int(rng, 18, 30);
  const publishedRounds: PublishedRoundRecord[] = Array.from({ length: publishedCount }, (_, i) => {
    const src = base.publishedRounds[i % base.publishedRounds.length];
    const toss = rng();
    const rounds = toss < 0.55 ? 1 : toss < 0.86 ? 2 : 3;
    return {
      id: `PUB-${suffix}-${String(i + 1).padStart(3, '0')}`,
      docId: `TEDI-${suffix}-P-${String(i + 1).padStart(3, '0')}`,
      title: src.title,
      discipline: pick(rng, DISCIPLINES),
      rounds,
      publishedDate: addDaysIso('2026-11-20', i),
    };
  });

  /* Việc quá hạn */
  const overdueCount = int(rng, 8, 19);
  const overdueTasks: OverdueTaskRecord[] = Array.from({ length: overdueCount }, (_, i) => {
    const src = base.overdueTasks[i % base.overdueTasks.length];
    const gate = rng() < 0.5 ? null : pick(rng, ['C1', 'C2', 'C3', 'C4', 'C5'] as const);
    return {
      id: `TASK-${suffix}-${String(i + 1).padStart(2, '0')}`,
      title: src.title,
      docId: src.isDocument ? `TEDI-${suffix}-T-${String(i + 1).padStart(3, '0')}` : null,
      revision: src.isDocument ? `P0${1 + (i % 4)}` : null,
      gate,
      gateLabel: gate ? `${gate} · ${GATE_MAP[gate].name}` : '—',
      holderRole: pick(rng, HOLDER_POOL),
      holderUnit: pick(rng, UNIT_POOL),
      discipline: src.discipline,
      daysOverdue: int(rng, 1, 18),
      isDocument: src.isDocument,
    };
  });
  const personalOverdue =
    role?.scoping === 'org' ? 0 : Math.min(overdueCount, int(roleRng, 1, 5));
  for (let i = 0; i < personalOverdue; i += 1) {
    const task = overdueTasks[i];
    const gate = personalGate(user.roleCode, roleRng);
    task.gate = gate;
    task.gateLabel = `${gate} · ${GATE_MAP[gate].name}`;
    task.holderRole = personalCode;
    task.holderUnit = user.unit;
    if (roleDiscipline) task.discipline = roleDiscipline;
  }

  /* Đặt tên, metadata */
  const namingCount = int(rng, 104, 146);
  const blockedCount = Math.min(namingCount, int(rng, 3, 10));
  const blockedIndexes = indexSet(rng, namingCount, blockedCount);
  const naming: NamingSubmissionRecord[] = Array.from({ length: namingCount }, (_, i) => {
    const src = base.naming[i % base.naming.length];
    const blocked = blockedIndexes.has(i);
    const day = String(int(rng, 1, 15)).padStart(2, '0');
    const hh = String(int(rng, 8, 17)).padStart(2, '0');
    const mm = String(int(rng, 0, 59)).padStart(2, '0');
    return {
      id: `SUB-${suffix}-${String(i + 1).padStart(3, '0')}`,
      docId: `TEDI-${suffix}-N-${String(i + 1).padStart(3, '0')}`,
      title: src.title,
      discipline: pick(rng, DISCIPLINES),
      firstAttemptPassed: !blocked,
      violation: blocked ? pick(rng, VIOLATIONS) : null,
      submittedAt: `2026-12-${day} ${hh}:${mm}`,
    };
  });
  const roleNamingFloor = roleDiscipline ? Math.min(namingCount, int(roleRng, 12, 24)) : 0;
  for (let i = 0; i < namingCount; i += 1) {
    const item = naming[i];
    const owned = personalOwner && (!item.firstAttemptPassed || i < 12);
    if (owned) {
      item.ownerRole = personalCode;
      if (roleDiscipline) item.discipline = roleDiscipline;
    } else if (roleDiscipline && i < roleNamingFloor) {
      item.discipline = roleDiscipline;
    }
  }

  /* Kiểm tra IFC */
  const ifcCount = int(rng, 23, 38);
  const ifcFailCount = Math.min(ifcCount, int(rng, 3, 11));
  const ifcFailIndexes = indexSet(rng, ifcCount, ifcFailCount);
  const ifcChecks: IfcCheckRecord[] = Array.from({ length: ifcCount }, (_, i) => {
    const src = base.ifcChecks[i % base.ifcChecks.length];
    const passed = !ifcFailIndexes.has(i);
    const discipline = pick(rng, DISCIPLINES);
    return {
      id: `IFC-${suffix}-${String(i + 1).padStart(3, '0')}`,
      file: `TEDI-${codeForDiscipline(discipline)}-MH-${suffix}-${String(2000 + i)}.ifc`,
      discipline,
      ruleSet: src.ruleSet,
      ruleVersion: src.ruleVersion,
      objects: int(rng, 2400, 4800),
      blockingErrors: passed ? 0 : int(rng, 10, 74),
      passed,
    };
  });
  const roleIfcFloor = roleDiscipline ? Math.min(ifcCount, int(roleRng, 8, 16)) : 0;
  for (let i = 0; i < ifcCount; i += 1) {
    const item = ifcChecks[i];
    const owned = personalOwner && (!item.passed || i < 8);
    if (owned) {
      item.ownerRole = personalCode;
      if (roleDiscipline) {
        item.discipline = roleDiscipline;
        item.file = item.file.replace(/TEDI-[A-Z]{2}-MH-/, `TEDI-${codeForDiscipline(roleDiscipline)}-MH-`);
      }
    } else if (roleDiscipline && i < roleIfcFloor) {
      item.discipline = roleDiscipline;
    }
  }

  /* Hàng đợi tại cổng */
  const queueCount = int(rng, 36, 86);
  const gateQueue: GateQueueRecord[] = Array.from({ length: queueCount }, (_, i) => {
    const src = base.gateQueue[i % base.gateQueue.length];
    return {
      docId: `TEDI-${suffix}-Q-${String(i + 1).padStart(3, '0')}`,
      title: src.title,
      discipline: pick(rng, DISCIPLINES),
      gate: pick(rng, GATES),
      ageDays: round1(0.5 + rng() * 19),
      holderRole: pick(rng, HOLDER_POOL),
      holderUnit: pick(rng, UNIT_POOL),
    };
  });
  const personalQueue =
    role?.scoping === 'org' ? 0 : Math.min(queueCount, int(roleRng, 3, 11));
  for (let i = 0; i < personalQueue; i += 1) {
    const item = gateQueue[i];
    item.gate = personalGate(user.roleCode, roleRng);
    item.holderRole = personalCode;
    item.holderUnit = user.unit;
    if (roleDiscipline) item.discipline = roleDiscipline;
  }

  /* Lượt trả lại */
  const returnsCount = int(rng, 18, 40);
  const returns: ReturnEventRecord[] = Array.from({ length: returnsCount }, (_, i) => {
    const src = base.returns[i % base.returns.length];
    return {
      id: `RET-${suffix}-${String(i + 1).padStart(3, '0')}`,
      docId: `TEDI-${suffix}-R-${String(i + 1).padStart(3, '0')}`,
      title: src.title,
      discipline: pick(rng, DISCIPLINES),
      gate: pick(rng, RETURN_GATES),
      reasonCode: pick(rng, REASONS),
      weekLabel: pick(rng, RETURN_WEEKS),
      date: addDaysIso('2026-11-23', int(rng, 0, 27)),
    };
  });
  const personalReturnCount = personalOwner ? Math.min(returnsCount, int(roleRng, 2, 6)) : 0;
  const roleReturnFloor = roleDiscipline ? Math.min(returnsCount, int(roleRng, 3, 8)) : 0;
  for (let i = 0; i < returnsCount; i += 1) {
    const item = returns[i];
    if (personalReturnCount > 0 && i < personalReturnCount) {
      item.ownerRole = personalCode;
      if (roleDiscipline) item.discipline = roleDiscipline;
    } else if (roleDiscipline && i < roleReturnFloor) {
      item.discipline = roleDiscipline;
    }
  }

  /* Vấn đề mở */
  const issueCount = int(rng, 11, 28);
  const issues: IssueRecord[] = Array.from({ length: issueCount }, (_, i) => {
    const src = base.issues[i % base.issues.length];
    const ageDays = int(rng, 1, 30);
    return {
      id: `ISS-${suffix}-${String(i + 1).padStart(3, '0')}`,
      title: src.title,
      discipline: pick(rng, DISCIPLINES),
      assignee: pick(rng, HOLDER_POOL),
      ageDays,
      openedDate: addDaysIso('2026-12-16', -ageDays),
    };
  });
  const personalIssues =
    role?.scoping === 'org' ? 0 : Math.min(issueCount, int(roleRng, 1, 6));
  for (let i = 0; i < personalIssues; i += 1) {
    const issue = issues[i];
    issue.assignee = personalCode;
    if (roleDiscipline) issue.discipline = roleDiscipline;
  }

  /* Cổng quản trị + MIDP */
  const g4Missing = int(rng, 1, 4);
  const gateCompliance = base.gateCompliance.map((item) =>
    item.code === 'G4'
      ? {
          ...item,
          status: 'warn' as const,
          valueLabel: `${g4Missing} gói thiếu`,
          detail: `${g4Missing} gói hồ sơ phát hành thiếu mã mục đích phát hành (POI)`,
        }
      : { ...item },
  );

  const factor = 0.84 + rng() * 0.18;
  const midp = {
    ...base.midp,
    points: base.midp.points.map((point) => ({
      ...point,
      actual:
        point.actual === null
          ? null
          : Math.min(100, round1(point.actual * factor)),
    })),
  };

  return {
    meta: {
      ...base.meta,
      projectName: `${base.meta.projectName} · ${user.unit}`,
      center: user.unit,
      source: `${base.meta.source} · hồ sơ ${user.name}`,
    },
    onTime,
    gateVisits,
    kcsVisits,
    publishedRounds,
    overdueTasks,
    naming,
    ifcChecks,
    gateQueue,
    returns,
    issues,
    gateCompliance,
    midp,
  };
}

export function buildUserExecutiveDataset(periodId: string, user: DemoUser): ExecutiveDataset {
  const base = buildExecutiveDataset(periodId);
  const rng = makeRng(hashSeed(`${user.id}|exec|${periodId}`));
  const suffix = user.id.replace(/[^A-Za-z0-9]/g, '');

  const onTimeDelta = int(rng, -6, 5);
  const firstPassDelta = int(rng, -7, 6);
  const projects = base.projects.map((project) => {
    const projectOnTime = int(rng, -5, 5);
    const projectFirstPass = int(rng, -6, 6);
    const projectOverdue = int(rng, -4, 6);
    const snapshot = {} as Record<KpiId, KpiSnapshot>;
    for (const id of KPI_IDS) {
      const deltas =
        id === 'on_time'
          ? { onTime: projectOnTime, firstPass: 0, overdue: 0 }
          : id === 'first_pass'
            ? { onTime: 0, firstPass: projectFirstPass, overdue: 0 }
            : id === 'overdue'
              ? { onTime: 0, firstPass: 0, overdue: projectOverdue }
              : { onTime: 0, firstPass: 0, overdue: 0 };
      snapshot[id] = snapshotFor(id, project.snapshot[id], rng, deltas);
    }
    return { ...project, snapshot };
  });

  const centerQueue = base.centerQueue.map((group, groupIndex) => {
    const count = Math.max(4, Math.round(group.count * (0.68 + rng() * 0.42)));
    const records = Array.from({ length: count }, (_, j) => {
      const src = group.records[j % group.records.length];
      return {
        ...src,
        id: `CQ-${suffix}-${groupIndex + 1}-${String(j + 1).padStart(3, '0')}`,
        ageDays: Math.max(1, src.ageDays + int(rng, -3, 3)),
      };
    });
    return { ...group, count, records };
  });

  const centerDiscipline: Record<string, Discipline> = {
    'TT Cầu': 'CAU',
    'TT Đường': 'DUONG',
    'TT Hầm': 'HAM',
    'KCS TCT': 'CAU',
  };
  const pendingRecords = centerQueue.flatMap((group) =>
    group.records.map((record) => ({
      id: record.id,
      title: record.title,
      discipline: centerDiscipline[group.center] ?? 'CAU',
      center: group.center,
      gate: record.gate,
      ageDays: record.ageDays,
      holderRole: record.gate === 'C5' ? 'QLCL' : 'CNTK',
    })),
  );

  const trend = base.trend.map((point, index) => ({
    ...point,
    onTime: clampNumber(point.onTime + onTimeDelta + (index % 3 === 0 ? int(rng, -2, 2) : 0), 52, 99),
    firstPass: clampNumber(point.firstPass + firstPassDelta + (index % 4 === 0 ? int(rng, -2, 2) : 0), 38, 94),
  }));
  const last = trend[trend.length - 1];
  const orgFirstPass = {
    value: last?.firstPass ?? base.orgFirstPass.value,
    delta: int(rng, -2, 3),
  };
  const orgOnTime = { value: last?.onTime ?? base.orgOnTime.value };

  return {
    ...base,
    meta: {
      ...base.meta,
      source: `${base.meta.source} · hồ sơ ${user.name}`,
    },
    projects,
    pendingApproval: {
      total: centerQueue.reduce((sum, group) => sum + group.count, 0),
      atKcsTct: centerQueue.find((group) => group.center === 'KCS TCT')?.count ?? 0,
      records: pendingRecords,
    },
    orgFirstPass,
    orgOnTime,
    centerQueue,
    kcsMedianDays: round1(clampNumber(base.kcsMedianDays * (0.75 + rng() * 0.5), 3.2, 8.5)),
    trend,
  };
}
