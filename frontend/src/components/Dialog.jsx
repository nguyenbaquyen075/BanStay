import { useEffect, useRef } from 'react';
export default function Dialog({ id, open = true, title, children, close, drawer = false, showHeader = true, className, onKeyDown }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (open) el.showModal();
    return () => el.close();
  }, [open]);
  return (
    <dialog
      id={id}
      ref={ref}
      className={drawer ? 'drawer' : className}
      aria-label={title}
      onKeyDown={onKeyDown}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        {showHeader && <header>
          <h2>{title}</h2>
          <button onClick={close} aria-label="Đóng">
            ×
          </button>
        </header>}
        {children}
      </div>
    </dialog>
  );
}
