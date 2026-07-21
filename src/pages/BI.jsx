import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, LineChart, Line, Legend,
} from "recharts";
import { FileSpreadsheet, FileText, Filter, X, Landmark, Hotel, Gauge, Package, AlertTriangle, Loader2 } from "lucide-react";
import { Panel } from "../components/ui";
import {
  custosPorCategoria as custosMock, fornecedores as fornecedoresMock,
  tempoEsperaAeroporto as tempoEsperaMock, vindas as vindasMock,
  tenant as tenantMock, eventos as eventosMock, artistas as artistasMock,
} from "../data/mockData";
import { exportarExcel, exportarPdfExecutivo } from "../lib/biExport";
import { api } from "../lib/api";
import { tryApi } from "../lib/apiHelper";

const chartTextStyle = { fontSize: 11, fill: "#8B93A1" };
const COLORS = ["#D9A441", "#4F8FE0", "#3FB67F", "#E0A93A", "#E0524A"];
const tooltipStyle = { background: "#171C26", border: "1px solid #2A313F", borderRadius: 8, fontSize: 12 };

const vistoValor = { verde: 1, amarelo: 0.5, vermelho: 0 };

const DASHBOARDS = [
  { id: "financeiro", label: "Financeiro & Consórcios", icon: Landmark },
  { id: "infraestrutura", label: "Infraestrutura & Hotéis", icon: Hotel },
  { id: "performance", label: "Performance", icon: Gauge },
];

function comitivasParaTempoEspera(comitivas) {
  return (comitivas || []).map((c) => ({
    comitiva: c.nome?.split(" ").slice(0, 2).join(" ") || c.nome,
    minutos: c.minutosEsperaAeroporto ?? (c.estado === "critico" ? 54 : c.estado === "atencao" ? 38 : 15),
  }));
}

