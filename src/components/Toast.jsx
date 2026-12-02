import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onClose, 3200);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  if (!toast) return null;

  const isError = toast.tipo === 'erro';
  const isInfo = toast.tipo === 'info';

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: '1.5rem',
        right: '1.5rem',
        zIndex: 999,
        display: 'flex',
        alignItems: 'center',
        gap: '0.65rem',
        padding: '0.85rem 1.15rem',
        borderRadius: '14px',
        background: isError ? '#991b1b' : isInfo ? '#1e293b' : '#065f46',
        color: '#ffffff',
        fontSize: '0.9rem',
        fontWeight: 600,
        boxShadow: '0 16px 32px -8px rgba(15, 23, 42, 0.35)',
        maxWidth: 'min(92vw, 420px)',
        animation: 'slideUpFade 0.25s ease'
      }}
    >
      {isError ? <AlertCircle size={18} /> : isInfo ? <Info size={18} /> : <CheckCircle2 size={18} />}
      <span style={{ flex: 1 }}>{toast.texto}</span>
      <button
        onClick={onClose}
        aria-label="Fechar aviso"
        style={{
          background: 'transparent',
          border: 'none',
          color: 'rgba(255,255,255,0.75)',
          cursor: 'pointer',
          display: 'flex',
          padding: '2px'
        }}
      >
        <X size={16} />
      </button>
    </div>
  );
}
