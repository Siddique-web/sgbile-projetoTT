// Serviço de geração do "Plano de Acolhimento Operacional" (Briefing).
//
// Ver Plano de Projeto, secção 7. No documento original o plano descreve
// o uso de WeasyPrint (Python/FastAPI) para esta tarefa. Neste protótipo,
// optámos por gerar o PDF diretamente em Node.js com PDFKit — mesmo
// resultado (PDF compacto, pronto para WhatsApp), zero dependências de
// sistema extra, e mantém tudo num único serviço para o protótipo.
// Numa migração para produção, este módulo pode ser substituído 1:1 pelo
// BI Service em Python descrito no plano, sem alterar o contrato da rota.

import PDFDocument from "pdfkit";

const CORES = {
  dourado: "#D9A441",
  navy: "#1B2A4A",
  verde: "#2E7D4F",
  amarelo: "#C9972A",
  vermelho: "#B33A3A",
  cinza: "#5A5F66",
  cinzaClaro: "#EDEFF2",
};

const SEMAFORO = {
  verde: { cor: CORES.verde, label: "VÁLIDO" },
  amarelo: { cor: CORES.amarelo, label: "ATENÇÃO" },
  vermelho: { cor: CORES.vermelho, label: "CRÍTICO" },
  pendente: { cor: CORES.cinza, label: "PENDENTE" },
};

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

function blocoTitulo(doc, emoji, titulo) {
  doc.moveDown(0.6);
  doc
    .fillColor(CORES.navy)
    .fontSize(12)
    .font("Helvetica-Bold")
    .text(`${emoji}  ${titulo}`, { continued: false });
  doc
    .moveTo(doc.x, doc.y + 2)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y + 2)
    .lineWidth(1)
    .strokeColor(CORES.cinzaClaro)
    .stroke();
  doc.moveDown(0.4);
}

function linhaCampo(doc, label, valor) {
  doc
    .fontSize(10)
    .font("Helvetica-Bold")
    .fillColor(CORES.cinza)
    .text(`${label}: `, { continued: true })
    .font("Helvetica")
    .fillColor("#1A1A1A")
    .text(String(valor ?? "A confirmar"));
}

/**
 * Gera o PDF do Plano de Acolhimento Operacional.
 * @returns {Promise<Buffer>}
 */
