import { useEffect, useState } from "react";
import { Database, Shield, SlidersHorizontal, Plug, Users, ScrollText, ToggleLeft } from "lucide-react";
import { Panel } from "../components/ui";
import { api } from "../lib/api";
import { tryApi } from "../lib/apiHelper";
import { useToast } from "../context/ToastContext";

const MODULOS_CATALOGO = [
  { slug: "comitivas", nome: "Cadastro de Comitivas", descricao: "Participantes, documentos e restrições" },
  { slug: "alertas", nome: "Alertas de Vistos e Voos", descricao: "Semáforo de risco em tempo real" },
  { slug: "motoristas_pwa", nome: "Escala de Motoristas", descricao: "Transfers, alocações e estados em tempo real" },
  { slug: "artistas", nome: "Artistas Internacionais", descricao: "Passaportes, vistos e comitivas de artistas estrangeiros" },
  { slug: "bi", nome: "Motor de BI", descricao: "Custos, SLA e relatórios preditivos" },
  { slug: "eventos", nome: "Motor de Eventos", descricao: "Modelos, checklist e recursos por tipo de evento" },
  { slug: "riders", nome: "Riders & Checklist", descricao: "Hospitality e equipamento técnico por evento" },
  { slug: "bilhetica", nome: "Bilhética", descricao: "Venda e validação de bilhetes", opcional: true },
  { slug: "credenciamento", nome: "Credenciamento", descricao: "Impressão de crachás e acessos", opcional: true },
  { slug: "patrocinios", nome: "Patrocínios", descricao: "Gestão de ativos de patrocinadores", opcional: true },
];

const TABS = [
  { id: "modulos", label: "Módulos & Toggles", icon: ToggleLeft },
  { id: "uso", label: "Uso & Quotas", icon: Database },
  { id: "seguranca", label: "Segurança & Conformidade", icon: Shield },
  { id: "guardrails", label: "Limites Operacionais", icon: SlidersHorizontal },
  { id: "integracoes", label: "Integrações", icon: Plug },
  { id: "logs", label: "Logs de Atividade", icon: ScrollText },
];

