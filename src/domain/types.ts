export type Discipline = 'CAU' | 'DUONG' | 'HAM';

export type KpiId =
  | 'on_time'
  | 'cycle_time'
  | 'first_pass'
  | 'revisions'
  | 'overdue'
  | 'naming'
  | 'ifc';

export type StatusLevel = 'ok' | 'warn' | 'danger' | 'neutral';

export type GateId = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7' | 'C8' | 'C9';

export interface GateDefinition {
  id: GateId;
  name: string;
  slaDays: number | null;
  external: boolean;
  kcs: boolean;
}

export interface KpiDefinition {
  code: string;
  id: KpiId;
  order: number;
  name: string;
  shortName: string;
  formula: string;
  thresholdText: string;
  drillTarget: string;
  purpose: string;
  source: string;
  owner: string;
  frequency: string;
  decompose: string;
  risk: string;
  scope?: string;
  viewers?: string;
}

export interface KpiSnapshot {
  value: number | null;
  p90?: number;
  over10?: number;
}

export interface KpiMeter {
  value: number;
  max: number;
  threshold: number | null;
  higherIsBetter: boolean;
  caption: string;
}

export interface KpiView {
  id: KpiId;
  code: string;
  label: string;
  valueText: string;
  detailText: string;
  deltaDirection?: 'up' | 'down' | 'flat';
  deltaFavorable?: boolean;
  status: StatusLevel;
  statusLabel: string;
  meter: KpiMeter;
}

export interface OnTimeRecord {
  id: string;
  title: string;
  discipline: Discipline;
  plannedDate: string;
  publishedDate: string | null;
  onTime: boolean;
  daysLate: number;
  holdingGate: GateId | null;
  holderRole: string;
  holderUnit: string;
}

export interface GateVisitRecord {
  id: string;
  docId: string;
  title: string;
  discipline: Discipline;
  gate: GateId;
  enteredDate: string;
  completedDate: string;
  workingDays: number;
  result: 'approved' | 'returned';
  slaDays: number | null;
}

export interface KcsVisitRecord {
  id: string;
  docId: string;
  title: string;
  discipline: Discipline;
  gate: GateId;
  firstPass: boolean;
  reasonCode: string | null;
  date: string;
}

export interface PublishedRoundRecord {
  id: string;
  docId: string;
  title: string;
  discipline: Discipline;
  rounds: number;
  publishedDate: string;
}

export interface OverdueTaskRecord {
  id: string;
  title: string;
  docId: string | null;
  revision: string | null;
  gate: GateId | null;
  gateLabel: string;
  holderRole: string;
  holderUnit: string;
  discipline: Discipline;
  daysOverdue: number;
  isDocument: boolean;
}

export interface NamingSubmissionRecord {
  id: string;
  docId: string;
  title: string;
  discipline: Discipline;
  firstAttemptPassed: boolean;
  violation: string | null;
  submittedAt: string;
  ownerRole?: string;
}

export interface IfcCheckRecord {
  id: string;
  file: string;
  discipline: Discipline;
  ruleSet: string;
  ruleVersion: string;
  objects: number;
  blockingErrors: number;
  passed: boolean;
  ownerRole?: string;
}

export interface GateQueueRecord {
  docId: string;
  title: string;
  discipline: Discipline;
  gate: GateId;
  ageDays: number;
  holderRole: string;
  holderUnit: string;
}

export interface ReturnEventRecord {
  id: string;
  docId: string;
  title: string;
  discipline: Discipline;
  gate: GateId;
  reasonCode: string;
  weekLabel: string;
  date: string;
  ownerRole?: string;
}

export interface IssueRecord {
  id: string;
  title: string;
  discipline: Discipline;
  assignee: string;
  ageDays: number;
  openedDate: string;
}

export interface GateComplianceItem {
  code: 'G1' | 'G4' | 'G5' | 'G6';
  name: string;
  status: StatusLevel;
  valueLabel: string;
  detail: string;
}

export interface MidpPoint {
  weekIndex: number;
  shortLabel: string;
  plan: number | null;
  actual: number | null;
}

export interface MidpCurve {
  points: MidpPoint[];
  currentWeekIndex: number;
  endWeekIndex: number;
  completionWeekIndex: number;
  completionLabel: string;
}

