import React from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';
import { useStudy } from '../context/StudyContext.jsx';

export default function ToastStack() {
  const { toasts, dismissToast } = useStudy();
  if (!toasts.length) return null;

  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((t) => {
        const icon =
          t.tone === 'success' ? (
            <CheckCircle2 size={17} color="var(--teal)" />
          ) : t.tone === 'warning' ? (
            <AlertTriangle size={17} color="var(--amber)" />
          ) : t.tone === 'error' ? (
            <AlertTriangle size={17} color="var(--rose)" />
          ) : (
            <Info size={17} color="var(--primary)" />
          );
        return (
          <div key={t.id} className="toast">
            {icon}
            <span style={{ flex: 1 }}>{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              style={{ color: 'var(--text-muted)', padding: 2 }}
              aria-label="Close notification"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
