import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Icon } from '../components/Icons.jsx';

const ToastContext = createContext(null);

const TONE = {
  success: { icon: 'check-circle', className: 'text-success', ring: 'rgb(var(--success))' },
  error: { icon: 'alert', className: 'text-danger', ring: 'rgb(var(--danger))' },
  info: { icon: 'info', className: 'text-brand', ring: 'rgb(var(--brand))' }
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback((message, tone = 'info', ttl = 4200) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((list) => [...list, { id, message, tone }]);
    setTimeout(() => dismiss(id), ttl);
  }, [dismiss]);

  const value = useMemo(() => ({
    toast: push,
    success: (message) => push(message, 'success'),
    error: (message) => push(message, 'error'),
    info: (message) => push(message, 'info')
  }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] flex w-[min(24rem,calc(100vw-2.5rem))] flex-col gap-2.5">
        {toasts.map((item) => {
          const tone = TONE[item.tone] || TONE.info;
          return (
            <div
              key={item.id}
              role="status"
              className="card animate-pop-in flex items-start gap-3 px-4 py-3 text-sm"
              style={{ borderColor: `color-mix(in srgb, ${tone.ring} 40%, transparent)` }}
            >
              <Icon name={tone.icon} className={`mt-0.5 h-4 w-4 shrink-0 ${tone.className}`} />
              <span className="flex-1 leading-snug text-ink">{item.message}</span>
              <button
                onClick={() => dismiss(item.id)}
                className="text-faint transition-colors hover:text-ink"
                aria-label="Dismiss notification"
              >
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
