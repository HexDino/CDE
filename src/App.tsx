import { useEffect, type ReactNode } from 'react';
import { useActiveRoleCode } from './app/useActiveRole';
import { useHashRoute } from './app/useHashRoute';
import { AppShell } from './components/AppShell';
import { AccessDenied } from './components/ui/States';
import { kpiRepository } from './data/repository';
import { canAccessRoute } from './domain/roleAccess';
import { useAsyncData } from './hooks/useAsyncData';
import { DefinitionsPage } from './pages/DefinitionsPage';
import { ExecutiveDashboardPage } from './pages/ExecutiveDashboardPage';
import { ModelQualityPage } from './pages/ModelQualityPage';
import { MyTasksPage } from './pages/MyTasksPage';
import { PositionsPage } from './pages/PositionsPage';
import { ProjectDashboardPage } from './pages/ProjectDashboardPage';
import { SearchPage } from './pages/SearchPage';

export default function App() {
  const { route } = useHashRoute();
  const activeRoleCode = useActiveRoleCode();
  const periodsState = useAsyncData(() => kpiRepository.listPeriods(), []);
  const disciplinesState = useAsyncData(() => kpiRepository.listDisciplines(), []);
  const periodOptions = periodsState.data ?? [];
  const disciplineOptions = disciplinesState.data ?? [];

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [route]);

  let content: ReactNode;
  if (!canAccessRoute(activeRoleCode, route)) {
    content = <AccessDenied route={route} roleCode={activeRoleCode} />;
  } else {
    switch (route) {
      case 'tong-cong-ty':
        content = <ExecutiveDashboardPage periodOptions={periodOptions} />;
        break;
      case 'dinh-nghia-chi-so':
        content = <DefinitionsPage />;
        break;
      case 'cong-viec-cua-toi':
        content = <MyTasksPage periodOptions={periodOptions} />;
        break;
      case 'vi-tri':
        content = <PositionsPage periodOptions={periodOptions} />;
        break;
      case 'tim-kiem':
        content = <SearchPage periodOptions={periodOptions} disciplineOptions={disciplineOptions} />;
        break;
      case 'chat-luong-mo-hinh':
        content = <ModelQualityPage periodOptions={periodOptions} />;
        break;
      case 'du-an':
      default:
        content = (
          <ProjectDashboardPage periodOptions={periodOptions} disciplineOptions={disciplineOptions} />
        );
        break;
    }
  }

  return (
    <AppShell active={route} roleCode={activeRoleCode}>
      {content}
    </AppShell>
  );
}
