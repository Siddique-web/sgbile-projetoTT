import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { Panel, StatusPill } from "../components/ui";
import { useAppData } from "../context/AppDataContext";

export default function Semaforo({ onNavigate }) {
  const { notificacoes } = useAppData();

  const vermelhos = notificacoes.filter((n) => n.severidade === "vermelho");
  const amarelos = notificacoes.filter((n) => n.severidade === "amarelo");
  const verdes = notificacoes.filter((n) => n.severidade === "verde");

  const colunas = [
    { id: "vermelho", titulo: "Crítico", cor: "border-signal-red/40 bg-signal-red/5", icon: XCircle, items: vermelhos },
    { id: "amarelo", titulo: "Alerta", cor: "border-signal-amber/40 bg-signal-amber/5", icon: AlertTriangle, items: amarelos },
    { id: "verde", titulo: "OK / Em curso", cor: "border-signal-green/40 bg-signal-green/5", icon: CheckCircle2, items: verdes },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-ink-100">Painel Semáforo</h2>
        <p className="text-sm text-ink-500 mt-1">
          Eventos agrupados por risco de falha — materiais pendentes, prazos a 72h, logística internacional incompleta e alocações em conflito.
        </p>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        {colunas.map(({ id, titulo, cor, icon: Icon, items }) => (
          <Panel key={id} title={titulo} subtitle={`${items.length} item(ns)`}>
            <div className={`rounded-xl border p-3 min-h-[200px] ${cor}`}>
              {items.length === 0 ? (
                <p className="text-sm text-ink-500 text-center py-8">Nenhum alerta neste nível.</p>
              ) : (
                <ul className="space-y-2">
                  {items.map((n) => (
                    <li key={n.id} className="bg-base-850/80 border border-base-700 rounded-lg p-3">
                      <p className="text-sm font-medium text-ink-100">{n.titulo}</p>
                      <p className="text-xs text-ink-500 mt-1">{n.mensagem}</p>
                      {n.eventoId && onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate("eventos")}
                          className="text-[11px] text-gold-400 mt-2 hover:text-gold-300"
                        >
                          Ir para evento →
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Panel>
        ))}
      </div>

      <Panel title="Legenda automática">
        <div className="grid sm:grid-cols-3 gap-4 text-sm">
          <div className="flex items-start gap-2">
            <StatusPill estado="vermelho" />
            <p className="text-ink-500 text-xs">Material não recebido com prazo ≤ 72h ou alerta crítico de visto/voo.</p>
          </div>
          <div className="flex items-start gap-2">
            <StatusPill estado="amarelo" />
            <p className="text-ink-500 text-xs">Artista internacional sem transporte ensaio ou material pendente.</p>
          </div>
          <div className="flex items-start gap-2">
            <StatusPill estado="verde" />
            <p className="text-ink-500 text-xs">Eventos em curso ou operações dentro do previsto.</p>
          </div>
        </div>
      </Panel>
    </div>
  );
}