export interface ProjectDataset {
  meta: {
    projectId: string;
    projectName: string;
    center: string;
    periodId: string;
    periodLabel: string;
    prevPeriodLabel: string | null;
    updatedAt: string;
    source: string;
    demo: boolean;
  };
  onTime: OnTimeRecord[];
  gateVisits: GateVisitRecord[];
  kcsVisits: KcsVisitRecord[];
  publishedRounds: PublishedRoundRecord[];
  overdueTasks: OverdueTaskRecord[];
  naming: NamingSubmissionRecord[];
  ifcChecks: IfcCheckRecord[];
  gateQueue: GateQueueRecord[];
  returns: ReturnEventRecord[];
  issues: IssueRecord[];
  gateCompliance: GateComplianceItem[];
  midp: MidpCurve;
}

export interface GateQueueBucket {
  gate: GateDefinition;
  count: number;
  medianAge: number | null;
  slaLabel: string;
  exceeded: boolean;
  records: GateQueueRecord[];
}

export interface ReturnReasonRow {
  code: string;
  label: string;
  count: number;
  records: ReturnEventRecord[];
}

export interface IssueSummary {
  open: number;
  medianAgeDays: number;
  over20: number;
}

export interface DashboardColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
}

export type DrillCellValue = string | number | null | undefined;

export interface DrillRow {
  id: string;
  cells: Record<string, DrillCellValue>;
  tone?: StatusLevel;
}

export interface DrilldownPayload {
  key: string;
  kpiCode?: string;
  title: string;
  subtitle: string;
  summary?: string;
  columns: DashboardColumn[];
  rows: DrillRow[];
  footnote: string;
}

export interface ProjectDashboardView {
  meta: ProjectDataset['meta'];
  periodLabel: string;
  disciplineLabel: string;
  kpis: KpiView[];
  midp: MidpCurve & {
    planAtCurrent: number;
    actualAtCurrent: number;
  };
  forecast: { weekIndex: number; value: number }[];
  gates: GateComplianceItem[];
  issues: IssueSummary;
  gateQueue: GateQueueBucket[];
  returns: { rows: ReturnReasonRow[]; total: number; weeksLabel: string };
  exceptions: OverdueTaskRecord[];
  drill: Record<string, DrilldownPayload>;
}

export interface ExecKpiCell {
  kpiId: KpiId;
  value: number | null;
  status: StatusLevel;
  statusLabel: string;
  display: string;
}

export interface ExecProjectRow {
  id: string;
  name: string;
  center: string;
  isSample: boolean;
  cells: Record<KpiId, ExecKpiCell>;
}

export interface PendingApprovalRecord {
  id: string;
  title: string;
  discipline: Discipline;
  center: string;
  gate: GateId;
  ageDays: number;
  holderRole: string;
}

export interface CenterQueueRecord {
  id: string;
  title: string;
  center: string;
  gate: GateId;
  ageDays: number;
}

export interface ExecutiveDataset {
  meta: {
    periodId: string;
    periodLabel: string;
    updatedAt: string;
    source: string;
    demo: boolean;
  };
  projects: {
    id: string;
    name: string;
    center: string;
    isSample: boolean;
    snapshot: Record<KpiId, KpiSnapshot>;
  }[];
  pendingApproval: {
    total: number;
    atKcsTct: number;
    records: PendingApprovalRecord[];
  };
  orgFirstPass: { value: number; delta: number };
  orgOnTime: { value: number };
  centerQueue: {
    center: string;
    count: number;
    records: CenterQueueRecord[];
  }[];
  kcsMedianDays: number;
  kcsSlaDays: number;
  trend: { week: string; onTime: number; firstPass: number }[];
}

export interface ExecutiveDashboardView {
  meta: ExecutiveDataset['meta'];
  summary: {
    projectCount: number;
    interventionCount: number;
    pendingCount: number;
    pendingAtKcsTct: number;
    firstPassValue: number;
    firstPassDelta: number;
  };
  rows: ExecProjectRow[];
  centerQueue: { center: string; count: number }[];
  kcsMedianDays: number;
  kcsSlaDays: number;
  trend: ExecutiveDataset['trend'];
  drill: Record<string, DrilldownPayload>;
}

export interface PeriodOption {
  id: string;
  label: string;
}

export interface DisciplineOption {
  id: Discipline | 'ALL';
  label: string;
}

