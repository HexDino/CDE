import { useEffect, useState, type ReactNode } from 'react';
import { ThemeProvider, useTheme } from '../theme/ThemeContext';
import { NAV_ITEMS, navHref, type RouteId } from '../app/router';
import { canAccessRoute } from '../domain/roleAccess';
import { BrandMark, Icon } from './Icons';

interface AppShellProps {
  active: RouteId;
  roleCode: string | null;
  children: ReactNode;
}

const SIDEBAR_KEY = 'tedi_cde_sidebar';

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) === 'collapsed';
  } catch {
    return false;
  }
}

function Sidebar({
  active,
  roleCode,
  collapsed,
  onToggleCollapsed,
}: {
  active: RouteId;
  roleCode: string | null;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}) {
  const collapseLabel = collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng';
  const visibleItems = NAV_ITEMS.filter((item) => canAccessRoute(roleCode, item.id));
  return (
    <aside id="app-sidebar" className="sidebar" aria-label="Điều hướng chính">
      <div className="sidebar__top">
        <a className="sidebar__brand" href={navHref('vi-tri')} aria-label="TEDI CDE – chọn vai trò để xem dashboard">
          <BrandMark size={28} />
          <span className="brand__name">TEDI CDE</span>
        </a>
      </div>
      <nav className="sidebar__nav" aria-label="Mục chính">
        <ul className="sidebar__list">
          {visibleItems.map((item) => {
            const isActive = active === item.id;
            return (
              <li key={item.id}>
                <a
                  href={navHref(item.id)}
                  className={`sidebar__link${isActive ? ' is-active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  title={item.label}
                >
                  <Icon name={item.icon} size={17} />
                  <span className="sidebar__label">{item.label}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="sidebar__actions">
        <button
          type="button"
          className="sidebar__tool sidebar__tool--collapse"
          onClick={onToggleCollapsed}
          aria-label={collapseLabel}
          aria-expanded={!collapsed}
          aria-controls="app-sidebar"
          title={collapseLabel}
        >
          <Icon name={collapsed ? 'chevronsRight' : 'chevronsLeft'} size={17} />
        </button>
      </div>
    </aside>
  );
}

function ConsoleTopbar({
  roleCode,
  collapsed,
  onToggleCollapsed,
}: {
  roleCode: string | null;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const themeLabel = theme === 'light' ? 'Chuyển giao diện tối' : 'Chuyển giao diện sáng';
  const collapseLabel = collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng';
  const searchHref = canAccessRoute(roleCode, 'tim-kiem') ? navHref('tim-kiem') : null;
  return (
    <header className="console-topbar">
      <div className="console-topbar__start">
        <button
          type="button"
          className="console-topbar__tool console-topbar__tool--desktop"
          onClick={onToggleCollapsed}
          aria-label={collapseLabel}
          aria-expanded={!collapsed}
          aria-controls="app-sidebar"
          title={collapseLabel}
        >
          <Icon name="panelLeft" size={17} />
        </button>
      </div>
      <div className="console-topbar__end">
        {searchHref ? (
          <a className="console-topbar__tool" href={searchHref} title="Tìm kiếm" aria-label="Tìm kiếm">
            <Icon name="search" size={17} />
          </a>
        ) : null}
        <button
          type="button"
          className="console-topbar__tool"
          onClick={toggleTheme}
          aria-label={themeLabel}
          title={themeLabel}
        >
          <Icon name={theme === 'light' ? 'moon' : 'sun'} size={17} />
        </button>
      </div>
    </header>
  );
}

export function AppShell({ active, roleCode, children }: AppShellProps) {
  const [collapsed, setCollapsed] = useState(readCollapsed);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_KEY, collapsed ? 'collapsed' : 'expanded');
    } catch {
      /* bộ nhớ cục bộ không khả dụng: chỉ giữ trạng thái trong phiên */
    }
  }, [collapsed]);

  const toggleCollapsed = () => setCollapsed((value) => !value);

  return (
    <ThemeProvider>
      <div className={`app-shell app-shell--console${collapsed ? ' is-sidebar-collapsed' : ''}`}>
        <a className="skip-link" href="#main-content">
          Bỏ qua điều hướng
        </a>
        <Sidebar
          active={active}
          roleCode={roleCode}
          collapsed={collapsed}
          onToggleCollapsed={toggleCollapsed}
        />
        <div className="app-console">
          <ConsoleTopbar
            roleCode={roleCode}
            collapsed={collapsed}
            onToggleCollapsed={toggleCollapsed}
          />
          <div className="app-frame">
            <main className="app-main" id="main-content">
              {children}
            </main>
          </div>
        </div>
      </div>
    </ThemeProvider>
  );
}
