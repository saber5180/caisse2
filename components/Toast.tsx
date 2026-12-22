"use client";
import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, XCircle, Info } from "lucide-react";

type T = { id: number; kind: "success" | "error" | "info"; text: string };
const Ctx = createContext<(kind: T["kind"], text: string) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const push = useCallback((kind: T["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s, { id, kind, text }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 4200);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="fixed bottom-5 left-1/2 z-[100] flex -translate-x-1/2 flex-col items-center gap-2">
        {items.map((t) => (
          <div key={t.id} className="animate-in flex items-center gap-2.5 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-2xl shadow-slate-900/30 dark:bg-slate-800 dark:ring-1 dark:ring-slate-700">
            {t.kind === "success" ? <CheckCircle2 className="size-4 text-emerald-400" /> : t.kind === "error" ? <XCircle className="size-4 text-rose-400" /> : <Info className="size-4 text-sky-400" />}
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
