import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { Panel, StatusPill } from "../components/ui";
import { api } from "../lib/api";
import { tryApi } from "../lib/apiHelper";
import { eventos as eventosMock } from "../data/mockData";
import { useAppData } from "../context/AppDataContext";

const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

const COR_ESTADO = {
  planeamento: "border-signal-blue/40 bg-signal-blue/10",
  em_curso: "border-signal-amber/40 bg-signal-amber/10",
  concluido: "border-signal-green/40 bg-signal-green/10",
};

function diasNoMes(ano, mes) {
  return new Date(ano, mes + 1, 0).getDate();
}

function parseData(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m: m - 1, d };
}

export default function Calendario({ onNavigate }) {
  const { notifyDataChanged } = useAppData();
  const hoje = new Date();
  const [ano, setAno] = useState(hoje.getFullYear());
  const [mes, setMes] = useState(hoje.getMonth());
  const [eventos, setEventos] = useState(eventosMock);
  const [diaSel, setDiaSel] = useState(null);

  useEffect(() => {
    tryApi(() => api.getEventos(), () => eventosMock).then(setEventos);
    const id = setInterval(() => {
      tryApi(() => api.getEventos(), () => eventosMock).then(setEventos);
    }, 30000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    notifyDataChanged();
  }, [eventos, notifyDataChanged]);

  const eventosPorDia = useMemo(() => {
    const map = {};
    eventos.forEach((e) => {
      const inicio = parseData(e.dataInicio);
      const fim = parseData(e.dataFim || e.dataInicio);
      if (!inicio) return;
      const cur = new Date(inicio.y, inicio.m, inicio.d);
      const end = fim ? new Date(fim.y, fim.m, fim.d) : cur;
      while (cur <= end) {
        const chave = `${cur.getFullYear()}-${cur.getMonth()}-${cur.getDate()}`;
        if (!map[chave]) map[chave] = [];
        if (!map[chave].some((x) => x.id === e.id)) map[chave].push(e);
        cur.setDate(cur.getDate() + 1);
      }
    });
    return map;
  }, [eventos]);

  const totalDias = diasNoMes(ano, mes);
  const primeiroDiaSemana = new Date(ano, mes, 1).getDay();
  const offset = primeiroDiaSemana === 0 ? 6 : primeiroDiaSemana - 1;

  const eventosDiaSel = diaSel != null
    ? eventosPorDia[`${ano}-${mes}-${diaSel}`] || []
    : [];

  function mudarMes(delta) {
    let m = mes + delta;
    let a = ano;
    if (m < 0) { m = 11; a -= 1; }
    if (m > 11) { m = 0; a += 1; }
    setMes(m);
    setAno(a);
    setDiaSel(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink-100 flex items-center gap-2">
            <CalendarDays size={22} className="text-gold-500" />
            Calendário Anual de Eventos
          </h2>
          <p className="text-sm text-ink-500 mt-1">
            Estados actualizados automaticamente · em curso 2h antes do dia · concluído após meia-noite do dia seguinte
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => mudarMes(-1)} className="p-2 rounded-lg border border-base-700 hover:bg-base-800 text-ink-300">
            <ChevronLeft size={18} />
          </button>
          <span className="font-display font-semibold text-ink-100 min-w-[160px] text-center">
            {MESES[mes]} {ano}
          </span>
          <button type="button" onClick={() => mudarMes(1)} className="p-2 rounded-lg border border-base-700 hover:bg-base-800 text-ink-300">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <Panel>
        <div className="grid grid-cols-7 gap-1 mb-2">
          {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((d) => (
            <div key={d} className="text-center text-[11px] font-medium text-ink-500 py-1">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: offset }).map((_, i) => (
            <div key={`e-${i}`} className="min-h-[72px]" />
          ))}
          {Array.from({ length: totalDias }).map((_, i) => {
            const dia = i + 1;
            const chave = `${ano}-${mes}-${dia}`;
            const evs = eventosPorDia[chave] || [];
            const isHoje = hoje.getFullYear() === ano && hoje.getMonth() === mes && hoje.getDate() === dia;
            const sel = diaSel === dia;
            return (
              <button
                key={dia}
                type="button"
                onClick={() => setDiaSel(dia)}
                className={`min-h-[72px] p-1.5 rounded-xl border text-left transition-all ${
                  sel ? "border-gold-500 bg-gold-500/10 ring-1 ring-gold-500/30" :
                  isHoje ? "border-gold-500/50 bg-base-800" : "border-base-700 hover:border-base-600 bg-base-850"
                }`}
              >
                <span className={`text-xs font-mono ${isHoje ? "text-gold-400 font-bold" : "text-ink-500"}`}>{dia}</span>
                <div className="mt-1 space-y-0.5">
                  {evs.slice(0, 2).map((e) => (
                    <div
                      key={e.id}
                      className={`text-[9px] leading-tight truncate px-1 py-0.5 rounded border ${COR_ESTADO[e.statusEvento] || "border-base-600"}`}
                      title={e.nome}
                    >
                      {e.nome.length > 14 ? `${e.nome.slice(0, 14)}…` : e.nome}
                    </div>
                  ))}
                  {evs.length > 2 && (
                    <span className="text-[9px] text-ink-500">+{evs.length - 2}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </Panel>

      {diaSel != null && (
        <Panel title={`Eventos — ${diaSel} ${MESES[mes]} ${ano}`}>
          {eventosDiaSel.length === 0 ? (
            <p className="text-sm text-ink-500 py-4 text-center">Nenhum evento neste dia.</p>
          ) : (
            <div className="space-y-3">
              {eventosDiaSel.map((e) => (
                <div key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-base-700 bg-base-800">
                  <div>
                    <p className="font-medium text-ink-100">{e.nome}</p>
                    <p className="text-xs text-ink-500 mt-0.5">{e.local || "Local a definir"}</p>
                    {(e.empresasParceiras || []).length > 0 && (
                      <p className="text-[11px] text-signal-blue mt-1">
                        Parceiros: {e.empresasParceiras.join(", ")}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusPill estado={e.statusEvento} />
                    {onNavigate && (
                      <button
                        type="button"
                        onClick={() => onNavigate("eventos")}
                        className="text-xs text-gold-400 hover:text-gold-300 font-medium"
                      >
                        Ver evento
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
