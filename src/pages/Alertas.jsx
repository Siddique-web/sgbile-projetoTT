import { useCallback, useEffect, useState } from "react";
import { AlertOctagon, CalendarClock, Truck, Briefcase, File, RefreshCw, Check, Loader2 } from "lucide-react";
import { Panel, StatusPill } from "../components/ui";
import { api } from "../lib/api";
import { tryApi } from "../lib/apiHelper";
import { useAppData } from "../context/AppDataContext";

const CATEGORIAS = [
  { id: "todos", label: "Todos" },
  { id: "prazo_critico", label: "Prazos Críticos", icon: CalendarClock, emoji: "🛑" },
  { id: "conflito_escala", label: "Conflitos de Escala", icon: Truck, emoji: "🚗" },
  { id: "operacao_tempo_real", label: "Operação em Tempo Real", icon: AlertOctagon, emoji: "🚦" },
  { id: "governacao", label: "Governação & Parcerias", icon: Briefcase, emoji: "💼" },
];

const ESTADOS = [
  { id: "todos", label: "Todos" },
  { id: "vermelho", label: "Crítico" },
  { id: "amarelo", label: "Atenção" },
  { id: "verde", label: "No prazo" },
];

const LABEL_ACAO = {
  confirmar_recebimento: "Confirmar recebimento",
  confirmar_chegada: "Confirmar chegada",
  validar_visto: "Validar visto",
  submeter_relatorio_parceiro: "Submeter relatório",
  iniciar_viagem: "Iniciar viagem",
  concluir_viagem: "Concluir viagem",
  confirmar_rider: "Confirmar rider",
};

function iconePara(categoria) {
  return CATEGORIAS.find((c) => c.id === categoria)?.icon || File;
}