function Toggle({ checked, onChange }) {
  return (
    <button
      onClick={onChange}
      className={`shrink-0 w-9 h-5 rounded-full relative transition-colors ${checked ? "bg-gold-500" : "bg-base-600"}`}
    >
      <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-base-950 transition-all ${checked ? "left-[18px]" : "left-0.5"}`} />
    </button>
  );
}

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-ink-300 mb-1.5 block">{label}</span>
      {children}
      {hint && <span className="text-[11px] text-ink-500 mt-1 block">{hint}</span>}
    </label>
  );
}

const inputCls = "w-full bg-base-800 border border-base-700 rounded-lg px-3 py-2 text-sm text-ink-100 focus:border-gold-500 outline-none";

export default function Modulos() {
  const toast = useToast();
  const [tab, setTab] = useState("modulos");
  const [mods, setMods] = useState(MODULOS_CATALOGO.map((m) => ({ ...m, ativo: false })));
  const [config, setConfig] = useState(null);
  const [uso, setUso] = useState(null);
  const [logs, setLogs] = useState([]);
  const [carregando, setCarregando] = useState(true);

  function sincronizarModulos(modulosAtivos = []) {
    const ativos = new Set(modulosAtivos);
    setMods(MODULOS_CATALOGO.map((m) => ({ ...m, ativo: ativos.has(m.slug) })));
  }

  useEffect(() => {
    (async () => {
      const [cfg, u, l, tenant] = await Promise.all([
        tryApi(() => api.getConfiguracoes(), null),
        tryApi(() => api.getUsoTenant(), null),
        tryApi(() => api.getLogsTenant(), []),
        tryApi(() => api.getTenant(), null),
      ]);
      setConfig(cfg);
      setUso(u);
      setLogs(l || []);
      sincronizarModulos(u?.modulosAtivos || tenant?.modulosAtivos || []);
      setCarregando(false);
    })();
  }, []);

  const toggleModulo = async (slug) => {
    const atual = mods.find((m) => m.slug === slug);
    if (!atual || atual.opcional && !atual.ativo) {
      toast.push("info", "Este módulo ainda não está disponível no plano actual.");
      return;
    }
    setMods((prev) => prev.map((m) => (m.slug === slug ? { ...m, ativo: !m.ativo } : m)));
    const res = await tryApi(() => api.toggleModulo(slug, !atual.ativo), null);
    if (res?.modulosAtivos) sincronizarModulos(res.modulosAtivos);
  };

  const salvarSecaoConfig = async (secao, valores) => {
    setConfig((prev) => ({ ...prev, [secao]: { ...prev?.[secao], ...valores } }));
    await tryApi(() => api.atualizarConfiguracoes({ [secao]: valores }), null);
    toast.push("sucesso", "Configuração atualizada com sucesso.");
  };

  if (carregando) {
    return <p className="text-sm text-ink-500">A carregar configurações…</p>;
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-ink-500 max-w-2xl">
        Central de controlo do tenant Investimento Rego Services — ative módulos, calibre os gatilhos de tempo real, defina
        travas de segurança e ligue integrações externas. Alterações aqui aplicam-se apenas a este tenant.
      </p>

      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors
                ${active ? "bg-gold-500 text-base-950" : "bg-base-800 text-ink-300 hover:text-ink-100 border border-base-700"}`}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === "modulos" && (
        <>
          <Panel title="Ativação de Funcionalidades (Feature Toggling)" subtitle="Ligue/desligue módulos com um clique — ideal para diferenciar planos de subscrição">
            <div className="grid sm:grid-cols-2 gap-3">
              {mods.map((m) => (
                <button
                  key={m.slug}
                  onClick={() => toggleModulo(m.slug)}
                  disabled={m.opcional && !m.ativo}
                  className={`text-left flex items-center justify-between gap-3 p-4 rounded-lg border transition-colors ${
                    m.ativo ? "bg-base-800 border-base-600" : "bg-base-900 border-base-700 opacity-60"
                  } ${m.opcional && !m.ativo ? "cursor-not-allowed" : ""}`}
                >
                  <div>
                    <p className="text-sm font-medium text-ink-100">{m.nome}</p>
                    <p className="text-xs text-ink-500 mt-0.5">{m.descricao}</p>
                  </div>
                  <Toggle checked={m.ativo} onChange={() => {}} />
                </button>
              ))}
            </div>
          </Panel>

          <Panel title="Módulos Especiais" subtitle="Alteram campos obrigatórios e dashboards disponíveis noutras secções do SGBILE">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="flex items-center justify-between gap-3 p-4 rounded-lg border border-base-700 bg-base-800">
                <div>
                  <p className="text-sm font-medium text-ink-100">Módulo de Artistas Internacionais</p>
                  <p className="text-xs text-ink-500 mt-0.5">Ativo: liberta campos de passaporte/visto e cronograma avançado de comitivas. Inativo: simplifica a interface para eventos apenas locais.</p>
                </div>
                <Toggle
                  checked={!!config?.featureToggles?.artistasInternacionais}
                  onChange={() => salvarSecaoConfig("featureToggles", { artistasInternacionais: !config?.featureToggles?.artistasInternacionais })}
                />
              </div>
              <div className="flex items-center justify-between gap-3 p-4 rounded-lg border border-base-700 bg-base-800">
                <div>
                  <p className="text-sm font-medium text-ink-100">Módulo de Co-Branding / Parcerias</p>
                  <p className="text-xs text-ink-500 mt-0.5">Ativa a associação de mais do que uma empresa ao mesmo evento e liberta os dashboards de split de custos no BI Financeiro.</p>
                </div>
                <Toggle
                  checked={!!config?.featureToggles?.coBranding}
                  onChange={() => salvarSecaoConfig("featureToggles", { coBranding: !config?.featureToggles?.coBranding })}
                />
              </div>
            </div>
          </Panel>

          <Panel title="Isolamento Multi-Tenant" subtitle="Garantias de arquitetura">
            <div className="grid sm:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="font-medium text-ink-100 mb-1">Row-Level Security</p>
                <p className="text-xs text-ink-500">Cada query é filtrada por tenant_id ao nível da base de dados, não apenas da aplicação.</p>
              </div>
              <div>
                <p className="font-medium text-ink-100 mb-1">tenant_id via JWT</p>
                <p className="text-xs text-ink-500">O contexto do organizador nunca é aceite como parâmetro vindo do cliente.</p>
              </div>
              <div>
                <p className="font-medium text-ink-100 mb-1">Feature Flags por Tenant</p>
                <p className="text-xs text-ink-500">Módulos ativos/inativos são metadados, nunca lógica condicional fixa no código.</p>
              </div>
            </div>
          </Panel>
        </>
      )}

      {tab === "uso" && uso && (
        <>
          <Panel title="Quota de Armazenamento e Recursos" subtitle="Volume de dados consumido por este tenant">
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-lg bg-base-800 border border-base-700">
                <p className="text-2xl font-bold text-ink-100">{uso.quotas.artistasCadastrados}</p>
                <p className="text-xs text-ink-500 mt-1">Artistas cadastrados</p>
              </div>
              <div className="p-4 rounded-lg bg-base-800 border border-base-700">
                <p className="text-2xl font-bold text-ink-100">{uso.quotas.integrantesCadastrados}</p>
                <p className="text-xs text-ink-500 mt-1">Integrantes cadastrados</p>
              </div>
              <div className="p-4 rounded-lg bg-base-800 border border-base-700">
                <p className="text-2xl font-bold text-ink-100">{uso.quotas.relatoriosExportadosPdf + uso.quotas.relatoriosExportadosExcel}</p>
                <p className="text-xs text-ink-500 mt-1">Relatórios exportados (PDF+Excel)</p>
              </div>
            </div>
            <div className="mt-4">
              <div className="flex justify-between text-xs text-ink-500 mb-1.5">
                <span>Espaço de anexos (passaportes, vistos, faturas)</span>
                <span>{uso.quotas.espacoAnexosUsadoMB} MB / {uso.quotas.espacoAnexosLimiteMB} MB</span>
              </div>
              <div className="h-2 rounded-full bg-base-800 overflow-hidden">
                <div className="h-full bg-gold-500" style={{ width: `${uso.quotas.percentualEspacoAnexosUsado}%` }} />
              </div>
            </div>
          </Panel>

          <Panel title="Status de Ativação por Módulo" subtitle="Matriz visual dos módulos do ERP ativos para este tenant">
            <div className="grid sm:grid-cols-3 gap-3">
              {uso.matrizModulos.map((m) => (
                <div key={m.modulo} className="flex items-center justify-between p-3 rounded-lg border border-base-700 bg-base-800">
                  <span className="text-sm text-ink-200 capitalize">{m.modulo.replace(/_/g, " ")}</span>
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${m.ativo ? "bg-signal-green/10 text-signal-green" : "bg-base-700 text-ink-500"}`}>
                    {m.ativo ? "Ativo" : "Inativo"}
                  </span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Métricas de Uso Concorrente" subtitle={`${uso.totalConectados} utilizador(es) conectado(s) agora sob este tenant`}>
            <div className="space-y-2">
              {uso.usuariosConectados.map((u) => (
                <div key={u.id} className="flex items-center gap-3 p-3 rounded-lg bg-base-800 border border-base-700">
                  <Users size={16} className="text-gold-500 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-ink-100 truncate">{u.nome}</p>
                    <p className="text-xs text-ink-500">{u.papel}</p>
                  </div>
                  <span className="text-[11px] text-ink-500 shrink-0">
                    desde {new Date(u.conectadoEm).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        </>
      )}

      {tab === "seguranca" && config && (
        <SegurancaTab config={config} onSalvar={salvarSecaoConfig} />
      )}

      {tab === "guardrails" && config && (
        <GuardrailsTab config={config} onSalvar={salvarSecaoConfig} />
      )}

      {tab === "integracoes" && config && (
        <IntegracoesTab config={config} onSalvar={salvarSecaoConfig} />
      )}

      {tab === "logs" && (
        <Panel title="Histórico de Logs de Atividade" subtitle="Últimas alterações estruturais feitas nas configurações de nível mais alto">
          <div className="space-y-2">
            {logs.length === 0 && <p className="text-sm text-ink-500">Sem atividade registada.</p>}
            {logs.map((l) => (
              <div key={l.id} className="flex items-start gap-3 p-3 rounded-lg bg-base-800 border border-base-700">
                <ScrollText size={15} className="text-gold-500 mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-ink-100">{l.acao}</p>
                  <p className="text-xs text-ink-500 mt-0.5">{l.autor} · {new Date(l.criadoEm).toLocaleString("pt-PT")}</p>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}

function SegurancaTab({ config, onSalvar }) {
  const [form, setForm] = useState(config.seguranca || {});
  const [compliance, setCompliance] = useState(config.compliance || {});

  return (
    <div className="space-y-5">
      <Panel title="Conformidade Legal e Privacidade (Moçambique)" subtitle="Retenção e expurgo automático de dados sensíveis">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Retenção máxima de anexos sensíveis (dias)" hint="Ex: eliminar automaticamente fotos de passaportes/vistos N dias após a conclusão do evento.">
            <input type="number" className={inputCls} value={form.retencaoDiasAnexos ?? 30}
              onChange={(e) => setForm((f) => ({ ...f, retencaoDiasAnexos: Number(e.target.value) }))} />
          </Field>
          <Field label="Banner de consentimento de cookies">
            <div className="flex items-center gap-2 pt-1.5">
              <Toggle checked={!!compliance.bannerCookiesAtivo} onChange={() => setCompliance((c) => ({ ...c, bannerCookiesAtivo: !c.bannerCookiesAtivo }))} />
              <span className="text-xs text-ink-400">{compliance.bannerCookiesAtivo ? "Ativo" : "Inativo"}</span>
            </div>
          </Field>
        </div>
        <div className="flex items-center gap-2 mt-4">
          <Toggle checked={!!compliance.expurgoAutomaticoAnexos} onChange={() => setCompliance((c) => ({ ...c, expurgoAutomaticoAnexos: !c.expurgoAutomaticoAnexos }))} />
          <span className="text-xs text-ink-300">Limpeza automatizada de anexos sensíveis após o prazo de retenção</span>
        </div>
      </Panel>

      <Panel title="Segurança do SaaS" subtitle="Criptografia, rotação de chaves e proteção contra força bruta">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Força de criptografia em repouso">
            <select className={inputCls} value={form.forcaCriptografia || "AES-256-GCM"}
              onChange={(e) => setForm((f) => ({ ...f, forcaCriptografia: e.target.value }))}>
              <option value="AES-128-GCM">AES-128-GCM</option>
              <option value="AES-256-GCM">AES-256-GCM</option>
            </select>
          </Field>
          <Field label="Rotação automática de chaves mestras">
            <div className="flex items-center gap-2 pt-1.5">
              <Toggle checked={!!form.rotacaoAutomaticaChaves} onChange={() => setForm((f) => ({ ...f, rotacaoAutomaticaChaves: !f.rotacaoAutomaticaChaves }))} />
              <span className="text-xs text-ink-400">{form.rotacaoAutomaticaChaves ? "Ativa" : "Inativa"}</span>
            </div>
          </Field>
          <Field label="Limite de tentativas de login falhadas" hint="Antes de bloquear temporariamente o IP">
            <input type="number" className={inputCls} value={form.rateLimitTentativasLogin ?? 5}
              onChange={(e) => setForm((f) => ({ ...f, rateLimitTentativasLogin: Number(e.target.value) }))} />
          </Field>
          <Field label="Duração do bloqueio de IP (minutos)">
            <input type="number" className={inputCls} value={form.bloqueioIpMinutos ?? 15}
              onChange={(e) => setForm((f) => ({ ...f, bloqueioIpMinutos: Number(e.target.value) }))} />
          </Field>
        </div>
        <button
          onClick={() => { onSalvar("seguranca", form); onSalvar("compliance", compliance); }}
          className="mt-4 px-4 py-2 rounded-lg bg-gold-500 text-base-950 text-sm font-semibold hover:bg-gold-400 transition-colors"
        >
          Guardar segurança e conformidade
        </button>
      </Panel>
    </div>
  );
}

function GuardrailsTab({ config, onSalvar }) {
  const [form, setForm] = useState(config.guardrails || {});
  const [alertasForm, setAlertasForm] = useState(config.alertas || {});

  return (
    <div className="space-y-5">
      <Panel title="Ajuste dos Gatilhos de Tempo Real" subtitle="Automação flexível — calibre conforme a dimensão do evento">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Transição automática para 'Em Curso' (segundos antes do início)" hint="Padrão: 7200s (2h). Festivais grandes podem precisar de 3-4h.">
            <input type="number" className={inputCls} value={form.janelaTransicaoSegundos ?? 7200}
              onChange={(e) => setForm((f) => ({ ...f, janelaTransicaoSegundos: Number(e.target.value) }))} />
          </Field>
          <Field label="Intervalo mínimo entre alocações de motorista/recurso (segundos)" hint="Usado para detetar conflitos de escala no Smart Calendar">
            <input type="number" className={inputCls} value={form.intervaloMinimoAlocacaoSegundos ?? 14400}
              onChange={(e) => setForm((f) => ({ ...f, intervaloMinimoAlocacaoSegundos: Number(e.target.value) }))} />
          </Field>
          <Field label="Margem de alerta — materiais pendentes (dias)" hint="Regra dos N dias para insumos críticos">
            <input type="number" className={inputCls} value={alertasForm.margemDiasMateriais ?? 3}
              onChange={(e) => setAlertasForm((f) => ({ ...f, margemDiasMateriais: Number(e.target.value) }))} />
          </Field>
          <Field label="Margem de alerta — artistas estrangeiros (dias)">
            <input type="number" className={inputCls} value={alertasForm.margemDiasArtista ?? 3}
              onChange={(e) => setAlertasForm((f) => ({ ...f, margemDiasArtista: Number(e.target.value) }))} />
          </Field>
          <Field label="Margem de alerta — pendência financeira de parceiro (dias)">
            <input type="number" className={inputCls} value={alertasForm.margemDiasParceiroFinanceiro ?? 7}
              onChange={(e) => setAlertasForm((f) => ({ ...f, margemDiasParceiroFinanceiro: Number(e.target.value) }))} />
          </Field>
        </div>
      </Panel>

      <Panel title="Limites Operacionais (Guardrails)" subtitle="Travas de segurança para evitar sobrecarga operacional">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Limite de passageiros por comitiva/viatura">
            <input type="number" className={inputCls} value={form.limitePassageirosPorComitiva ?? 12}
              onChange={(e) => setForm((f) => ({ ...f, limitePassageirosPorComitiva: Number(e.target.value) }))} />
          </Field>
          <Field label="Limite máximo de motoristas cadastrados">
            <input type="number" className={inputCls} value={form.limiteMotoristasCadastro ?? 50}
              onChange={(e) => setForm((f) => ({ ...f, limiteMotoristasCadastro: Number(e.target.value) }))} />
          </Field>
        </div>
        <button
          onClick={() => { onSalvar("guardrails", form); onSalvar("alertas", alertasForm); }}
          className="mt-4 px-4 py-2 rounded-lg bg-gold-500 text-base-950 text-sm font-semibold hover:bg-gold-400 transition-colors"
        >
          Guardar limites e gatilhos
        </button>
      </Panel>
    </div>
  );
}

function IntegracoesTab({ config, onSalvar }) {
  const [sms, setSms] = useState(config.integracoes?.smsWhatsapp || {});
  const [templates, setTemplates] = useState(config.integracoes?.exportTemplates || {});

  return (
    <div className="space-y-5">
      <Panel title="Central de Integrações — SMS / WhatsApp" subtitle="Credenciais do fornecedor local para disparo de alertas automáticos aos motoristas na rua">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Fornecedor">
            <input className={inputCls} placeholder="ex: Vodacom API, Twilio" value={sms.provider || ""}
              onChange={(e) => setSms((s) => ({ ...s, provider: e.target.value }))} />
          </Field>
          <Field label="Número remetente">
            <input className={inputCls} placeholder="+258 8X XXX XXXX" value={sms.numeroRemetente || ""}
              onChange={(e) => setSms((s) => ({ ...s, numeroRemetente: e.target.value }))} />
          </Field>
          <Field label="Chave de API">
            <input type="password" className={inputCls} placeholder="••••••••••••" value={sms.apiKey || ""}
              onChange={(e) => setSms((s) => ({ ...s, apiKey: e.target.value }))} />
          </Field>
          <Field label="Estado da integração">
            <div className="flex items-center gap-2 pt-1.5">
              <Toggle checked={!!sms.ativo} onChange={() => setSms((s) => ({ ...s, ativo: !s.ativo }))} />
              <span className="text-xs text-ink-400">{sms.ativo ? "Ativa" : "Inativa"}</span>
            </div>
          </Field>
        </div>
      </Panel>

      <Panel title="Chaves de Exportação — Templates PDF/Excel" subtitle="Cabeçalho, logótipo e assinatura institucional usados em todos os relatórios">
        <div className="grid sm:grid-cols-1 gap-4">
          <Field label="Cabeçalho padrão dos relatórios">
            <input className={inputCls} value={templates.cabecalhoPadrao || ""}
              onChange={(e) => setTemplates((t) => ({ ...t, cabecalhoPadrao: e.target.value }))} />
          </Field>
          <Field label="Assinatura institucional (rodapé)">
            <input className={inputCls} value={templates.assinaturaInstitucional || ""}
              onChange={(e) => setTemplates((t) => ({ ...t, assinaturaInstitucional: e.target.value }))} />
          </Field>
          <Field label="URL do logótipo" hint="Usado no cabeçalho dos PDFs executivos">
            <input className={inputCls} placeholder="https://…" value={templates.logoUrl || ""}
              onChange={(e) => setTemplates((t) => ({ ...t, logoUrl: e.target.value }))} />
          </Field>
        </div>
        <button
          onClick={() => { onSalvar("integracoes", { smsWhatsapp: sms, exportTemplates: templates }); }}
          className="mt-4 px-4 py-2 rounded-lg bg-gold-500 text-base-950 text-sm font-semibold hover:bg-gold-400 transition-colors"
        >
          Guardar integrações
        </button>
      </Panel>
    </div>
  );
}