export type MyTaskCategory = 'overdue' | 'pending' | 'returned' | 'issue';

export interface MyTaskItem {
  id: string;
  category: MyTaskCategory;
  categoryLabel: string;
  code: string;
  title: string;
  gate: GateId | null;
  gateLabel: string;
  discipline: Discipline;
  dueLabel: string;
  status: StatusLevel;
  statusLabel: string;
  ageDays: number;
  detail: DrilldownPayload;
}

export interface MyTasksView {
  meta: ProjectDataset['meta'];
  periodLabel: string;
  user: {
    roleCode: string;
    roleLabel: string;
    unit: string;
    disciplineLabel: string;
  };
  summary: Record<MyTaskCategory, number>;
  items: MyTaskItem[];
  drill: Record<MyTaskCategory, DrilldownPayload>;
}

export interface ModelQualityDisciplineRow {
  discipline: Discipline;
  label: string;
  namingTotal: number;
  namingBlocked: number;
  namingRate: number | null;
  ifcTotal: number;
  ifcPassed: number;
  ifcRate: number | null;
  errorsPer1k: number | null;
  issuesOpen: number;
  issuesOver20: number;
}

export interface ModelQualityRuleRow {
  ruleSet: string;
  ruleVersion: string;
  files: number;
  passed: number;
  failed: number;
  objects: number;
  blockingErrors: number;
  errorsPer1k: number | null;
  status: StatusLevel;
  statusLabel: string;
}

export interface ModelQualityView {
  meta: ProjectDataset['meta'];
  periodLabel: string;
  naming: {
    passed: number;
    blocked: number;
    total: number;
    rate: number | null;
    status: StatusLevel;
    statusLabel: string;
  };
  ifc: {
    passed: number;
    total: number;
    rate: number | null;
    objects: number;
    blockingErrors: number;
    errorsPer1k: number | null;
    status: StatusLevel;
    statusLabel: string;
  };
  issues: IssueSummary;
  byDiscipline: ModelQualityDisciplineRow[];
  rules: ModelQualityRuleRow[];
  drill: Record<'naming' | 'ifc' | 'issues' | 'failed_ifc' | 'blocked_naming', DrilldownPayload>;
}

export type SearchKind = 'document' | 'model' | 'issue';

export interface SearchField {
  label: string;
  value: string;
}

export interface SearchRecord {
  id: string;
  kind: SearchKind;
  kindLabel: string;
  code: string;
  title: string;
  discipline: Discipline;
  gate: GateId | null;
  gateLabel: string;
  dateLabel: string;
  status: StatusLevel;
  statusLabel: string;
  searchText: string;
  fields: SearchField[];
}

export interface SearchView {
  meta: ProjectDataset['meta'];
  periodLabel: string;
  records: SearchRecord[];
}

export interface PositionsView {
  meta: ProjectDataset['meta'];
  periodLabel: string;
  roles: PositionRoleView[];
}

export type PositionGroupId = 'he-thong' | 'du-an' | 'don-vi' | 'chuong' | 'ngoai';

export interface PositionGroupDef {
  id: PositionGroupId;
  label: string;
  shortLabel: string;
  description: string;
}

export type RoleDashboardId =
  | 'dieu-hanh'
  | 'trung-tam'
  | 'du-an'
  | 'chat-luong'
  | 'bim'
  | 'bo-mon'
  | 'ca-nhan'
  | 'van-hanh';

export interface RoleDashboardDef {
  id: RoleDashboardId;
  label: string;
  question: string;
  content: string;
  route?: string;
  routeParams?: Record<string, string>;
  routeLabel?: string;
}

export type PositionScopeKind = 'org' | 'quality' | 'own';

export interface PositionRole {
  code: string;
  name: string;
  group: PositionGroupId;
  scope: string;
  erpRef: string;
  mission: string;
  dashboards: RoleDashboardId[];
  permissions: string[];
  scoping: PositionScopeKind;
  scopeCodes?: string[];
  discipline?: Discipline;
}

export type PositionCategory = 'overdue' | 'pending' | 'issues' | 'returns';

export type PositionSummary = Record<PositionCategory, number>;

export interface PositionRoleView {
  role: PositionRole;
  summary: PositionSummary;
  drill: Record<PositionCategory, DrilldownPayload>;
  workspace: RoleWorkspace;
}

