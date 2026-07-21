import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  AreaChart, Area, PieChart, Pie, Cell,
} from "recharts";
import {
  ArrowRight, Car, ClipboardCheck, Users, TrendingUp, Package, CalendarDays,
  FileSpreadsheet, FileText, AlertTriangle, Download, Filter, X, Loader2,
} from "lucide-react";
import { Panel, KpiCard, StatusPill } from "../components/ui";
import { api } from "../lib/api";
import { tryApi } from "../lib/apiHelper";
import { useTheme } from "../context/ThemeContext";
import { useAppData } from "../context/AppDataContext";

const CHART_THEME = {
  light: {
    tick: "#A3AED0", grid: "#E2E8F0", tooltipBg: "#FFFFFF", tooltipBorder: "#E2E8F0",
    barOrcamento: "#E2E8F0", barGasto: "#4318FF", pie: ["#4318FF", "#05CD99"],
    areaRed: "#EE5D50", areaAmber: "#FFB547", areaGreen: "#05CD99",
  },
  dark: {
    tick: "#8B93A1", grid: "#1F2530", tooltipBg: "#171C26", tooltipBorder: "#2A313F",
    barOrcamento: "#3A4252", barGasto: "#7551FF", pie: ["#7551FF", "#3FB67F"],
    areaRed: "#E0524A", areaAmber: "#E0A93A", areaGreen: "#3FB67F",
  },
};

function formatarMZN(v) {
  return `${(Number(v) || 0).toLocaleString("pt-PT")} MZN`;
}

