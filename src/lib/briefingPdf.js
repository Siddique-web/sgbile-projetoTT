// Gerador client-side do "Plano de Acolhimento Operacional" — espelha
// fielmente o serviço equivalente do backend (backend/src/services/briefingPdf.service.js)
// para que o botão funcione mesmo com o frontend a correr standalone (sem API ligada).
// Ver Plano de Projeto, secção 7 — Briefing de Acolhimento Automático.

import jsPDF from "jspdf";

const CORES = {
  navy: [27, 42, 74],
  dourado: [217, 164, 65],
  verde: [46, 125, 79],
  amarelo: [201, 151, 42],
  vermelho: [179, 58, 58],
  cinza: [90, 95, 102],
};

const SEMAFORO_LABEL = { verde: "VÁLIDO", amarelo: "ATENÇÃO", vermelho: "CRÍTICO", pendente: "PENDENTE" };
const SEMAFORO_COR = { verde: CORES.verde, amarelo: CORES.amarelo, vermelho: CORES.vermelho, pendente: CORES.cinza };

function formatarData(iso) {
  if (!iso) return "A confirmar";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatarDataHora(iso) {
  if (!iso) return "A confirmar";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString("pt-PT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/**
 * Valida pré-condições mínimas antes de permitir gerar o briefing.
 * Ver Plano de Projeto, secção 7.1 — o botão só fica ativo com dados completos.
 */
export function validarPreCondicoesBriefing(vinda) {
  const faltam = [];
  if (!vinda.vooChegadaNumero) faltam.push("voo de chegada");
  if (!vinda.motoristaId) faltam.push("motorista atribuído");
  if (!vinda.statusVisto || vinda.statusVisto === "pendente") faltam.push("validação do visto");
  return { completo: faltam.length === 0, faltam };
}

/**
 * Gera o PDF do Plano de Acolhimento e devolve um Blob, pronto para
 * download ou para abrir numa nova aba / partilhar no WhatsApp.
 */
export function gerarBriefingPdfBlob({ tenant, artista, vinda, motorista, riderItens = [] }) {
  const doc = new jsPDF({ unit: "mm", format: "a5" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 10;
  let y = 0;

  // Cabeçalho
  doc.setFillColor(...CORES.navy);
  doc.rect(0, 0, pageWidth, 20, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text("SGBILE — PLANO DE ACOLHIMENTO E LOGÍSTICA ARTÍSTICA", marginX, 9, { maxWidth: pageWidth - marginX * 2 });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...CORES.dourado);
  doc.text(`${tenant?.eventoAtivo || vinda.eventoNome || "Evento"} · ${tenant?.name || tenant?.nome || "Tenant"}`, marginX, 15);

  y = 27;
  doc.setTextColor(...CORES.navy);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(artista?.nome || "Artista não identificado", marginX, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...CORES.cinza);
  doc.text(`${artista?.tipoParticipante || ""} · ${artista?.nacionalidade || ""}`, marginX, y);
  y += 4.5;
  doc.text(`Contacto do Manager: ${artista?.contactoManager || "—"}`, marginX, y);

  const bloco = (emoji, titulo) => {
    y += 7;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...CORES.navy);
    doc.text(`${emoji}  ${titulo}`, marginX, y);
    y += 1.5;
    doc.setDrawColor(230, 233, 237);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 4.5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.7);
  };

  const campo = (label, valor) => {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...CORES.cinza);
    doc.text(`${label}:`, marginX, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(20, 20, 20);
    doc.text(String(valor ?? "A confirmar"), marginX + doc.getTextWidth(`${label}: `) + 1, y, { maxWidth: pageWidth - marginX * 2 - 30 });
    y += 4.6;
  };

  // Bloco 1 — Visto
  bloco("🔴", "ALERTA DE SEGURANÇA JURÍDICA (VISTO)");
  const corVisto = SEMAFORO_COR[vinda.statusVisto] || SEMAFORO_COR.pendente;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...corVisto);
  doc.text(`Estado do Visto: ${SEMAFORO_LABEL[vinda.statusVisto] || "PENDENTE"}`, marginX, y);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...CORES.cinza);
  doc.text(`  ·  Expira em: ${formatarData(vinda.vistoValidade)}`, marginX + doc.getTextWidth(`Estado do Visto: ${SEMAFORO_LABEL[vinda.statusVisto] || "PENDENTE"}`) + 1, y);
  y += 4.6;

  // Bloco 2 — Chegada
  bloco("🛬", "OPERAÇÃO DE CHEGADA & AEROPORTO");
  campo("Data / Hora", formatarDataHora(vinda.vooChegadaData));
  campo("Voo", vinda.vooChegadaNumero);
  campo("Motorista Responsável", motorista ? `${motorista.nome} · ${motorista.contacto || "—"}` : "A atribuir");
  campo("Viatura", motorista?.veiculo);

  // Bloco 3 — Hospedagem
  bloco("🏨", "HOSPEDAGEM & ESTADA");
  campo("Hotel", vinda.hotelNome);
  campo("Quartos", `${vinda.quartosSingle || 0} single / ${vinda.quartosDuplos || 0} duplos`);
  campo("Check-in / Check-out", `${formatarData(vinda.hotelCheckin)}  →  ${formatarData(vinda.hotelCheckout)}`);

  // Bloco 4 — Cronograma
  bloco("🔊", "CRONOGRAMA DE PALCO (AGENDA)");
  campo("Saída do Hotel p/ Ensaio", vinda.saidaHotelEnsaio);
  campo("Soundcheck", `${vinda.soundcheckInicio || "—"} às ${vinda.soundcheckFim || "—"}`);
  y += 1;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...CORES.dourado);
  doc.text(`🎤  HORA DO SHOW: ${vinda.horaShow || "A confirmar"}  (${formatarData(vinda.dataShow)})`, marginX, y);
  doc.setFontSize(8.7);
  y += 5;

  // Bloco 5 — Restrições e Rider
  bloco("🍉", "RESTRIÇÕES E RIDER DE CAMARIM");
  campo("Restrições Alimentares", artista?.restricoesAlimentares);
  const confirmados = riderItens.filter((r) => r.estado === "confirmado").length;
  const total = riderItens.length || 1;
  const pct = Math.round((confirmados / total) * 100);
  const corRider = pct === 100 ? CORES.verde : pct >= 50 ? CORES.amarelo : CORES.vermelho;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...corRider);
  doc.text(`Status do Rider Técnico: ${pct}% entregue e validado pelo fornecedor`, marginX, y);
  y += 7;

  // Rodapé — contactos de emergência
  doc.setDrawColor(...CORES.navy);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...CORES.navy);
  doc.text("📞 CONTACTOS DE EMERGÊNCIA DA PRODUTORA", marginX, y);
  y += 4.6;
  doc.setFontSize(8.7);
  const contactos = tenant?.contactosEmergencia || {};
  campo("Diretor de Produção", contactos.diretorProducao ? `${contactos.diretorProducao.nome} · ${contactos.diretorProducao.telefone}` : "—");
  campo("Coordenador de Logística", contactos.coordenadorLogistica ? `${contactos.coordenadorLogistica.nome} · ${contactos.coordenadorLogistica.telefone}` : "—");
  campo("Hospital de Referência", contactos.hospitalReferencia ? `${contactos.hospitalReferencia.nome} · ${contactos.hospitalReferencia.telefone}` : "—");

  y += 3;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(6.5);
  doc.setTextColor(...CORES.cinza);
  doc.text(`Gerado automaticamente pelo SGBILE em ${new Date().toLocaleString("pt-PT")}`, pageWidth / 2, y, { align: "center" });

  return doc.output("blob");
}
