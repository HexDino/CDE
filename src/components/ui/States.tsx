import { Icon } from '../Icons';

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
