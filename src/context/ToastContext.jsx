import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { CheckCircle2, XCircle, X } from "lucide-react";
import { onApiToast } from "../lib/api";

const ToastContext = createContext(null);

let seq = 1;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef({});

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    clearTimeout(timers.current[id]);
    delete timers.current[id];
  }, []);

  const push = useCallback((tipo, mensagem) => {
    const id = seq++;
    setToasts((prev) => [...prev.slice(-3), { id, tipo, mensagem }]);
    timers.current[id] = setTimeout(() => remove(id), 4500);
  }, [remove]);

  // Escuta os toasts globais disparados automaticamente pelo cliente da API
  // (lib/api.js) sempre que uma ação de escrita (POST/PATCH/PUT/DELETE) é
  // concluída — assim toda a aplicação confirma ações sem código extra em
  // cada página.
  useEffect(() => onApiToast(({ tipo, mensagem }) => push(tipo, mensagem)), [push]);

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 w-[min(360px,calc(100vw-2.5rem))]">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 shadow-xl backdrop-blur-md rise-in
              ${t.tipo === "erro"
                ? "bg-signal-red/10 border-signal-red/30 text-signal-red"
                : "bg-signal-green/10 border-signal-green/30 text-signal-green"}`}
          >
            {t.tipo === "erro" ? <XCircle size={18} className="shrink-0 mt-0.5" /> : <CheckCircle2 size={18} className="shrink-0 mt-0.5" />}
            <p className="text-sm font-medium leading-snug flex-1 text-ink-100">{t.mensagem}</p>
            <button onClick={() => remove(t.id)} className="text-ink-500 hover:text-ink-100 shrink-0">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast deve ser usado dentro de ToastProvider");
  return ctx;
}
