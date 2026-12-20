"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

type ToastTone = "info" | "success" | "error";

type ToastAction = { label: string; onClick: () => void };

type Toast = { id: number; message: string; tone: ToastTone; action?: ToastAction };

const ToastContext = createContext<{
  show: (message: string, tone?: ToastTone, action?: ToastAction) => void;
} | null>(null);

const tones: Record<ToastTone, string> = {
  info: "border-line bg-surface text-ink",
  success: "border-success-border bg-success-soft text-brand-dark",
  error: "border-danger-border bg-danger-soft text-danger",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const show = useCallback((message: string, tone: ToastTone = "info", action?: ToastAction) => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current.slice(-2), { id, message, tone, action }]);
    const lifetime = action ? 7000 : 4000;
    setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), lifetime);
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        aria-relevant="additions text"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-start gap-2 sm:inset-x-auto sm:left-4"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === "error" ? "alert" : "status"}
            className={`pointer-events-auto flex max-w-sm items-center gap-3 rounded-[var(--radius-sm)] border px-3 py-2 text-sm shadow-[var(--shadow-lift)] ${tones[toast.tone]}`}
          >
            <span className="min-w-0 flex-1">{toast.message}</span>
            {toast.action ? (
              <button
                type="button"
                onClick={() => {
                  const action = toast.action;
                  setToasts((current) => current.filter((item) => item.id !== toast.id));
                  action?.onClick();
                }}
                className="shrink-0 font-medium underline underline-offset-2"
              >
                {toast.action.label}
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