export default function VisaoGeral({ onNavigate }) {
  const { theme } = useTheme();
  const { notificacoes, notifyDataChanged } = useAppData();
  const chart = CHART_THEME[theme] || CHART_THEME.light;
  const chartTextStyle = { fontSize: 11, fill: chart.tick };
  const tooltipStyle = { background: chart.tooltipBg, border: `1px solid ${chart.tooltipBorder}`, borderRadius: 12, fontSize: 12 };

  const [stats, setStats] = useState(null);
  const [eventosLista, setEventosLista] = useState([]);
  const [eventoFiltro, setEventoFiltro] = useState("");
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const filtros = eventoFiltro ? { eventoId: eventoFiltro } : {};
      const [s, ev] = await Promise.all([
        tryApi(() => api.getEstatisticasVisaoGeral(filtros), () => null),
        tryApi(() => api.getEventos(), () => []),
      ]);
      setStats(s);
      setEventosLista(Array.isArray(ev) ? ev : ev?.eventos || []);
    } finally {
      setCarregando(false);
    }
  }, [eventoFiltro]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const ultimoEvento = stats?.ultimoEvento;
  const kpis = stats?.kpis || [];
  const custosPorCategoria = stats?.custosPorCategoria || [];
  const tendenciaAlertas = stats?.tendenciaAlertas || [];
  const comitivasLive = stats?.comitivas || [];
  const motoristasLive = stats?.motoristas || [];
  const ridersResumo = stats?.ridersResumo || { confirmado: 0, emPreparacao: 0, pendente: 0, total: 0 };

  const dadosComparativo = useMemo(
    () => (stats?.eventos || []).map((e) => ({
      nome: e.nome.length > 18 ? `${e.nome.slice(0, 18)}…` : e.nome,
      orcamento: e.orcamento,
      gasto: e.custoRealCalculado,
    })),
    [stats]
  );

  const eixoY = stats?.ticksGrafico || { domain: [0, 150000], ticks: [50000, 100000, 150000] };

  const dadosAtivos = [
    { name: "Próprios", value: stats?.posicaoAtivos?.proprios || 0 },
    { name: "Alugados", value: stats?.posicaoAtivos?.alugados || 0 },
  ];

  const criticos = notificacoes.filter((n) => n.severidade === "vermelho");

  async function exportar(tipo) {
    const qs = eventoFiltro ? `?eventoId=${eventoFiltro}` : "";
    if (tipo === "excel") {
      const url = eventoFiltro
        ? api.getExportEventoExcelUrl(eventoFiltro)
        : api.getExportInteligenciaExcelUrl();
      await api.downloadFile(url, eventoFiltro ? "sgbile-evento.xlsx" : "sgbile-inteligencia.xlsx");
    } else {
      const url = eventoFiltro
        ? api.getExportEventoPdfUrl(eventoFiltro)
        : api.getExportInteligenciaPdfUrl();
      await api.downloadFile(url, eventoFiltro ? "sgbile-evento.pdf" : "sgbile-inteligencia.pdf");
    }
    notifyDataChanged();
  }

  if (carregando && !stats) {
    return (
      <div className="flex items-center justify-center py-24 text-ink-500 gap-2">
        <Loader2 size={20} className="animate-spin" /> A carregar painel de controlo...
      </div>
    );
  }

  const totalEventosLabel = eventoFiltro
    ? "Evento filtrado"
    : `${stats?.totalEventosGlobal ?? stats?.totalEventos ?? 0} eventos criados`;

  return (
    <div className="space-y-6">
      {/* Banner — último evento criado */}
      <div className="rounded-2xl bg-sidebar p-6 sm:p-8 text-sidebar-text shadow-xl shadow-sidebar/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-sidebar-active/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4 pointer-events-none" />
        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-sidebar-muted text-sm">Investimento Rego Services · SGBILE</p>
            <h2 className="font-display text-xl sm:text-2xl font-bold mt-1">
              {ultimoEvento?.nome || "Nenhum evento criado ainda"}
            </h2>
            <p className="text-sidebar-muted text-xs mt-2">
              {ultimoEvento?.local || "Local a definir"}
              {ultimoEvento?.dataInicio ? ` · ${new Date(ultimoEvento.dataInicio + "T00:00:00").toLocaleDateString("pt-PT")}` : ""}
              {" · "}
              {new Date().toLocaleDateString("pt-PT", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => exportar("excel")}
              className="flex items-center gap-2 text-xs font-semibold bg-white text-sidebar px-4 py-2.5 rounded-xl hover:bg-white/90 transition-colors"
            >
              <Download size={14} /> Exportar
            </button>
            <button
              onClick={() => onNavigate("eventos")}
              className="flex items-center gap-2 text-xs font-semibold bg-sidebar-active text-white px-4 py-2.5 rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-sidebar-active/30"
            >
              Gerir eventos <ArrowRight size={14} />
            </button>
          </div>
        </div>
        <div className="relative grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6">
          {[
            { label: "Total de eventos", value: stats?.totalEventosGlobal ?? stats?.totalEventos ?? 0 },
            { label: "Comitivas registadas", value: stats?.totalComitivas ?? 0 },
            { label: "Orçamento total", value: formatarMZN(stats?.totalOrcamento) },
            { label: "Gasto real", value: formatarMZN(stats?.totalGasto) },
          ].map((item) => (
            <div key={item.label} className="bg-white/10 backdrop-blur-sm rounded-xl px-4 py-3 border border-white/10">
              <p className="text-[10px] text-sidebar-muted uppercase tracking-wide">{item.label}</p>
              <p className="text-lg font-bold tabular mt-1">{item.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Filtro por evento */}
      <div className="flex flex-wrap items-center gap-3">
        <Filter size={16} className="text-ink-500" />
        <select
          value={eventoFiltro}
          onChange={(e) => setEventoFiltro(e.target.value)}
          className="bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 min-w-[220px]"
        >
          <option value="">Todos os eventos — estatísticas globais</option>
          {eventosLista.map((e) => (
            <option key={e.id} value={e.id}>{e.nome}</option>
          ))}
        </select>
        {eventoFiltro && (
          <button
            type="button"
            onClick={() => setEventoFiltro("")}
            className="text-xs text-ink-500 hover:text-ink-200 flex items-center gap-1"
          >
            <X size={12} /> Limpar filtro
          </button>
        )}
        <span className="text-xs text-ink-500 ml-auto">{totalEventosLabel} · execução {stats?.execucaoPercentual ?? 0}%</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <KpiCard key={k.label} {...k} />
        ))}
      </div>

      <Panel
        title="Inteligência de Eventos"
        subtitle={eventoFiltro ? "Dados do evento seleccionado" : "Agregado de todos os eventos criados"}
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <button type="button" onClick={() => exportar("excel")} className="text-xs text-ink-400 hover:text-ink-100 flex items-center gap-1 font-medium border border-base-600 px-2 py-1 rounded-md">
              <FileSpreadsheet size={12} /> Excel
            </button>
            <button type="button" onClick={() => exportar("pdf")} className="text-xs text-ink-400 hover:text-ink-100 flex items-center gap-1 font-medium border border-base-600 px-2 py-1 rounded-md">
              <FileText size={12} /> PDF
            </button>
            <button onClick={() => onNavigate("eventos")} className="text-xs text-gold-400 hover:text-gold-500 flex items-center gap-1 font-medium">
              Gerir eventos <ArrowRight size={13} />
            </button>
          </div>
        }
      >
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
          <StatCard icon={CalendarDays} label="Orçamento Total" value={formatarMZN(stats?.totalOrcamento)} />
          <StatCard icon={TrendingUp} label="Gasto Real Acumulado" value={formatarMZN(stats?.totalGasto)} />
          <StatCard icon={Package} label="Total em Alugueres" value={formatarMZN(stats?.totalAlugueres)} accent="amber" />
          <StatCard
            icon={Users}
            label="Lucro / Prejuízo Global"
            value={formatarMZN(stats?.lucroPrejuizoGlobal)}
            accent={(stats?.lucroPrejuizoGlobal ?? 0) >= 0 ? "green" : "red"}
          />
        </div>

        <div className="grid lg:grid-cols-2 gap-5">
          <div>
            <p className="text-xs text-ink-500 mb-2">Comparativo por evento — orçamento vs. gasto real (MZN, degraus de 50 000)</p>
            {dadosComparativo.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={dadosComparativo} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
                  <XAxis dataKey="nome" tick={chartTextStyle} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={chartTextStyle}
                    axisLine={false}
                    tickLine={false}
                    domain={eixoY.domain}
                    ticks={eixoY.ticks}
                    tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                  />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatarMZN(v)} />
                  <Bar dataKey="orcamento" fill={chart.barOrcamento} radius={[6, 6, 0, 0]} name="Orçamento" />
                  <Bar dataKey="gasto" fill={chart.barGasto} radius={[6, 6, 0, 0]} name="Gasto Real" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-sm text-ink-500 py-8 text-center">Cria o primeiro evento para ver o comparativo financeiro.</p>
            )}
          </div>
          <div>
            <p className="text-xs text-ink-500 mb-2">Posição de ativos — materiais próprios vs. alugados</p>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={dadosAtivos} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={3}>
                  {dadosAtivos.map((_, i) => (
                    <Cell key={i} fill={chart.pie[i % chart.pie.length]} stroke={chart.tooltipBg} strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex justify-center gap-4 mt-1">
              <span className="text-[11px] text-ink-500"><span className="inline-block w-2 h-2 rounded-full bg-gold-500 mr-1" />Próprios: {stats?.posicaoAtivos?.proprios || 0}</span>
              <span className="text-[11px] text-ink-500"><span className="inline-block w-2 h-2 rounded-full bg-signal-green mr-1" />Alugados: {stats?.posicaoAtivos?.alugados || 0}</span>
            </div>
          </div>
        </div>

        {stats?.recomendacaoCompra && (
          <div className="mb-4 flex items-start gap-2 text-xs text-signal-amber bg-signal-amber/10 border border-signal-amber/30 rounded-lg px-3 py-2.5">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <span>{stats.recomendacaoCompra}</span>
          </div>
        )}

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] text-ink-500 border-b border-base-700">
                <th className="py-2 pr-3">Evento</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3 text-right">Orçamento</th>
                <th className="py-2 pr-3 text-right">Gasto</th>
                <th className="py-2 pr-3 text-right">Alugueres</th>
                <th className="py-2 pr-3 text-right">Integrantes</th>
                <th className="py-2 pr-3 text-right">ROI</th>
              </tr>
            </thead>
            <tbody>
              {(stats?.eventos || []).map((e) => (
                <tr key={e.eventoId} className="border-b border-base-800">
                  <td className="py-2 pr-3 text-ink-100">{e.nome}</td>
                  <td className="py-2 pr-3"><StatusPill estado={e.statusEvento} /></td>
                  <td className="py-2 pr-3 text-right tabular text-ink-300">{(e.orcamento || 0).toLocaleString()}</td>
                  <td className="py-2 pr-3 text-right tabular text-ink-300">{(e.custoRealCalculado || 0).toLocaleString()}</td>
                  <td className="py-2 pr-3 text-right tabular text-signal-amber">{(e.custoAlugueres || 0).toLocaleString()}</td>
                  <td className="py-2 pr-3 text-right tabular text-signal-blue">{(e.custoIntegrantes || 0).toLocaleString()}</td>
                  <td className={`py-2 pr-3 text-right tabular font-medium ${(e.roiPercentual ?? 0) >= 0 ? "text-signal-green" : "text-signal-red"}`}>
                    {e.roiPercentual ?? 0}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title="Requer ação imediata"
        subtitle={`${criticos.length} itens em estado crítico`}
        action={
          <button onClick={() => onNavigate("alertas")} className="text-xs text-gold-400 hover:text-gold-500 flex items-center gap-1 font-medium">
            Ver todos <ArrowRight size={13} />
          </button>
        }
      >
        <div className="space-y-2.5">
          {criticos.length === 0 ? (
            <p className="text-sm text-ink-500 text-center py-4">Nenhum alerta crítico neste momento.</p>
          ) : criticos.map((a) => (
            <div key={a.id} className="relative pl-4 pr-3 py-3 bg-base-800 rounded-lg border border-base-700 flex items-center justify-between gap-3 overflow-hidden">
              <span className="absolute left-0 top-0 bottom-0 w-1 bg-signal-red" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink-100 truncate">{a.titulo}</p>
                <p className="text-xs text-ink-500 mt-0.5">{a.mensagem}</p>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid lg:grid-cols-2 gap-5">
        <Panel title="Budget vs. Real por Categoria" subtitle="Calculado a partir dos dados reais (MZN)">
          {custosPorCategoria.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={custosPorCategoria} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
                <XAxis dataKey="categoria" tick={chartTextStyle} axisLine={false} tickLine={false} interval={0} angle={-15} textAnchor="end" height={60} />
                <YAxis tick={chartTextStyle} axisLine={false} tickLine={false} tickFormatter={(v) => `${v / 1000}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatarMZN(v)} />
                <Bar dataKey="orcamento" fill={chart.barOrcamento} radius={[6, 6, 0, 0]} name="Orçamento" />
                <Bar dataKey="real" fill={chart.barGasto} radius={[6, 6, 0, 0]} name="Real" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-ink-500 py-8 text-center">Sem dados de custos — preenche recursos e integrantes nos eventos.</p>
          )}
        </Panel>

        <Panel title="Tendência de Alertas" subtitle="Estado actual distribuído por semana">
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={tendenciaAlertas}>
              <defs>
                <linearGradient id="gVerde" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={chart.areaGreen} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={chart.areaGreen} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
              <XAxis dataKey="semana" tick={chartTextStyle} axisLine={false} tickLine={false} />
              <YAxis tick={chartTextStyle} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey="vermelho" stackId="1" stroke={chart.areaRed} fill={chart.areaRed} fillOpacity={0.5} name="Crítico" />
              <Area type="monotone" dataKey="amarelo" stackId="1" stroke={chart.areaAmber} fill={chart.areaAmber} fillOpacity={0.4} name="Atenção" />
              <Area type="monotone" dataKey="verde" stackId="1" stroke={chart.areaGreen} fill="url(#gVerde)" name="No prazo" />
            </AreaChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <Panel title="Comitivas" subtitle={`${stats?.totalComitivas ?? comitivasLive.length} registadas no total`} action={<Users size={16} className="text-ink-500" />}>
          <div className="space-y-3">
            {comitivasLive.slice(0, 4).map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm text-ink-100 truncate">{c.nome}</p>
                  <p className="text-[11px] text-ink-500">{c.membros} pessoas · {c.origem || c.origemViagem || "—"}</p>
                </div>
                <StatusPill estado={c.confirmada ? "ok" : c.estado} />
              </div>
            ))}
            {comitivasLive.length === 0 && <p className="text-xs text-ink-500">Nenhuma comitiva registada.</p>}
          </div>
          <button onClick={() => onNavigate("comitivas")} className="mt-4 text-xs text-gold-400 hover:text-gold-500 flex items-center gap-1 font-medium">
            Ver todas as comitivas <ArrowRight size={12} />
          </button>
        </Panel>

        <Panel title="Motoristas em Campo" subtitle="Transfers activos" action={<Car size={16} className="text-ink-500" />}>
          <div className="space-y-3">
            {motoristasLive.slice(0, 4).map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm text-ink-100 truncate">{m.nome}</p>
                  <p className="text-[11px] text-ink-500 truncate">{m.proximos}</p>
                </div>
                <StatusPill estado={m.estado} />
              </div>
            ))}
            {motoristasLive.length === 0 && <p className="text-xs text-ink-500">Nenhum motorista cadastrado.</p>}
          </div>
          <button onClick={() => onNavigate("motoristas")} className="mt-4 text-xs text-gold-400 hover:text-gold-500 flex items-center gap-1 font-medium">
            Ver escala completa <ArrowRight size={12} />
          </button>
        </Panel>

        <Panel title="Riders & Checklist" subtitle="Camarim e palco" action={<ClipboardCheck size={16} className="text-ink-500" />}>
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink-300">Confirmado</span>
              <span className="font-mono text-signal-green">{ridersResumo.confirmado}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink-300">Em preparação</span>
              <span className="font-mono text-signal-amber">{ridersResumo.emPreparacao}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink-300">Pendente</span>
              <span className="font-mono text-signal-red">{ridersResumo.pendente}</span>
            </div>
          </div>
          {ridersResumo.total > 0 && (
            <div className="mt-3 h-2 rounded-full bg-base-700 overflow-hidden flex">
              <div className="bg-signal-green h-full" style={{ width: `${(ridersResumo.confirmado / ridersResumo.total) * 100}%` }} />
              <div className="bg-signal-amber h-full" style={{ width: `${(ridersResumo.emPreparacao / ridersResumo.total) * 100}%` }} />
              <div className="bg-signal-red h-full" style={{ width: `${(ridersResumo.pendente / ridersResumo.total) * 100}%` }} />
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, accent }) {
  const color = accent === "amber" ? "text-signal-amber" : accent === "green" ? "text-signal-green" : accent === "red" ? "text-signal-red" : "text-ink-100";
  return (
    <div className="card-surface p-3.5">
      <p className="text-[10px] text-ink-500 flex items-center gap-1 mb-1"><Icon size={11} /> {label}</p>
      <p className={`text-base font-bold tabular ${color}`}>{value}</p>
    </div>
  );
}