export function gerarBriefingPDF({ tenant, artista, vinda, motorista, riderItens = [] }) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: "A5", margin: 32, bufferPages: true });
      const chunks = [];
      doc.on("data", (c) => chunks.push(c));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      // ---------- Cabeçalho ----------
      doc.rect(0, 0, doc.page.width, 64).fill(CORES.navy);
      doc
        .fillColor("#FFFFFF")
        .font("Helvetica-Bold")
        .fontSize(13)
        .text("SGBILE — PLANO DE ACOLHIMENTO E LOGÍSTICA ARTÍSTICA", 32, 18, {
          width: doc.page.width - 64,
        });
      doc
        .fontSize(9)
        .font("Helvetica")
        .fillColor(CORES.dourado)
        .text(`${tenant?.eventoAtivo || vinda.eventoNome || "Evento"} · ${tenant?.nome || "Tenant"}`, 32, 42);

      doc.moveDown(2.2);
      doc.x = 32;

      // ---------- Artista / Comitiva ----------
      doc
        .fillColor(CORES.navy)
        .font("Helvetica-Bold")
        .fontSize(15)
        .text(artista?.nome || "Artista não identificado");
      doc
        .font("Helvetica")
        .fontSize(10)
        .fillColor(CORES.cinza)
        .text(`${artista?.tipoParticipante || ""} · ${artista?.nacionalidade || ""}`);
      doc.moveDown(0.2);
      linhaCampo(doc, "Contacto do Manager", artista?.contactoManager);

      // ---------- Bloco 1: Visto ----------
      const semaforoVisto = SEMAFORO[vinda.statusVisto] || SEMAFORO.pendente;
      blocoTitulo(doc, "🔴", "ALERTA DE SEGURANÇA JURÍDICA (VISTO)");
      doc
        .fontSize(10)
        .font("Helvetica-Bold")
        .fillColor(semaforoVisto.cor)
        .text(`Estado do Visto: ${semaforoVisto.label}`, { continued: true })
        .font("Helvetica")
        .fillColor(CORES.cinza)
        .text(`  ·  Expira em: ${formatarData(vinda.vistoValidade)}`);

      // ---------- Bloco 2: Chegada ----------
      blocoTitulo(doc, "🛬", "OPERAÇÃO DE CHEGADA & AEROPORTO");
      linhaCampo(doc, "Data / Hora", formatarDataHora(vinda.vooChegadaData));
      linhaCampo(doc, "Voo", vinda.vooChegadaNumero);
      linhaCampo(doc, "Motorista Responsável", motorista ? `${motorista.nome} · ${motorista.contacto || "—"}` : "A atribuir");
      linhaCampo(doc, "Viatura", motorista?.veiculo);

      // ---------- Bloco 3: Hospedagem ----------
      blocoTitulo(doc, "🏨", "HOSPEDAGEM & ESTADA");
      linhaCampo(doc, "Hotel", vinda.hotelNome);
      linhaCampo(doc, "Quartos", `${vinda.quartosSingle || 0} single / ${vinda.quartosDuplos || 0} duplos`);
      linhaCampo(doc, "Check-in / Check-out", `${formatarData(vinda.hotelCheckin)}  →  ${formatarData(vinda.hotelCheckout)}`);

      // ---------- Bloco 4: Cronograma de Palco ----------
      blocoTitulo(doc, "🔊", "CRONOGRAMA DE PALCO (AGENDA)");
      linhaCampo(doc, "Saída do Hotel p/ Ensaio", vinda.saidaHotelEnsaio);
      linhaCampo(doc, "Soundcheck", `${vinda.soundcheckInicio || "—"} às ${vinda.soundcheckFim || "—"}`);
      doc.moveDown(0.1);
      doc
        .font("Helvetica-Bold")
        .fontSize(11)
        .fillColor(CORES.dourado)
        .text(`🎤  HORA DO SHOW: ${vinda.horaShow || "A confirmar"}  (${formatarData(vinda.dataShow)})`);

      // ---------- Bloco 5: Restrições e Rider ----------
      blocoTitulo(doc, "🍉", "RESTRIÇÕES E RIDER DE CAMARIM");
      linhaCampo(doc, "Restrições Alimentares", artista?.restricoesAlimentares);
      const riderConfirmados = riderItens.filter((r) => r.estado === "confirmado").length;
      const riderTotal = riderItens.length || 1;
      const riderPct = Math.round((riderConfirmados / riderTotal) * 100);
      const corRider = riderPct === 100 ? CORES.verde : riderPct >= 50 ? CORES.amarelo : CORES.vermelho;
      doc
        .font("Helvetica-Bold")
        .fontSize(10)
        .fillColor(corRider)
        .text(`Status do Rider Técnico: ${riderPct}% entregue e validado pelo fornecedor`);

      // ---------- Rodapé: Contactos de Emergência ----------
      doc.moveDown(0.8);
      doc
        .moveTo(32, doc.y)
        .lineTo(doc.page.width - 32, doc.y)
        .strokeColor(CORES.navy)
        .lineWidth(1.2)
        .stroke();
      doc.moveDown(0.3);
      doc
        .font("Helvetica-Bold")
        .fontSize(10)
        .fillColor(CORES.navy)
        .text("📞 CONTACTOS DE EMERGÊNCIA DA PRODUTORA");
      doc.moveDown(0.15);
      const contactos = tenant?.contactosEmergencia || {};
      linhaCampo(doc, "Diretor de Produção", contactos.diretorProducao ? `${contactos.diretorProducao.nome} · ${contactos.diretorProducao.telefone}` : "—");
      linhaCampo(doc, "Coordenador de Logística", contactos.coordenadorLogistica ? `${contactos.coordenadorLogistica.nome} · ${contactos.coordenadorLogistica.telefone}` : "—");
      linhaCampo(doc, "Hospital de Referência", contactos.hospitalReferencia ? `${contactos.hospitalReferencia.nome} · ${contactos.hospitalReferencia.telefone}` : "—");

      doc
        .moveDown(0.6)
        .fontSize(7.5)
        .font("Helvetica-Oblique")
        .fillColor(CORES.cinza)
        .text(`Gerado automaticamente pelo SGBILE em ${new Date().toLocaleString("pt-PT")}`, { align: "center" });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