export default function BI() {
  const [dashboard, setDashboard] = useState("financeiro");
  const [artistaId, setArtistaId] = useState("");
  const [eventoId, setEventoId] = useState("");
  const [integranteId, setIntegranteId] = useState("");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [loadingBase, setLoadingBase] = useState(true);

  const [artistas, setArtistas] = useState(artistasMock);
  const [eventos, setEventos] = useState(eventosMock);
  const [integrantes, setIntegrantes] = useState([]);
  const [vindas, setVindas] = useState(vindasMock);
  const [custosPorCategoria, setCustosPorCategoria] = useState(custosMock);
  const [fornecedores, setFornecedores] = useState(fornecedoresMock);
  const [tenant, setTenant] = useState(tenantMock);
  const [tempoEsperaAeroporto, setTempoEsperaAeroporto] = useState(tempoEsperaMock);

  const [parcerias, setParcerias] = useState({ parceiros: [] });
  const [hoteis, setHoteis] = useState({ hoteis: [] });
  const [inventario, setInventario] = useState({ porRecurso: [], maisProblematicos: [], ociosos: [] });
  const [compras, setCompras] = useState({ totalGasto: 0, totalCompras: 0, porCategoria: [], compras: [] });
  const [roiArtistas, setRoiArtistas] = useState({ artistas: [] });
  const [gargalos, setGargalos] = useState({ mediaAtrasoMinutosRecolha: 0, eventosPorAntecedenciaPlaneamento: [] });

  useEffect(() => {
    (async () => {
      setLoadingBase(true);
      try {
        const [a, e, i, v, f, t, c] = await Promise.all([
          tryApi(() => api.getArtistas(), () => artistasMock),
          tryApi(() => api.getEventos(), () => eventosMock),
          tryApi(() => api.getIntegrantes(), () => []),
          tryApi(() => api.getVindas(), () => vindasMock),
          tryApi(() => api.getFornecedores(), () => fornecedoresMock),
          tryApi(() => api.getTenant(), () => tenantMock),
          tryApi(() => api.getComitivas(), () => []),
        ]);
        setArtistas(a?.artistas || a || artistasMock);
        setEventos(e?.eventos || e || eventosMock);
        setIntegrantes(i?.integrantes || i || []);
        setVindas(v?.vindas || v || vindasMock);
        setFornecedores(f?.fornecedores || f || fornecedoresMock);
        setTenant(t || tenantMock);
        setTempoEsperaAeroporto(comitivasParaTempoEspera(c?.comitivas || c));
      } finally {
        setLoadingBase(false);
      }
    })();
  }, []);

  useEffect(() => {
    tryApi(() => api.getCustos(eventoId || undefined), () => custosMock).then((data) => {
      setCustosPorCategoria(Array.isArray(data) ? data : data?.custos || custosMock);
    });
  }, [eventoId]);

  const filtrosBi = useMemo(() => ({
    ...(eventoId ? { eventoId } : {}),
    ...(integranteId ? { integranteId } : {}),
    ...(artistaId ? { artistaId } : {}),
  }), [eventoId, integranteId, artistaId]);

  useEffect(() => {
    if (dashboard !== "financeiro") return;
    tryApi(() => api.getBiParcerias(filtrosBi), () => ({ parceiros: [] })).then(setParcerias);
  }, [dashboard, filtrosBi]);

  useEffect(() => {
    if (dashboard !== "infraestrutura") return;
    tryApi(() => api.getBiHoteis(filtrosBi), () => ({ hoteis: [] })).then(setHoteis);
    tryApi(() => api.getBiInventario(), () => ({ porRecurso: [], maisProblematicos: [], ociosos: [] })).then(setInventario);
    tryApi(() => api.getBiComprasMaterial(eventoId ? { eventoId } : {}), () => ({ totalGasto: 0, totalCompras: 0, porCategoria: [], compras: [] })).then(setCompras);
  }, [dashboard, filtrosBi, eventoId]);

  useEffect(() => {
    if (dashboard !== "performance") return;
    tryApi(() => api.getBiArtistasRoi(artistaId ? { artistaId } : {}), () => ({ artistas: [] })).then(setRoiArtistas);
    tryApi(() => api.getBiGargalos(), () => ({ mediaAtrasoMinutosRecolha: 0, eventosPorAntecedenciaPlaneamento: [] })).then(setGargalos);
  }, [dashboard, artistaId]);

  const vindasComNome = useMemo(
    () => vindas.map((v) => ({ ...v, artistaNome: artistas.find((a) => a.id === v.artistaId)?.nome || "Desconhecido" })),
    [artistas]
  );

  const vindasFiltradas = useMemo(() => {
    let lista = vindasComNome;
    if (artistaId) lista = lista.filter((v) => v.artistaId === Number(artistaId));
    if (eventoId) lista = lista.filter((v) => v.eventoId === Number(eventoId));
    if (dataInicio) lista = lista.filter((v) => v.dataShow && v.dataShow >= dataInicio);
    if (dataFim) lista = lista.filter((v) => v.dataShow && v.dataShow <= dataFim);
    return lista;
  }, [vindasComNome, artistaId, eventoId, dataInicio, dataFim]);

  const artistaSelecionado = artistas.find((a) => a.id === Number(artistaId));

  const evolucaoArtista = useMemo(() => {
    if (!artistaId) return [];
    return vindasComNome
      .filter((v) => v.artistaId === Number(artistaId))
      .sort((a, b) => new Date(a.dataShow || 0) - new Date(b.dataShow || 0))
      .map((v) => ({
        evento: v.eventoNome,
        custoReal: v.custoReal || 0,
        orcamento: v.orcamentoAlocado || 0,
        confiabilidadeVisto: vistoValor[v.statusVisto] ?? 0,
      }));
  }, [vindasComNome, artistaId]);

  const totalOrc = custosPorCategoria.reduce((s, c) => s + c.orcamento, 0);
  const totalReal = custosPorCategoria.reduce((s, c) => s + c.real, 0);
  const pct = totalOrc ? Math.round((totalReal / totalOrc) * 100) : 0;

  const variancia = useMemo(
    () => custosPorCategoria.map((c) => ({
      categoria: c.categoria,
      variacao: c.orcamento ? Math.round(((c.real - c.orcamento) / c.orcamento) * 100) : 0,
    })),
    [custosPorCategoria]
  );

  const filtrosAtivos = artistaId || eventoId || integranteId || dataInicio || dataFim;
  const filtrosExport = { artistaNome: artistaSelecionado?.nome, dataInicio, dataFim };

  function limparFiltros() {
    setArtistaId("");
    setEventoId("");
    setIntegranteId("");
    setDataInicio("");
    setDataFim("");
  }

  return (
    <div className="space-y-5">
      {loadingBase && (
        <p className="text-sm text-ink-500 flex items-center gap-2">
          <Loader2 size={16} className="animate-spin" /> A carregar dados do BI...
        </p>
      )}
      <p className="text-sm text-ink-500 max-w-2xl">
        Cruza histórico de transações, recursos, finanças e parcerias para extrair padrões, custos ocultos e
        previsões estruturadas — organizado em três dashboards dedicados à diretoria e aos gestores.
      </p>

      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {DASHBOARDS.map((d) => {
          const Icon = d.icon;
          const active = dashboard === d.id;
          return (
            <button
              key={d.id}
              onClick={() => setDashboard(d.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors
                ${active ? "bg-gold-500 text-base-950" : "bg-base-800 text-ink-300 hover:text-ink-100 border border-base-700"}`}
            >
              <Icon size={15} /> {d.label}
            </button>
          );
        })}
      </div>

      {/* Filtros combináveis: artista, evento e integrante — usados por todos os dashboards */}
      <Panel>
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-1.5 text-xs text-ink-500 mr-1">
            <Filter size={13} /> Filtros:
          </div>

          <div>
            <label className="block text-[11px] text-ink-500 mb-1">Artista</label>
            <select value={artistaId} onChange={(e) => setArtistaId(e.target.value)} className="bg-base-800 border border-base-700 rounded-md text-xs text-ink-100 px-2.5 py-1.5 min-w-[150px]">
              <option value="">Todos os Artistas</option>
              {artistas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-ink-500 mb-1">Evento</label>
            <select value={eventoId} onChange={(e) => setEventoId(e.target.value)} className="bg-base-800 border border-base-700 rounded-md text-xs text-ink-100 px-2.5 py-1.5 min-w-[150px]">
              <option value="">Todos os Eventos</option>
              {eventos.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-ink-500 mb-1">Integrante</label>
            <select value={integranteId} onChange={(e) => setIntegranteId(e.target.value)} className="bg-base-800 border border-base-700 rounded-md text-xs text-ink-100 px-2.5 py-1.5 min-w-[150px]">
              <option value="">Todos os Integrantes</option>
              {integrantes.map((i) => <option key={i.id} value={i.id}>{i.nome}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-ink-500 mb-1">De</label>
            <input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} className="bg-base-800 border border-base-700 rounded-md text-xs text-ink-300 px-2.5 py-1.5" />
          </div>
          <div>
            <label className="block text-[11px] text-ink-500 mb-1">Até</label>
            <input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} className="bg-base-800 border border-base-700 rounded-md text-xs text-ink-300 px-2.5 py-1.5" />
          </div>

          {filtrosAtivos && (
            <button onClick={limparFiltros} className="flex items-center gap-1 text-xs text-ink-500 hover:text-ink-300 px-2 py-1.5">
              <X size={12} /> Limpar
            </button>
          )}

          <div className="flex-1" />

          <button
            onClick={() => exportarExcel({ vindas: vindasFiltradas, custos: custosPorCategoria, fornecedores, filtros: filtrosExport })}
            className="flex items-center gap-1.5 text-xs font-medium bg-base-800 hover:bg-base-700 text-ink-100 border border-base-600 px-3 py-1.5 rounded-md transition-colors"
          >
            <FileSpreadsheet size={13} className="text-signal-green" /> Exportar Excel
          </button>
          <button
            onClick={() => exportarPdfExecutivo({ tenant, vindas: vindasFiltradas, custos: custosPorCategoria, fornecedores, filtros: filtrosExport })}
            className="flex items-center gap-1.5 text-xs font-medium bg-base-800 hover:bg-base-700 text-ink-100 border border-base-600 px-3 py-1.5 rounded-md transition-colors"
          >
            <FileText size={13} className="text-signal-red" /> Exportar PDF Executivo
          </button>
        </div>
      </Panel>

      {dashboard === "financeiro" && (
        <FinanceiroDashboard
          totalOrc={totalOrc} totalReal={totalReal} pct={pct}
          artistaId={artistaId} artistaSelecionado={artistaSelecionado} evolucaoArtista={evolucaoArtista}
          variancia={variancia} vindasFiltradas={vindasFiltradas} parcerias={parcerias}
          custosPorCategoria={custosPorCategoria}
        />
      )}

      {dashboard === "infraestrutura" && (
        <InfraestruturaDashboard hoteis={hoteis} inventario={inventario} compras={compras} fornecedores={fornecedores} tempoEsperaAeroporto={tempoEsperaAeroporto} />
      )}

      {dashboard === "performance" && (
        <PerformanceDashboard roiArtistas={roiArtistas} gargalos={gargalos} />
      )}
    </div>
  );
}

// ============================================================
// Dashboard 1 — Financeiro & Consórcios
// ============================================================
function FinanceiroDashboard({ totalOrc, totalReal, pct, artistaId, artistaSelecionado, evolucaoArtista, variancia, vindasFiltradas, parcerias, custosPorCategoria }) {
  return (
    <>
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="bg-base-850 border border-base-700 rounded-xl p-5">
          <p className="text-xs text-ink-500 mb-1">Orçamento Total</p>
          <p className="font-display text-2xl font-semibold text-ink-100 tabular">{totalOrc.toLocaleString()} MZN</p>
        </div>
        <div className="bg-base-850 border border-base-700 rounded-xl p-5">
          <p className="text-xs text-ink-500 mb-1">Gasto Real Atual</p>
          <p className="font-display text-2xl font-semibold text-ink-100 tabular">{totalReal.toLocaleString()} MZN</p>
        </div>
        <div className="bg-base-850 border border-base-700 rounded-xl p-5">
          <p className="text-xs text-ink-500 mb-1">Execução Orçamental</p>
          <p className={`font-display text-2xl font-semibold tabular ${pct > 100 ? "text-signal-red" : "text-signal-green"}`}>{pct}%</p>
        </div>
      </div>

      {artistaId && (
        <Panel title={`Evolução de ${artistaSelecionado?.nome}`} subtitle="Custo e orçamento ao longo das vindas anteriores">
          {evolucaoArtista.length > 1 ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={evolucaoArtista}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1F2530" vertical={false} />
                <XAxis dataKey="evento" tick={chartTextStyle} axisLine={false} tickLine={false} />
                <YAxis tick={chartTextStyle} axisLine={false} tickLine={false} tickFormatter={(v) => `${v / 1000}k`} />
                <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: "#EDEFF2" }} formatter={(v) => `${v.toLocaleString()} MZN`} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="orcamento" stroke="#3A4252" strokeWidth={2} name="Orçamento" dot={{ r: 3 }} />
                <Line type="monotone" dataKey="custoReal" stroke="#D9A441" strokeWidth={2.5} name="Custo Real" dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-ink-500 py-8 text-center">Este artista só tem uma vinda registada — o gráfico fica disponível a partir da 2ª vinda.</p>
          )}
        </Panel>
      )}

      <div className="grid lg:grid-cols-2 gap-5">
        <Panel title="Variação Budget vs. Real" subtitle="% acima/abaixo do orçamentado">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={variancia} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1F2530" horizontal={false} />
              <XAxis type="number" tick={chartTextStyle} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
              <YAxis dataKey="categoria" type="category" tick={chartTextStyle} axisLine={false} tickLine={false} width={110} />
              <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: "#EDEFF2" }} formatter={(v) => [`${v}%`, "Variação"]} />
              <Bar dataKey="variacao" radius={[0, 4, 4, 0]}>
                {variancia.map((v, i) => <Cell key={i} fill={v.variacao > 0 ? "#E0524A" : "#3FB67F"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Distribuição de Custos" subtitle="Por categoria, gasto real">
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={custosPorCategoria} dataKey="real" nameKey="categoria" innerRadius={55} outerRadius={90} paddingAngle={2}>
                {custosPorCategoria.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="#11151C" strokeWidth={2} />)}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => `${v.toLocaleString()} MZN`} />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex flex-wrap gap-3 justify-center mt-1">
            {custosPorCategoria.map((c, i) => (
              <span key={c.categoria} className="flex items-center gap-1.5 text-[11px] text-ink-500">
                <span className="w-2 h-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                {c.categoria}
              </span>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Margem por Parceiro (Co-Branding Split)" subtitle="Quem gera maior retorno/partilha de custos eficiente nos eventos em consórcio">
        {parcerias.parceiros.length > 0 ? (
          <>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={parcerias.parceiros}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1F2530" vertical={false} />
                <XAxis dataKey="nome" tick={chartTextStyle} axisLine={false} tickLine={false} />
                <YAxis tick={chartTextStyle} axisLine={false} tickLine={false} tickFormatter={(v) => `${v / 1000}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => `${v.toLocaleString()} MZN`} />
                <Bar dataKey="custoAtribuido" name="Custo atribuído" radius={[4, 4, 0, 0]} fill="#4F8FE0" />
              </BarChart>
            </ResponsiveContainer>
            <div className="overflow-x-auto mt-3">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] text-ink-500 border-b border-base-700">
                    <th className="py-2 pr-3">Parceiro</th>
                    <th className="py-2 pr-3 text-right">Eventos</th>
                    <th className="py-2 pr-3 text-right">Custo Atribuído</th>
                    <th className="py-2 pr-3 text-right">Saldo Líquido</th>
                    <th className="py-2 pr-3 text-right">Relatórios Pendentes</th>
                  </tr>
                </thead>
                <tbody>
                  {parcerias.parceiros.map((p) => (
                    <tr key={p.nome} className="border-b border-base-800">
                      <td className="py-2 pr-3 text-ink-100">{p.nome}</td>
                      <td className="py-2 pr-3 text-ink-300 text-right tabular">{p.eventos}</td>
                      <td className="py-2 pr-3 text-ink-300 text-right tabular">{p.custoAtribuido.toLocaleString()} MZN</td>
                      <td className="py-2 pr-3 text-right tabular text-signal-green">{p.saldoLiquido.toLocaleString()} MZN</td>
                      <td className={`py-2 pr-3 text-right tabular ${p.relatoriosPendentes > 0 ? "text-signal-amber" : "text-ink-300"}`}>{p.relatoriosPendentes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="text-sm text-ink-500 py-6 text-center">Nenhuma parceria/consórcio registada para os filtros atuais.</p>
        )}
      </Panel>

      <Panel title="Vindas no Período Filtrado" subtitle={`${vindasFiltradas.length} registo${vindasFiltradas.length !== 1 ? "s" : ""} — exatamente o que é exportado`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] text-ink-500 border-b border-base-700">
                <th className="py-2 pr-3">Artista</th>
                <th className="py-2 pr-3">Evento</th>
                <th className="py-2 pr-3">Data</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3 text-right">Custo Real (MZN)</th>
              </tr>
            </thead>
            <tbody>
              {vindasFiltradas.map((v) => (
                <tr key={v.id} className="border-b border-base-800">
                  <td className="py-2 pr-3 text-ink-100">{v.artistaNome}</td>
                  <td className="py-2 pr-3 text-ink-300">{v.eventoNome}</td>
                  <td className="py-2 pr-3 text-ink-300 tabular">{v.dataShow || "—"}</td>
                  <td className="py-2 pr-3 text-ink-300">{v.statusOperacao}</td>
                  <td className="py-2 pr-3 text-ink-300 tabular text-right">{(v.custoReal || 0).toLocaleString()}</td>
                </tr>
              ))}
              {vindasFiltradas.length === 0 && (
                <tr><td colSpan={5} className="py-6 text-center text-ink-500">Nenhuma vinda corresponde a estes filtros.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}

// ============================================================
// Dashboard 2 — Infraestrutura & Hotéis
// ============================================================
function InfraestruturaDashboard({ hoteis, inventario, compras, fornecedores, tempoEsperaAeroporto }) {
  return (
    <>
      <div className="grid lg:grid-cols-2 gap-5">
        <Panel title="Onde estão os Artistas? — Volume por Hotel" subtitle="Gasto acumulado e artistas hospedados por estabelecimento">
          {hoteis.hoteis.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={hoteis.hoteis}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1F2530" vertical={false} />
                <XAxis dataKey="hotel" tick={chartTextStyle} axisLine={false} tickLine={false} />
                <YAxis tick={chartTextStyle} axisLine={false} tickLine={false} tickFormatter={(v) => `${v / 1000}k`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => `${v.toLocaleString()} MZN`} />
                <Bar dataKey="gastoAcumulado" name="Gasto acumulado" radius={[4, 4, 0, 0]} fill="#D9A441" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-ink-500 py-8 text-center">Sem hospedagens registadas para os filtros atuais.</p>
          )}
        </Panel>

        <Panel title="Tempo Médio de Espera no Aeroporto" subtitle="Minutos por comitiva, último mês">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={tempoEsperaAeroporto}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1F2530" vertical={false} />
              <XAxis dataKey="comitiva" tick={chartTextStyle} axisLine={false} tickLine={false} />
              <YAxis tick={chartTextStyle} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v} min`, "Espera"]} />
              <Bar dataKey="minutos" radius={[4, 4, 0, 0]}>
                {tempoEsperaAeroporto.map((d, i) => <Cell key={i} fill={d.minutos > 40 ? "#E0524A" : d.minutos > 20 ? "#E0A93A" : "#3FB67F"} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      <Panel title="Negociação com Hotéis" subtitle="Poder de negociação com base no volume de negócios acumulado">
        <div className="space-y-2.5">
          {hoteis.hoteis.map((h) => (
            <div key={h.hotel} className="p-3.5 rounded-lg bg-base-800 border border-base-700 flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-sm text-ink-100 font-medium">{h.hotel}</p>
                <p className="text-xs text-ink-500 mt-0.5">{h.artistasHospedados} artistas · {h.eventosAtivos} evento(s) · ticket médio {h.ticketMedioPorArtista.toLocaleString()} MZN</p>
                {h.recomendacaoNegociacao && <p className="text-xs text-signal-amber mt-1">💡 {h.recomendacaoNegociacao}</p>}
              </div>
              <p className="text-sm font-mono text-ink-100 shrink-0">{h.gastoAcumulado.toLocaleString()} MZN</p>
            </div>
          ))}
          {hoteis.hoteis.length === 0 && <p className="text-sm text-ink-500 text-center py-4">Sem dados de hospedagem para os filtros atuais.</p>}
        </div>
      </Panel>

      <Panel
        title="Histórico de Compras de Material"
        subtitle="Materiais comprados especificamente para um evento — permanecem no catálogo para reutilização futura"
      >
        {compras.compras.length > 0 ? (
          <>
            <div className="grid sm:grid-cols-3 gap-4 mb-4">
              <div className="p-3.5 rounded-lg bg-base-800 border border-base-700">
                <p className="text-xs text-ink-500 mb-1">Total gasto em compras</p>
                <p className="text-lg font-mono text-signal-amber">{compras.totalGasto.toLocaleString()} MZN</p>
              </div>
              <div className="p-3.5 rounded-lg bg-base-800 border border-base-700">
                <p className="text-xs text-ink-500 mb-1">Nº de compras registadas</p>
                <p className="text-lg font-mono text-ink-100">{compras.totalCompras}</p>
              </div>
              <div className="p-3.5 rounded-lg bg-base-800 border border-base-700">
                <p className="text-xs text-ink-500 mb-1">Categoria com mais gasto</p>
                <p className="text-lg font-mono text-ink-100">
                  {[...compras.porCategoria].sort((a, b) => b.valor - a.valor)[0]?.categoria || "—"}
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] text-ink-500 border-b border-base-700">
                    <th className="py-2 pr-3">Material</th>
                    <th className="py-2 pr-3">Evento</th>
                    <th className="py-2 pr-3">Fornecedor</th>
                    <th className="py-2 pr-3 text-right">Quantidade</th>
                    <th className="py-2 pr-3 text-right">Valor Gasto</th>
                    <th className="py-2 pr-3">Data</th>
                  </tr>
                </thead>
                <tbody>
                  {compras.compras.map((c) => (
                    <tr key={c.id} className="border-b border-base-800">
                      <td className="py-2 pr-3 text-ink-100">🛒 {c.nomeItem}</td>
                      <td className="py-2 pr-3 text-ink-300">{c.eventoNome}</td>
                      <td className="py-2 pr-3 text-ink-300">{c.fornecedor || "—"}</td>
                      <td className="py-2 pr-3 text-ink-300 text-right tabular">{c.quantidade}</td>
                      <td className="py-2 pr-3 text-signal-amber text-right tabular">{c.valorCompra.toLocaleString()} MZN</td>
                      <td className="py-2 pr-3 text-ink-500">{new Date(c.dataCompra).toLocaleDateString("pt-PT")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="text-sm text-ink-500 py-6 text-center">
            Nenhuma compra registada ainda. Quando um material não existir no catálogo, podes comprá-lo diretamente
            na gestão de recursos de um evento (menu Eventos → Materiais &amp; Ferramentas → "Não existe — comprar agora").
          </p>
        )}
      </Panel>

      <div className="grid lg:grid-cols-2 gap-5">
        <Panel title="Score de Confiabilidade de Fornecedores" subtitle="Cumprimento de SLA (%) — dados reais do tenant">
          <div className="space-y-4 mt-1">
            {(fornecedores || []).length === 0 && (
              <p className="text-sm text-ink-500 text-center py-4">Sem fornecedores registados.</p>
            )}
            {(fornecedores || []).map((f) => (
              <div key={f.nome}>
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="text-ink-100">{f.nome}</span>
                  <span className={`font-mono font-medium ${f.slaScore >= 90 ? "text-signal-green" : f.slaScore >= 80 ? "text-signal-amber" : "text-signal-red"}`}>{f.slaScore}%</span>
                </div>
                <div className="h-2 rounded-full bg-base-700 overflow-hidden">
                  <div className={`h-full rounded-full ${f.slaScore >= 90 ? "bg-signal-green" : f.slaScore >= 80 ? "bg-signal-amber" : "bg-signal-red"}`} style={{ width: `${f.slaScore}%` }} />
                </div>
                <p className="text-[11px] text-ink-500 mt-1">{f.categoria}</p>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Fiabilidade de Inventário" subtitle="Materiais com mais incidentes/atrasos — considerar troca de fornecedor">
          <div className="space-y-2.5">
            {inventario.maisProblematicos.length === 0 && <p className="text-sm text-ink-500 text-center py-4">Sem incidentes registados.</p>}
            {inventario.maisProblematicos.map((r) => (
              <div key={r.recursoId} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-base-800 border border-base-700">
                <div className="flex items-center gap-2 min-w-0">
                  <Package size={14} className="text-ink-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm text-ink-100 truncate">{r.nomeItem}</p>
                    <p className="text-[11px] text-ink-500">{r.categoria} · {r.vezesAlocado}x alocado</p>
                  </div>
                </div>
                <span className={`text-xs font-mono shrink-0 ${(r.indiceFiabilidade ?? 100) < 70 ? "text-signal-red" : "text-signal-amber"}`}>
                  {r.indiceFiabilidade ?? "—"}% fiável
                </span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>
  );
}

// ============================================================
// Dashboard 3 — Performance
// ============================================================
function PerformanceDashboard({ roiArtistas, gargalos }) {
  return (
    <>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-base-850 border border-base-700 rounded-xl p-5">
          <p className="text-xs text-ink-500 mb-1 flex items-center gap-1.5"><AlertTriangle size={12} /> Atraso médio na recolha</p>
          <p className={`font-display text-2xl font-semibold tabular ${gargalos.mediaAtrasoMinutosRecolha > 20 ? "text-signal-red" : "text-signal-green"}`}>
            {gargalos.mediaAtrasoMinutosRecolha} min
          </p>
        </div>
        <div className="bg-base-850 border border-base-700 rounded-xl p-5">
          <p className="text-xs text-ink-500 mb-1">Eventos com antecedência insuficiente</p>
          <p className="font-display text-2xl font-semibold text-ink-100 tabular">{gargalos.alertaAntecedenciaInsuficiente?.length || 0}</p>
        </div>
      </div>

      <Panel title="Rácio de Assiduidade e Frequência de Contratação" subtitle="Taxa de cumprimento de agenda e custo logístico médio por artista">
        {roiArtistas.artistas.length > 0 ? (
          <>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={roiArtistas.artistas}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1F2530" vertical={false} />
                <XAxis dataKey="nome" tick={chartTextStyle} axisLine={false} tickLine={false} />
                <YAxis tick={chartTextStyle} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, "Assiduidade"]} />
                <Bar dataKey="taxaAssiduidadePercentual" name="Assiduidade" radius={[4, 4, 0, 0]}>
                  {roiArtistas.artistas.map((a, i) => (
                    <Cell key={i} fill={(a.taxaAssiduidadePercentual ?? 0) >= 80 ? "#3FB67F" : (a.taxaAssiduidadePercentual ?? 0) >= 50 ? "#E0A93A" : "#E0524A"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="overflow-x-auto mt-3">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] text-ink-500 border-b border-base-700">
                    <th className="py-2 pr-3">Artista</th>
                    <th className="py-2 pr-3 text-right">Convocatórias</th>
                    <th className="py-2 pr-3 text-right">Assiduidade</th>
                    <th className="py-2 pr-3 text-right">Custo Médio</th>
                    <th className="py-2 pr-3 text-right">Comitiva Média</th>
                  </tr>
                </thead>
                <tbody>
                  {roiArtistas.artistas.map((a) => (
                    <tr key={a.artistaId} className="border-b border-base-800">
                      <td className="py-2 pr-3 text-ink-100">{a.nome}</td>
                      <td className="py-2 pr-3 text-ink-300 text-right tabular">{a.totalConvocatorias}</td>
                      <td className="py-2 pr-3 text-right tabular">{a.taxaAssiduidadePercentual ?? "—"}%</td>
                      <td className="py-2 pr-3 text-ink-300 text-right tabular">{a.custoLogisticoMedio.toLocaleString()} MZN</td>
                      <td className="py-2 pr-3 text-ink-300 text-right tabular">{a.tamanhoComitivaMedio ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="text-sm text-ink-500 py-6 text-center">Sem dados de vindas suficientes para calcular o ROI de artistas.</p>
        )}
      </Panel>

      <Panel title="Gargalos do Cronograma" subtitle="Antecedência de planeamento vs. itens de checklist ainda pendentes">
        <div className="space-y-2.5">
          {(gargalos.eventosPorAntecedenciaPlaneamento || []).map((e) => (
            <div key={e.eventoId} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-base-800 border border-base-700">
              <div>
                <p className="text-sm text-ink-100">{e.nome}</p>
                <p className="text-xs text-ink-500 mt-0.5">Planeado com {e.diasPlaneamento} dia(s) de antecedência</p>
              </div>
              <span className={`text-xs font-mono shrink-0 ${e.itensChecklistPendentes > 0 ? "text-signal-amber" : "text-signal-green"}`}>
                {e.itensChecklistPendentes} pendente(s)
              </span>
            </div>
          ))}
          {(!gargalos.eventosPorAntecedenciaPlaneamento || gargalos.eventosPorAntecedenciaPlaneamento.length === 0) && (
            <p className="text-sm text-ink-500 text-center py-4">Sem dados suficientes.</p>
          )}
        </div>
      </Panel>
    </>
  );
}
