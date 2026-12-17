import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../Icons';
import {
  POSITION_GROUPS,
  POSITION_GROUP_BY_ID,
  ROLE_DASHBOARDS,
  ROLE_DASHBOARD_BY_ID,
  positionLabel,
} from '../../domain/roles';
import type { PositionGroupId, PositionRoleView } from '../../domain/types';

interface RoleChooserProps {
  roles: PositionRoleView[];
  activeCode: string | null;
  lastRoleCode: string | null;
  canClose: boolean;
  onChoose: (code: string) => void;
  onClose: () => void;
}

const GROUP_FILTERS: { value: 'ALL' | PositionGroupId; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  ...POSITION_GROUPS.map((group) => ({ value: group.id, label: group.shortLabel })),
];

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function norm(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function searchText(item: PositionRoleView): string {
  const { role } = item;
  return norm(
    [
      role.code,
      role.name,
      role.scope,
      role.erpRef,
      role.mission,
      POSITION_GROUP_BY_ID[role.group]?.label ?? role.group,
      ...role.dashboards.map((id) => ROLE_DASHBOARD_BY_ID[id]?.label ?? id),
    ].join(' '),
  );
}

export function RoleChooser({
  roles,
  activeCode,
  lastRoleCode,
  canClose,
  onChoose,
  onClose,
}: RoleChooserProps) {
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'ALL' | PositionGroupId>('ALL');
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef(onClose);
  const canCloseRef = useRef(canClose);

  useEffect(() => {
    closeRef.current = onClose;
    canCloseRef.current = canClose;
  }, [onClose, canClose]);

  const handleKey = useCallback((event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      if (canCloseRef.current) {
        event.preventDefault();
        closeRef.current();
      }
      return;
    }
    if (event.key !== 'Tab') return;
    const panel = panelRef.current;
    if (!panel) return;
    const nodes = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.offsetParent !== null || el === document.activeElement,
    );
    if (nodes.length === 0) {
      event.preventDefault();
      panel.focus();
      return;
    }
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panel)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }, []);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const bodyOverflow = document.body.style.overflow;
    const rootOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKey);
    const timer = window.setTimeout(() => searchRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = bodyOverflow;
      document.documentElement.style.overflow = rootOverflow;
      previous?.focus?.();
    };
  }, [handleKey]);

  const q = norm(query.trim());

  const searched = useMemo(
    () => roles.filter((item) => !q || searchText(item).includes(q)),
    [roles, q],
  );

  const counts = useMemo<Record<'ALL' | PositionGroupId, number>>(() => {
    const result: Record<'ALL' | PositionGroupId, number> = {
      ALL: searched.length,
      'he-thong': 0,
      'du-an': 0,
      'don-vi': 0,
      chuong: 0,
      ngoai: 0,
    };
    for (const item of searched) result[item.role.group] += 1;
    return result;
  }, [searched]);

  const visible = groupFilter === 'ALL' ? searched : searched.filter((item) => item.role.group === groupFilter);
  const lastRole = lastRoleCode ? roles.find((item) => item.role.code === lastRoleCode)?.role : undefined;

  return createPortal(
    <div className="role-picker-root">
      <div
        className="role-picker-backdrop"
        onClick={canClose ? onClose : undefined}
        aria-hidden="true"
      />
      <div
        className="role-picker"
        role="dialog"
        aria-modal="true"
        aria-labelledby="role-picker-title"
        tabIndex={-1}
        ref={panelRef}
      >
        <header className="role-picker__head">
          <div className="role-picker__head-main">
            <span className="role-picker__eyebrow">
              TEDI CDE · {roles.length} vị trí, {ROLE_DASHBOARDS.length} dashboard
            </span>
            <h2 id="role-picker-title" className="role-picker__title">
              Chọn vai trò của bạn
            </h2>
            <p className="role-picker__lead">
              Mỗi vai trò có một dashboard riêng, được sắp xếp khối và phạm vi số liệu khác nhau. Chọn vai trò để
              mở dashboard tương ứng.
            </p>
          </div>
          {canClose ? (
            <button
              type="button"
              className="role-picker__close"
              onClick={onClose}
              aria-label="Đóng và giữ vai trò hiện tại"
              title="Đóng (Esc)"
            >
              <Icon name="close" size={18} />
            </button>
          ) : null}
        </header>

        <div className="role-picker__controls">
          <label className="search" htmlFor="role-picker-search">
            <span className="visually-hidden">Tìm mã, tên vị trí, phạm vi</span>
            <Icon name="search" size={15} className="search__icon" />
            <input
              ref={searchRef}
              id="role-picker-search"
              type="search"
              className="search__input"
              placeholder="Tìm mã, tên vị trí, phạm vi…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <div className="filter-bar role-filters" role="group" aria-label="Lọc theo nhóm vị trí">
            {GROUP_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                className={`filter-chip${groupFilter === filter.value ? ' is-active' : ''}`}
                aria-pressed={groupFilter === filter.value}
                disabled={counts[filter.value] === 0 && groupFilter !== filter.value}
                onClick={() => setGroupFilter(filter.value)}
              >
                {filter.label}
                <span className="filter-chip__count tabular">{counts[filter.value]}</span>
              </button>
            ))}
          </div>
        </div>

        {lastRole ? (
          <div className="role-picker__recent">
            <span className="role-picker__recent-label">Xem gần đây</span>
            <span className="role-picker__recent-name">{positionLabel(lastRole.code)}</span>
            <button type="button" className="btn btn--sm" onClick={() => onChoose(lastRole.code)}>
              Mở lại vai trò này
              <Icon name="arrowRight" size={14} />
            </button>
          </div>
        ) : null}

        <div className="role-picker__body">
          {visible.length === 0 ? (
            <p className="empty-inline">Không có vị trí nào phù hợp từ khóa và nhóm đang chọn.</p>
          ) : (
            <div className="role-picker__grid" role="list" aria-label="Danh sách vai trò">
              {visible.map((item) => {
                const { role } = item;
                const primary = ROLE_DASHBOARD_BY_ID[role.dashboards[0]];
                const isActive = role.code === activeCode;
                const isRecent = role.code === lastRoleCode;
                return (
                  <button
                    key={role.code}
                    type="button"
                    role="listitem"
                    className={`role-choice role-choice--compact${isActive ? ' is-current' : ''}${isRecent ? ' is-recent' : ''}`}
                    onClick={() => onChoose(role.code)}
                    aria-label={`${role.code} · ${role.name}. ${primary?.label ?? ''}. ${role.scope}. Mở dashboard vai trò`}
                  >
                    <span className="role-choice__top">
                      <span className="role-choice__code">{role.code}</span>
                      <span className="role-choice__group">{POSITION_GROUP_BY_ID[role.group]?.shortLabel}</span>
                    </span>
                    <span className="role-choice__name">{role.name}</span>
                    <span className="role-choice__mission">{role.mission}</span>
                    <span className="role-choice__foot">
                      <span className="role-choice__dash">{primary?.label ?? 'Chưa gán dashboard'}</span>
                      <span className="role-choice__scope">{role.scope}</span>
                    </span>
                    <span className="role-choice__bottom">
                      <span className="role-choice__recent">
                        {isActive ? 'Đang xem' : isRecent ? 'Xem gần đây' : ''}
                      </span>
                      <span className="role-choice__go" aria-hidden="true">
                        Mở dashboard
                        <Icon name="arrowRight" size={14} />
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <footer className="role-picker__foot">
          <span className="role-picker__foot-hint">
            {canClose
              ? 'Chọn vai trò khác để chuyển dashboard, hoặc đóng để giữ vai trò hiện tại.'
              : 'Chọn một vai trò để vào dashboard. Có thể đổi vai trò bất cứ lúc nào.'}
          </span>
          <span className="role-picker__foot-count tabular">{visible.length} / {roles.length} vị trí</span>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
