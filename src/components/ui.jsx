import { TrendingUp, TrendingDown, Minus } from "lucide-react";

export function Panel({ title, subtitle, children, className = "", action }) {
  return (
    <div className={`card-surface ${className}`}>
      {(title || action) && (
        <div className="flex items-start justify-between px-5 pt-4 pb-3 border-b border-base-700">
          <div>
            {title && (
              <h3 className="font-display text-sm font-semibold text-ink-100 tracking-tight">
                {title}
              </h3>
            )}
            {subtitle && <p className="text-xs text-ink-500 mt-0.5">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className="p-5">{children}</div>
    </div>
  );
}

const trendIcon = { up: TrendingUp, down: TrendingDown, neutral: Minus };
const trendColor = {
  up: "text-signal-green",
  down: "text-signal-red",
  neutral: "text-ink-500",
};

export function KpiCard({ label, value, delta, trend }) {
  const TrendIcon = trendIcon[trend] || Minus;
  return (
    <div className="card-surface p-5 rise-in">
      <p className="text-xs font-medium text-ink-500 mb-2">{label}</p>
      <div className="flex items-end justify-between gap-2">
        <p className="font-display text-3xl font-bold text-ink-100 tabular tracking-tight">
          {value}
        </p>
        <span className={`flex items-center gap-1 text-[11px] mb-1 font-medium ${trendColor[trend]}`}>
          <TrendIcon size={12} />
        </span>
      </div>
      <p className="text-[11px] text-ink-500 mt-1.5">{delta}</p>
    </div>
  );
}

const ESTADO_CONFIG = {
  verde: { color: "bg-signal-green", text: "text-signal-green", bg: "bg-signal-green/10", label: "No prazo" },
  amarelo: { color: "bg-signal-amber", text: "text-signal-amber", bg: "bg-signal-amber/10", label: "Atenção" },
  vermelho: { color: "bg-signal-red", text: "text-signal-red", bg: "bg-signal-red/10", label: "Crítico" },
  ok: { color: "bg-signal-green", text: "text-signal-green", bg: "bg-signal-green/10", label: "Em dia" },
  atencao: { color: "bg-signal-amber", text: "text-signal-amber", bg: "bg-signal-amber/10", label: "Atenção" },
  critico: { color: "bg-signal-red", text: "text-signal-red", bg: "bg-signal-red/10", label: "Crítico" },
  confirmado: { color: "bg-signal-green", text: "text-signal-green", bg: "bg-signal-green/10", label: "Confirmado" },
  em_preparacao: { color: "bg-signal-amber", text: "text-signal-amber", bg: "bg-signal-amber/10", label: "Em preparação" },
  pendente: { color: "bg-signal-red", text: "text-signal-red", bg: "bg-signal-red/10", label: "Pendente" },
  em_rota: { color: "bg-signal-blue", text: "text-signal-blue", bg: "bg-signal-blue/10", label: "Em rota" },
  aguardando: { color: "bg-ink-500", text: "text-ink-300", bg: "bg-base-700", label: "Aguardando" },
  atraso: { color: "bg-signal-red", text: "text-signal-red", bg: "bg-signal-red/10", label: "Atraso" },
  planeamento: { color: "bg-signal-blue", text: "text-signal-blue", bg: "bg-signal-blue/10", label: "Planeamento" },
  em_curso: { color: "bg-signal-amber", text: "text-signal-amber", bg: "bg-signal-amber/10", label: "Em curso" },
  concluido: { color: "bg-signal-green", text: "text-signal-green", bg: "bg-signal-green/10", label: "Concluído" },
};

// Estados específicos do checklist de recursos (Motor de Modelos de Eventos).
// Mantidos num mapa próprio para não colidir com ESTADO_CONFIG.pendente
// (que noutros módulos representa "crítico"); aqui "pendente" é neutro —
// significa apenas "ainda não iniciado".
const CHECKLIST_CONFIG = {
  verde: { color: "bg-signal-green", text: "text-signal-green", bg: "bg-signal-green/10", label: "Completo" },
  amarelo: { color: "bg-signal-amber", text: "text-signal-amber", bg: "bg-signal-amber/10", label: "Parcial" },
  vermelho: { color: "bg-signal-red", text: "text-signal-red", bg: "bg-signal-red/10", label: "Em falta" },
  pendente: { color: "bg-ink-500", text: "text-ink-300", bg: "bg-base-700", label: "Pendente" },
};

export function ChecklistStatusPill({ estado }) {
  const cfg = CHECKLIST_CONFIG[estado] || CHECKLIST_CONFIG.pendente;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-1 rounded-md ${cfg.bg} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.color}`} />
      {cfg.label}
    </span>
  );
}

export function StatusPill({ estado, pulse = false }) {
  const cfg = ESTADO_CONFIG[estado] || ESTADO_CONFIG.aguardando;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-1 rounded-md ${cfg.bg} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.color} ${pulse ? "pulse-dot" : ""}`} />
      {cfg.label}
    </span>
  );
}

// Elemento de assinatura visual: barra vertical de semáforo ao lado de um item crítico
export function SemaphoreBar({ estado }) {
  const cfg = ESTADO_CONFIG[estado] || ESTADO_CONFIG.aguardando;
  return <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl ${cfg.color}`} />;
}