export default function Alertas() {
  const { notifyDataChanged } = useAppData();
  const [estadoFiltro, setEstadoFiltro] = useState("todos");
  const [categoriaFiltro, setCategoriaFiltro] = useState("todos");
  const [alertas, setAlertas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [resolvendo, setResolvendo] = useState(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    const dados = await tryApi(() => api.getAlertas(), () => []);
    setAlertas(dados || []);
    setCarregando(false);
  }, []);

  useEffect(() => {
    carregar();
    const id = setInterval(carregar, 20000);
    return () => clearInterval(id);
  }, [carregar]);

  const lista = alertas.filter(
    (a) => (estadoFiltro === "todos" || a.estado === estadoFiltro) && (categoriaFiltro === "todos" || a.categoria === categoriaFiltro)
  );

  const counts = {
    vermelho: alertas.filter((a) => a.estado === "vermelho").length,
    amarelo: alertas.filter((a) => a.estado === "amarelo").length,
    verde: alertas.filter((a) => a.estado === "verde").length,
  };

  async function resolverAlerta(a) {
    setResolvendo(`${a.origem}-${a.id}`);
    try {
      if (a.origem === "manual") {
        await api.atualizarAlerta(a.id, { estado: "verde" });
      } else if (a.acaoResolver && a.refId) {
        await api.resolverAlerta({ acao: a.acaoResolver, refId: a.refId, eventoId: a.eventoId });
      } else if (a.acaoResolver === "iniciar_viagem" && a.refId) {
        await api.resolverAlerta({ acao: "concluir_viagem", refId: a.refId });
      }
      await carregar();
      notifyDataChanged();
    } catch (err) {
      alert(err.message);
    } finally {
      setResolvendo(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <p className="text-sm text-ink-500 max-w-2xl">
          Alertas calculados em tempo real a partir dos eventos, comitivas, vistos, materiais e motoristas que preencheres.
          Usa os botões de confirmação para actualizar o estado quando a tarefa estiver concluída.
        </p>
        <button
          type="button"
          onClick={carregar}
          disabled={carregando}
          className="flex items-center gap-1.5 text-xs font-medium text-gold-400 border border-gold-500/30 px-3 py-2 rounded-lg hover:bg-gold-500/10"
        >
          <RefreshCw size={13} className={carregando ? "animate-spin" : ""} /> Actualizar
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-signal-red/10 border border-signal-red/30 rounded-xl p-4">
          <p className="text-2xl font-display font-semibold text-signal-red tabular">{counts.vermelho}</p>
          <p className="text-xs text-ink-300 mt-1">Críticos — ação hoje</p>
        </div>
        <div className="bg-signal-amber/10 border border-signal-amber/30 rounded-xl p-4">
          <p className="text-2xl font-display font-semibold text-signal-amber tabular">{counts.amarelo}</p>
          <p className="text-xs text-ink-300 mt-1">Atenção — esta semana</p>
        </div>
        <div className="bg-signal-green/10 border border-signal-green/30 rounded-xl p-4">
          <p className="text-2xl font-display font-semibold text-signal-green tabular">{counts.verde}</p>
          <p className="text-xs text-ink-300 mt-1">No prazo</p>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {CATEGORIAS.map((c) => (
          <button
            key={c.id}
            onClick={() => setCategoriaFiltro(c.id)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors
              ${categoriaFiltro === c.id ? "bg-gold-500 text-base-950" : "bg-base-800 text-ink-300 hover:text-ink-100 border border-base-700"}`}
          >
            {c.emoji && <span>{c.emoji}</span>} {c.label}
          </button>
        ))}
      </div>

      <Panel
        title="Painel de Controlo de Alertas"
        subtitle={`${lista.length} alerta(s) no filtro actual · recalculado a cada 20s`}
        action={
          <div className="flex gap-1 bg-base-800 rounded-lg p-1">
            {ESTADOS.map((f) => (
              <button
                key={f.id}
                onClick={() => setEstadoFiltro(f.id)}
                className={`text-xs px-2.5 py-1 rounded-md font-medium transition-colors ${
                  estadoFiltro === f.id ? "bg-base-700 text-ink-100" : "text-ink-500 hover:text-ink-300"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        }
      >
        <div className="space-y-2.5">
          {carregando && <p className="text-sm text-ink-500 text-center py-6 flex items-center justify-center gap-2"><Loader2 size={16} className="animate-spin" /> A calcular alertas…</p>}
          {!carregando && lista.map((a) => {
            const Icon = iconePara(a.categoria);
            const chave = `${a.origem}-${a.id}`;
            const podeResolver = a.origem === "manual" || (a.acaoResolver && a.refId);
            const labelBtn = a.origem === "manual" ? "Marcar como resolvido" : LABEL_ACAO[a.acaoResolver] || "Confirmar";

            return (
              <div
                key={chave}
                className="relative pl-4 pr-4 py-3.5 bg-base-800 rounded-lg border border-base-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 overflow-hidden"
              >
                <span
                  className={`absolute left-0 top-0 bottom-0 w-1 ${
                    a.estado === "vermelho" ? "bg-signal-red" : a.estado === "amarelo" ? "bg-signal-amber" : "bg-signal-green"
                  }`}
                />
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="mt-0.5 p-1.5 rounded-md bg-base-700 text-ink-300 shrink-0">
                    <Icon size={14} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink-100">{a.item}</p>
                    <p className="text-xs text-ink-500 mt-0.5 max-w-xl">{a.mensagem || `${a.tipo} · ${a.comitiva || ""}`}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0 flex-wrap">
                  {a.prazo && <span className="text-xs font-mono text-ink-300">{a.prazo}</span>}
                  <StatusPill estado={a.estado} pulse={a.estado === "vermelho"} />
                  {podeResolver && a.estado !== "verde" && (
                    <button
                      type="button"
                      disabled={resolvendo === chave}
                      onClick={() => resolverAlerta(a)}
                      className="flex items-center gap-1 text-xs font-semibold bg-gold-500 hover:bg-gold-400 text-base-950 px-3 py-1.5 rounded-lg shadow-md transition-colors disabled:opacity-50"
                    >
                      {resolvendo === chave ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                      {resolvendo === chave ? "A actualizar…" : labelBtn}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {!carregando && lista.length === 0 && (
            <p className="text-sm text-ink-500 text-center py-6">Nenhum alerta neste filtro. Tudo sob controlo.</p>
          )}
        </div>
      </Panel>
    </div>
  );
}
