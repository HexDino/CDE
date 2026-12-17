import type { ReactNode } from 'react';

interface PanelProps {
  title: string;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
  flush?: boolean;
  children: ReactNode;
}

export function Panel({ title, meta, actions, className, flush, children }: PanelProps) {
  return (
    <section className={`panel${className ? ` ${className}` : ''}`}>
      <header className="panel__head">
        <div className="panel__head-main">
          <h2 className="panel__title">{title}</h2>
          {meta ? <p className="panel__meta">{meta}</p> : null}
        </div>
        {actions ? <div className="panel__actions">{actions}</div> : null}
      </header>
      <div className={`panel__body${flush ? ' panel__body--flush' : ''}`}>{children}</div>
    </section>
  );
}
