"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { AlertCircle, Check, Info, X } from "lucide-react";
import { cn, uid } from "@/lib/utils";

export type ToastKind = "success" | "error" | "info";
type ToastItem = { id: string; title: string; description?: string; kind: ToastKind; leaving?: boolean };
type ToastContextValue = { toast: (title: string, options?: { description?: string; kind?: ToastKind }) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const dismiss = useCallback((id: string) => {
    setItems((current) => current.map((item) => item.id === id ? { ...item, leaving: true } : item));
    window.setTimeout(() => setItems((current) => current.filter((item) => item.id !== id)), 220);
  }, []);
  const toast = useCallback((title: string, options?: { description?: string; kind?: ToastKind }) => {
    const id = uid("toast");
    const kind = options?.kind ?? "info";
    setItems((current) => [...current.slice(-3), { id, title, description: options?.description, kind }]);
    window.setTimeout(() => dismiss(id), kind === "error" ? 7000 : 4500);
  }, [dismiss]);
  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-[100] flex w-[min(420px,calc(100vw-28px))] -translate-x-1/2 flex-col gap-2" aria-live="polite">
        {items.map((item) => (
          <div
            key={item.id}
            className={cn(
              "pointer-events-auto flex items-start gap-3 rounded-2xl border border-white/10 bg-[#20241f]/95 p-4 text-white shadow-[0_18px_60px_rgba(0,0,0,.25)] backdrop-blur-xl transition-all duration-200",
              item.leaving ? "translate-y-3 opacity-0" : "animate-toast-in",
            )}
          >
            <span className={cn(
              "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full",
              item.kind === "error" ? "bg-[#f47b62] text-[#44150c]" : item.kind === "success" ? "bg-[#b8f244] text-[#253213]" : "bg-white/15",
            )}>
              {item.kind === "error" ? <AlertCircle size={15} /> : item.kind === "success" ? <Check size={16} /> : <Info size={15} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{item.title}</p>
              {item.description && <p className="mt-1 text-xs leading-5 text-white/65">{item.description}</p>}
            </div>
            <button type="button" onClick={() => dismiss(item.id)} className="rounded-md p-1 text-white/50 transition hover:bg-white/10 hover:text-white" aria-label="Dismiss notification">
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
