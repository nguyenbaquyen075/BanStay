import { useEffect, useRef } from 'react';
export default function Dialog({ title, children, close, drawer = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={drawer ? 'drawer' : ''}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <header>
          <h2>{title}</h2>
          <button onClick={close} aria-label="Đóng">
            ×
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
