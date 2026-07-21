import { useEffect, useRef, useState } from "react";
import { Menu, ChevronDown, Bell, Search, Sun, Moon, X } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { useAppData } from "../context/AppDataContext";
import { api } from "../lib/api";
import { tryApi } from "../lib/apiHelper";

const COR_SEV = {
  vermelho: "bg-signal-red/15 text-signal-red border-signal-red/30",
  amarelo: "bg-signal-amber/15 text-signal-amber border-signal-amber/30",
  verde: "bg-signal-green/15 text-signal-green border-signal-green/30",
};

export default function Topbar({ onMenuClick, pageTitle, utilizador, onLogout }) {
  const { theme, toggleTheme } = useTheme();
  const { notificacoes, refreshNotificacoes, stats } = useAppData();
  const [aberto, setAberto] = useState(false);
  const [tenant, setTenant] = useState(null);
  const ref = useRef(null);
  const isLight = theme === "light";
  const naoLidas = notificacoes.length;

  const ultimoEvento = stats?.ultimoEvento;
  const subtitulo = ultimoEvento
    ? `${ultimoEvento.nome}${ultimoEvento.local ? ` · ${ultimoEvento.local}` : ""}`
    : tenant?.eventoAtivo
      ? `${tenant.eventoAtivo}${tenant.cidade ? ` · ${tenant.cidade}` : ""}`
      : "Investimento Rego Services · SGBILE";

  useEffect(() => {
    refreshNotificacoes();
    tryApi(() => api.getTenant(), () => null).then(setTenant);
  }, [refreshNotificacoes, stats?.ultimoEvento?.id]);

  useEffect(() => {
    function fora(e) {
      if (ref.current && !ref.current.contains(e.target)) setAberto(false);
    }
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, []);

  return (
    <header
      className="sticky top-0 z-20 border-b border-base-700 backdrop-blur-md"
      style={{ background: "var(--t-topbar-bg)" }}
    >
      <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 gap-4">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 -ml-2 text-ink-500 hover:text-ink-100 rounded-lg hover:bg-base-800"
            aria-label="Abrir menu"
          >
            <Menu size={20} />
          </button>
          <div className="min-w-0 hidden sm:block">
            <h1 className="font-display text-lg font-semibold text-ink-100 truncate">
              {pageTitle}
            </h1>
            <p className="text-xs text-ink-500 truncate" title={subtitulo}>
              {subtitulo}
            </p>
          </div>
        </div>

        <div className="hidden md:flex flex-1 max-w-md mx-4">
          <div className="relative w-full">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-500" />
            <input
              type="search"
              placeholder="Pesquisar eventos, artistas, recursos..."
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-base-800 border border-base-700 rounded-xl text-ink-100 placeholder:text-ink-500 outline-none focus:border-gold-500 transition-colors"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2.5 rounded-xl border border-base-700 bg-base-850 text-ink-500 hover:text-ink-100 hover:border-gold-500/40 transition-all"
            aria-label={isLight ? "Activar tema escuro" : "Activar tema claro"}
          >
            {isLight ? <Moon size={18} /> : <Sun size={18} className="text-gold-400" />}
          </button>

          <div className="relative" ref={ref}>
            <button
              type="button"
              onClick={() => setAberto((v) => !v)}
              className="relative p-2.5 rounded-xl text-ink-500 hover:text-ink-100 hover:bg-base-800 transition-colors border border-transparent hover:border-base-700"
              aria-label="Notificações"
            >
              <Bell size={18} />
              {naoLidas > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-signal-red text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-base-850">
                  {naoLidas > 9 ? "9+" : naoLidas}
                </span>
              )}
            </button>

            {aberto && (
              <div className="absolute right-0 mt-2 w-[min(360px,calc(100vw-2rem))] max-h-[420px] overflow-y-auto rounded-xl border border-base-700 bg-base-850 shadow-2xl z-50">
                <div className="flex items-center justify-between px-4 py-3 border-b border-base-700 sticky top-0 bg-base-850">
                  <p className="text-sm font-semibold text-ink-100">Notificações</p>
                  <button type="button" onClick={() => setAberto(false)} className="text-ink-500 hover:text-ink-300">
                    <X size={16} />
                  </button>
                </div>
                {notificacoes.length === 0 ? (
                  <p className="text-sm text-ink-500 p-6 text-center">Sem notificações novas.</p>
                ) : (
                  <ul className="divide-y divide-base-700">
                    {notificacoes.map((n) => (
                      <li key={n.id} className="px-4 py-3 hover:bg-base-800/80">
                        <div className={`inline-block text-[10px] font-medium px-2 py-0.5 rounded border mb-1.5 ${COR_SEV[n.severidade] || COR_SEV.amarelo}`}>
                          {n.tipo.replace(/_/g, " ")}
                        </div>
                        <p className="text-sm font-medium text-ink-100">{n.titulo}</p>
                        <p className="text-xs text-ink-500 mt-0.5">{n.mensagem}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-base-700">
            <div className="w-9 h-9 rounded-full bg-gold-500/15 border border-gold-500/30 flex items-center justify-center text-xs font-semibold text-gold-500">
              {(utilizador?.nome || "IRS").split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
            </div>
            <div className="leading-tight">
              <p className="text-xs font-semibold text-ink-100">{utilizador?.nome || "Utilizador"}</p>
              <p className="text-[10px] text-ink-500">{utilizador?.role || tenant?.nome || "SGBILE"}</p>
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="text-[10px] font-medium text-ink-500 hover:text-signal-red px-2 py-1 rounded-lg hover:bg-signal-red/10 transition-colors"
              >
                Sair
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
