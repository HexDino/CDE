import type { StatusLevel } from '../../domain/types.ts';

interface StatusBadgeProps {
  status: StatusLevel;
  label: string;
  small?: boolean;
  dot?: boolean;
}

export function StatusBadge({ status, label, small, dot }: StatusBadgeProps) {
  return (
    <span className={`badge badge--${status}${small ? ' badge--sm' : ''}`}>
      {dot ? <span className="badge__dot" aria-hidden="true" /> : null}
      {label}
    </span>
  );
}
