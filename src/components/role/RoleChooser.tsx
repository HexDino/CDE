import { useMemo, useState } from 'react';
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
  lastRoleCode: string | null;
  onChoose: (code: string) => void;
}

const GROUP_FILTERS: { value: 'ALL' | PositionGroupId; label: string }[] = [
  { value: 'ALL', label: 'Tất cả' },
  ...POSITION_GROUPS.map((group) => ({ value: group.id, label: group.shortLabel })),
];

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

export function RoleChooser({ roles, lastRoleCode, onChoose }: RoleChooserProps) {
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'ALL' | PositionGroupId>('ALL');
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

  return (
    <div className="page page--role-gate">
      <header className="masthead">
        <div className="masthead__main">
          <nav className="breadcrumb" aria-label="Vị trí trang">
            <a href="#/vi-tri">TEDI CDE</a>
            <span className="breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="breadcrumb__current">Chọn vai trò</span>
          </nav>
          <div className="title-row">
            <h1 className="page-title">Chọn vai trò để xem dashboard</h1>
            <span className="chip chip--scope">
              {roles.length} vị trí · {ROLE_DASHBOARDS.length} dashboard
            </span>
          </div>
        </div>
      </header>

      <section className="role-gate-hero" aria-label="Giới thiệu">
        <div className="role-gate-hero__text">
          <p className="role-gate-hero__lead">
            Mỗi vị trí có một dashboard riêng: thứ tự khối, phạm vi số liệu và quyền được giao khác nhau theo vai
            trò. Chọn vị trí để mở bảng điều độ tương ứng.
          </p>
          <p className="role-gate-hero__hint">
            Có {roles.length} mã vị trí theo tài liệu TEDI CDE. Có thể đổi vai trò bất cứ lúc nào trong dashboard.
          </p>
        </div>
        {lastRole ? (
          <div className="role-gate-recent">
            <span className="role-gate-recent__label">Xem gần đây</span>
            <span className="role-gate-recent__name">{positionLabel(lastRole.code)}</span>
            <button type="button" className="btn btn--sm" onClick={() => onChoose(lastRole.code)}>
              Mở lại dashboard
              <Icon name="arrowRight" size={14} />
            </button>
          </div>
        ) : null}
      </section>

      <div className="role-gate-controls">
        <label className="search" htmlFor="role-choice-search">
          <span className="visually-hidden">Tìm mã, tên vị trí, phạm vi</span>
          <Icon name="search" size={15} className="search__icon" />
          <input
            id="role-choice-search"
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

      {visible.length === 0 ? (
        <p className="empty-inline">Không có vị trí nào phù hợp từ khóa và nhóm đang chọn.</p>
      ) : (
        <div className="role-choice-grid" role="list" aria-label="Danh sách vai trò">
          {visible.map((item) => {
            const { role } = item;
            const group = POSITION_GROUP_BY_ID[role.group];
            const primary = ROLE_DASHBOARD_BY_ID[role.dashboards[0]];
            const isRecent = role.code === lastRoleCode;
            return (
              <button
                key={role.code}
                type="button"
                role="listitem"
                className={`role-choice${isRecent ? ' is-recent' : ''}`}
                onClick={() => onChoose(role.code)}
                aria-label={`${role.code} · ${role.name}. ${primary?.label ?? ''}. ${role.scope}. Mở dashboard vai trò`}
              >
                <span className="role-choice__top">
                  <span className="role-choice__code">{role.code}</span>
                  <span className="role-choice__group">{group?.shortLabel ?? role.group}</span>
                </span>
                <span className="role-choice__name">{role.name}</span>
                <span className="role-choice__mission">{role.mission}</span>
                <span className="role-choice__foot">
                  <span className="role-choice__dash">{primary?.label ?? 'Chưa gán dashboard'}</span>
                  <span className="role-choice__scope">{role.scope}</span>
                </span>
                <span className="role-choice__bottom">
                  <span className="role-choice__recent">{isRecent ? 'Xem gần đây' : ''}</span>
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

      <p className="page-note">
        Danh mục 24 mã vị trí theo tài liệu mô tả hệ thống TEDI CDE v1.0.0, đối chiếu bảng role dùng chung ERP–CDE
        (25 role, gồm vai trò Chủ đầu tư ngoài hệ thống). Mỗi vai trò có bố cục dashboard riêng.
      </p>
    </div>
  );
}
