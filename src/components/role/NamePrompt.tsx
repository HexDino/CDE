import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../Icons';
import { demoUsersFor, normalizeFullName } from '../../domain/demoUsers';

interface NamePromptProps {
  roleCode: string;
  roleName: string;
  initialName: string;
  canClose: boolean;
  onConfirm: (name: string) => void;
  onClose: () => void;
  onBack?: () => void;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function NamePrompt({
  roleCode,
  roleName,
  initialName,
  canClose,
  onConfirm,
  onClose,
  onBack,
}: NamePromptProps) {
  const [value, setValue] = useState(initialName);
  const [error, setError] = useState('');
  const demoUsers = demoUsersFor(roleCode);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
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
    const timer = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = bodyOverflow;
      document.documentElement.style.overflow = rootOverflow;
      previous?.focus?.();
    };
  }, [handleKey]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = normalizeFullName(value);
    if (!cleaned) {
      setError('Vui lòng nhập họ và tên.');
      inputRef.current?.focus();
      return;
    }
    onConfirm(cleaned);
  };

  return createPortal(
    <div className="role-picker-root">
      <div
        className="role-picker-backdrop"
        onClick={canClose ? onClose : undefined}
        aria-hidden="true"
      />
      <div
        className="role-picker name-prompt"
        role="dialog"
        aria-modal="true"
        aria-labelledby="name-prompt-title"
        tabIndex={-1}
        ref={panelRef}
      >
        <header className="role-picker__head">
          <div className="role-picker__head-main">
            <span className="role-picker__eyebrow">
              {roleCode} · {roleName}
            </span>
            <h2 id="name-prompt-title" className="role-picker__title">
              Nhập họ và tên
            </h2>
          </div>
          {canClose ? (
            <button
              type="button"
              className="role-picker__close"
              onClick={onClose}
              aria-label="Đóng và giữ họ tên hiện tại"
              title="Đóng (Esc)"
            >
              <Icon name="close" size={18} />
            </button>
          ) : null}
        </header>

        <form className="name-prompt__form" onSubmit={handleSubmit} noValidate>
          <p className="name-prompt__lead">
            Nhập họ và tên của bạn để mở dashboard vai trò {roleName}. Hoặc chọn nhanh hồ sơ mẫu bên dưới khi demo.
          </p>
          <label className="field name-prompt__field" htmlFor="name-prompt-input">
            <span className="field__label">Họ và tên</span>
            <input
              ref={inputRef}
              id="name-prompt-input"
              name="fullName"
              type="text"
              className="name-prompt__input"
              placeholder="Ví dụ: Nguyễn Văn An"
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                if (error) setError('');
              }}
              autoComplete="name"
              autoCapitalize="words"
              spellCheck={false}
              maxLength={80}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'name-prompt-error' : undefined}
            />
          </label>
          {error ? (
            <p id="name-prompt-error" className="name-prompt__error" role="alert">
              {error}
            </p>
          ) : null}
          {demoUsers.length > 0 ? (
            <div className="name-prompt__samples" role="group" aria-label="Chọn nhanh hồ sơ mẫu">
              <span className="name-prompt__samples-label">Hồ sơ mẫu</span>
              {demoUsers.map((user) => {
                const active =
                  normalizeFullName(value).toLocaleLowerCase('vi') === user.name.toLocaleLowerCase('vi');
                return (
                  <button
                    key={user.id}
                    type="button"
                    className={`filter-chip name-prompt__sample${active ? ' is-active' : ''}`}
                    onClick={() => {
                      setValue(user.name);
                      setError('');
                      inputRef.current?.focus();
                    }}
                    title={`${user.name} · ${user.unit}`}
                  >
                    {user.name}
                    <span className="name-prompt__sample-unit">{user.unit}</span>
                  </button>
                );
              })}
            </div>
          ) : null}
          <div className="name-prompt__actions">
            {onBack ? (
              <button type="button" className="btn" onClick={onBack}>
                Chọn vai trò khác
              </button>
            ) : canClose ? (
              <button type="button" className="btn" onClick={onClose}>
                Hủy
              </button>
            ) : null}
            <button type="submit" className="btn btn--primary">
              {canClose ? 'Lưu họ tên' : 'Mở dashboard'}
              <Icon name="arrowRight" size={15} />
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
