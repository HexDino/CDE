import { Icon } from '../Icons';

interface RefreshStampProps {
  updatedAt: string;
  refreshing: boolean;
  onRefresh: () => void;
}

export function RefreshStamp({ updatedAt, refreshing, onRefresh }: RefreshStampProps) {
  return (
    <div className="time-stamp">
      <span className="time-stamp__text">
        Cập nhật <strong className="tabular">{updatedAt}</strong>
      </span>
      <button
        type="button"
        className={`icon-btn time-stamp__refresh${refreshing ? ' is-refreshing' : ''}`}
        onClick={onRefresh}
        aria-label="Làm mới dữ liệu"
        title="Làm mới dữ liệu"
        aria-busy={refreshing}
      >
        <Icon name="refresh" size={15} />
      </button>
    </div>
  );
}
