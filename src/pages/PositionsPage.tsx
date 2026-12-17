import { useState } from 'react';
import { useHashRoute } from '../app/useHashRoute';
import { RoleChooser } from '../components/role/RoleChooser';
import { RoleDashboard } from '../components/role/RoleDashboard';
import { DashboardSkeleton, ErrorState } from '../components/ui/States';
import { kpiRepository } from '../data/repository';
import { POSITION_BY_CODE } from '../domain/roles';
import type { PeriodOption } from '../domain/types';
import { useAsyncData } from '../hooks/useAsyncData';

interface PositionsPageProps {
  periodOptions: PeriodOption[];
}

const FALLBACK_PERIODS: PeriodOption[] = [{ id: '2026-T51', label: 'Tuần 51/2026' }];
const LAST_ROLE_KEY = 'tedi_cde_role';
const FALLBACK_ROLE = 'KS_TH';

function readLastRole(): string {
  try {
    const value = window.localStorage.getItem(LAST_ROLE_KEY);
    return value && POSITION_BY_CODE[value] ? value : FALLBACK_ROLE;
  } catch {
    return FALLBACK_ROLE;
  }
}

export function PositionsPage({ periodOptions }: PositionsPageProps) {
  const { params, navigate } = useHashRoute();
  const periods = periodOptions.length > 0 ? periodOptions : FALLBACK_PERIODS;
  const periodId = params.ky && periods.some((p) => p.id === params.ky) ? params.ky : periods[0].id;
  const activeRoleCode = params.vt && POSITION_BY_CODE[params.vt] ? params.vt : null;
  const [lastRoleCode, setLastRoleCode] = useState<string>(readLastRole);
  /* Mở web là hiện popup chọn vai trò; chọn xong mới đóng popup và mở dashboard. */
  const [pickerOpen, setPickerOpen] = useState(true);

  const positionsState = useAsyncData(() => kpiRepository.getPositions({ periodId }), [periodId]);
  const projectState = useAsyncData(
    () => kpiRepository.getProjectDashboard({ periodId, discipline: 'ALL' }),
    [periodId],
  );
  const execState = useAsyncData(() => kpiRepository.getExecutiveDashboard({ periodId }), [periodId]);
  const qualityState = useAsyncData(() => kpiRepository.getModelQuality({ periodId }), [periodId]);

  const chooseRole = (code: string) => {
    setLastRoleCode(code);
    try {
      window.localStorage.setItem(LAST_ROLE_KEY, code);
    } catch {
      /* bộ nhớ cục bộ không khả dụng: chỉ nhớ trong phiên */
    }
    setPickerOpen(false);
    navigate('vi-tri', { ky: periodId, vt: code });
  };

  const openRolePicker = () => setPickerOpen(true);
  const closeRolePicker = () => {
    if (activeRoleCode) setPickerOpen(false);
  };

  const setPeriod = (value: string) => {
    navigate('vi-tri', { ky: value, vt: activeRoleCode ?? undefined });
  };

  const refreshAll = () => {
    positionsState.refresh();
    projectState.refresh();
    execState.refresh();
    qualityState.refresh();
  };

  if (positionsState.error && !positionsState.data) {
    return (
      <div className="page">
        <ErrorState message={positionsState.error} />
      </div>
    );
  }

  if (!positionsState.data) {
    return (
      <div className="page">
        <DashboardSkeleton />
      </div>
    );
  }

  const positions = positionsState.data;
  const displayCode = activeRoleCode ?? (POSITION_BY_CODE[lastRoleCode] ? lastRoleCode : FALLBACK_ROLE);
  const roleView =
    positions.roles.find((item) => item.role.code === displayCode) ?? positions.roles[0];

  const dataError =
    (projectState.error && !projectState.data) ||
    (execState.error && !execState.data) ||
    (qualityState.error && !qualityState.data);

  if (dataError) {
    return (
      <div className="page">
        <ErrorState message={String(dataError)} />
      </div>
    );
  }

  if (!projectState.data || !execState.data || !qualityState.data) {
    return (
      <div className="page">
        <DashboardSkeleton />
      </div>
    );
  }

  return (
    <>
      <RoleDashboard
        roleView={roleView}
        project={projectState.data}
        exec={execState.data}
        quality={qualityState.data}
        periodId={periodId}
        periods={periods}
        updatedAt={positions.meta.updatedAt}
        refreshing={
          positionsState.refreshing ||
          projectState.refreshing ||
          execState.refreshing ||
          qualityState.refreshing
        }
        onRefresh={refreshAll}
        onPeriodChange={setPeriod}
        onChangeRole={openRolePicker}
      />
      {pickerOpen || !activeRoleCode ? (
        <RoleChooser
          roles={positions.roles}
          activeCode={activeRoleCode}
          lastRoleCode={lastRoleCode}
          canClose={Boolean(activeRoleCode)}
          onChoose={chooseRole}
          onClose={closeRolePicker}
        />
      ) : null}
    </>
  );
}
