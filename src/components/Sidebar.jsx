import {
  LayoutGrid, Calendar, CalendarDays, Users, AlertTriangle, Car,
  BarChart3, Settings, UserRound, TrafficCone, MessagesSquare,
} from "lucide-react";
import { useAppData } from "../context/AppDataContext";

const NAV_ITEMS = [
  { id: "visao-geral", label: "Visão Geral", icon: LayoutGrid },
  { id: "calendario", label: "Calendário", icon: CalendarDays },
  { id: "eventos", label: "Eventos", icon: Calendar },
  { id: "artistas", label: "Artistas", icon: UserRound },
  { id: "comitivas", label: "Comitivas", icon: Users },
  { id: "semaforo", label: "Painel Semáforo", icon: TrafficCone },
  { id: "alertas", label: "Alertas", icon: AlertTriangle },
  { id: "motoristas", label: "Motoristas", icon: Car },
  { id: "bi", label: "Business Intelligence", icon: BarChart3 },
  { id: "suporte", label: "Suporte & Feedback", icon: MessagesSquare },
  { id: "modulos", label: "Configurações", icon: Settings },
];

export default function Sidebar({ active, onNavigate, open, onClose, utilizador }) {
  const { notificacoes } = useAppData();
  const badgeAlertas = notificacoes.filter((n) => n.severidade === "vermelho").length;
  const iniciais = (utilizador?.nome || "IRS")
    .split(" ")
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  return (
    <>
      {open && (
        <div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={onClose} />
      )}
      <aside
        className={`fixed lg:fixed top-0 left-0 z-40 w-[260px] h-screen bg-sidebar
        flex flex-col transition-transform duration-300 shadow-xl lg:shadow-none
        ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="px-5 pt-6 pb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gold-500 flex items-center justify-center font-display font-bold text-white text-sm shadow-lg shadow-gold-500/30">
              SG
            </div>
            <div>
              <p className="font-display font-semibold text-sidebar-text text-[15px] leading-tight tracking-tight">
                SGBILE
              </p>
              <p className="text-[11px] text-sidebar-muted leading-tight">
                Painel de Administração
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-2 px-3 space-y-1 min-h-0">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            const badge = item.id === "alertas" && badgeAlertas > 0 ? badgeAlertas : item.badge;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  onClose?.();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all duration-200
                  ${isActive
                    ? "bg-sidebar-active text-white shadow-lg shadow-sidebar-active/25"
                    : "text-sidebar-muted hover:text-sidebar-text hover:bg-white/5"
                  }`}
              >
                <Icon size={18} strokeWidth={2} />
                <span className="flex-1 text-left font-medium">{item.label}</span>
                {badge > 0 && (
                  <span className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-md
                    ${isActive ? "bg-white/20 text-white" : "bg-signal-red/20 text-signal-red"}`}>
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 mt-auto p-4 mx-3 mb-6 rounded-xl bg-white/5 border-t border-white/5">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-9 h-9 rounded-full bg-sidebar-active/30 flex items-center justify-center text-xs font-semibold text-sidebar-text">
              {iniciais}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-sidebar-text truncate">Investimento Rego Services</p>
              <p className="text-[10px] text-sidebar-muted truncate">{utilizador?.email || "sgbile@adminirs.com"}</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