export interface DemoUser {
  id: string;
  roleCode: string;
  name: string;
  unit: string;
}

export interface RoleTrendPoint {
  week: string;
  onTime: number;
  firstPass: number;
  overdue: number;
  pending: number;
  naming: number;
  ifc: number;
}

export interface RoleTrendsView {
  meta: ProjectDataset['meta'];
  periodLabel: string;
  points: RoleTrendPoint[];
}

export type RoleDrillRef =
  | { scope: 'role'; category: PositionCategory }
  | { scope: 'project'; key: string }
  | { scope: 'quality'; key: 'naming' | 'ifc' | 'issues' | 'failed_ifc' | 'blocked_naming' }
  | { scope: 'exec'; key: string };

export type RoleVisualId =
  | 'trends'
  | 'scurve'
  | 'matrix'
  | 'queue'
  | 'returns'
  | 'gates'
  | 'quality'
  | 'rules';

export interface RoleMetricCard {
  key: string;
  label: string;
  value: string;
  unit?: string;
  sub: string;
  tone?: StatusLevel;
  drill?: RoleDrillRef;
}

export interface RoleListItem {
  id: string;
  title: string;
  meta: string;
  side?: string;
  status?: string;
  tone?: StatusLevel;
  drill?: RoleDrillRef;
}

export interface RoleBarItem {
  label: string;
  value: number;
  sub?: string;
  tone?: StatusLevel;
  drill?: RoleDrillRef;
}

export interface RoleTableRow {
  id: string;
  cells: string[];
  tone?: StatusLevel;
}

export interface RoleTimelineItem {
  id: string;
  date: string;
  title: string;
  meta?: string;
  status?: string;
  tone?: StatusLevel;
  drill?: RoleDrillRef;
}

export interface RoleStepItem {
  id: string;
  label: string;
  meta?: string;
  state: 'done' | 'active' | 'todo';
}

export interface RoleMatrixCell {
  value: string;
  tone?: StatusLevel;
  drill?: RoleDrillRef;
}

export interface RoleMatrixRow {
  id: string;
  label: string;
  cells: RoleMatrixCell[];
}

export type RolePanelBody =
  | { kind: 'list'; items: RoleListItem[]; emptyText: string; limit?: number; moreText?: string }
  | { kind: 'bars'; items: RoleBarItem[]; totalLabel?: string; totalValue?: string; unit?: string }
  | {
      kind: 'table';
      columns: string[];
      align?: ('left' | 'right' | 'center')[];
      rows: RoleTableRow[];
      emptyText?: string;
    }
  | { kind: 'checks'; items: { label: string; sub?: string; tone?: StatusLevel }[] }
  | { kind: 'timeline'; items: RoleTimelineItem[]; emptyText: string }
  | { kind: 'steps'; items: RoleStepItem[] }
  | { kind: 'matrix'; columns: string[]; rows: RoleMatrixRow[]; totalLabel?: string; totalValue?: string };

export interface RolePanelSpec {
  key: string;
  title: string;
  meta?: string;
  span: 'full' | 'half';
  body: RolePanelBody;
  action?: { label: string; drill: RoleDrillRef };
}

export interface RoleFunctionTab {
  id: string;
  label: string;
  badge?: string;
  panels: RolePanelSpec[];
  visuals?: RoleVisualId[];
}

export interface RoleWorkspace {
  metrics: RoleMetricCard[];
  functions: RoleFunctionTab[];
}

export interface KpiRepository {
  listPeriods(): Promise<PeriodOption[]>;
  listDisciplines(): Promise<DisciplineOption[]>;
  getProjectDashboard(params: {
    periodId: string;
    discipline: Discipline | 'ALL';
    user?: DemoUser;
  }): Promise<ProjectDashboardView>;
  getExecutiveDashboard(params: { periodId: string; user?: DemoUser }): Promise<ExecutiveDashboardView>;
  getMyTasks(params: { periodId: string }): Promise<MyTasksView>;
  getModelQuality(params: { periodId: string; user?: DemoUser }): Promise<ModelQualityView>;
  getSearchIndex(params: { periodId: string }): Promise<SearchView>;
  getPositions(params: { periodId: string; user?: DemoUser }): Promise<PositionsView>;
}
