import { Icon } from '../Icons';
import { NAV_ITEMS, type RouteId } from '../../app/router';
import { canAccessRoute } from '../../domain/roleAccess';
import { POSITION_BY_CODE } from '../../domain/roles';

export function AccessDenied({ route, roleCode }: { route: RouteId; roleCode: string | null }) {
  const role = roleCode ? POSITION_BY_CODE[roleCode] : undefined;
  const routeItem = NAV_ITEMS.find((item) => item.id === route);
  const allowed = NAV_ITEMS.filter(
    (item) =>
      item.id !== 'vi-tri' &&
      item.id !== 'dinh-nghia-chi-so' &&
      canAccessRoute(roleCode, item.id),
  );
  return (
    <div className="page">
      <section className="state-card" role="alert">
        <div className="state-card__icon state-card__icon--danger">
          <Icon name="alert" size={26} />
        </div>
        <h1 className="state-card__title">Không có quyền truy cập</h1>
        <p className="state-card__desc">
          {role
            ? `Vai trò ${role.name} (${role.code}) không được xem mục “${routeItem?.label ?? route}”. Mỗi vai trò chỉ mở các chức năng thuộc phạm vi của mình.`
            : `Vui lòng chọn vai trò trước khi xem mục “${routeItem?.label ?? route}”.`}
        </p>
        <div className="access-denied__actions">
          <a className="btn btn--primary" href="#/vi-tri">
            Chọn vai trò
          </a>
          {allowed.map((item) => (
            <a key={item.id} className="btn" href={`#/${item.id}`}>
              {item.label}
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="state-card" role="alert">
      <div className="state-card__icon state-card__icon--danger">
        <Icon name="alert" size={26} />
      </div>
      <h2 className="state-card__title">Không tải được dữ liệu</h2>
      <p className="state-card__desc">{message}</p>
      <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
        Tải lại trang
      </button>
    </div>
  );
}

export function PageLoading({ label = 'Đang tải dữ liệu…' }: { label?: string }) {
  return (
    <div className="state-card" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p className="state-card__desc">{label}</p>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="skeleton-page" role="status" aria-live="polite" aria-label="Đang tải dashboard">
      <div className="skeleton skeleton--masthead" />
      <div className="skeleton skeleton--band" />
      <div className="skeleton skeleton--ledger" />
      <div className="skeleton-grid">
        <div className="skeleton skeleton--panel" />
        <div className="skeleton skeleton--panel" />
      </div>
      <div className="skeleton-grid">
        <div className="skeleton skeleton--panel" />
        <div className="skeleton skeleton--panel" />
      </div>
    </div>
  );
}
