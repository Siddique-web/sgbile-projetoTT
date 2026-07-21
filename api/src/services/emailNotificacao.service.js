import nodemailer from "nodemailer";

/**
 * Serviço de notificação por email do módulo Suporte & Feedback.
 *
 * Funciona em dois modos, sem exigir código diferente do resto da app:
 *  - SMTP configurado (variáveis SMTP_* no .env): envia mesmo, em segundo
 *    plano, sem bloquear a resposta HTTP ao utilizador que abriu o ticket.
 *  - SMTP por definir: regista um aviso claro no log e NÃO lança erro —
 *    o ticket continua a ser guardado normalmente. Isto evita que a
 *    plataforma pareça "quebrada" só porque o founder ainda não configurou
 *    o email; o email é uma notificação extra, não um requisito para o
 *    ticket existir.
 */
const FOUNDER_EMAIL = process.env.FOUNDER_EMAIL || "regoinvestimento7@gmail.com";

let transporter = null;
let avisoConfigMostrado = false;

function obterTransporter() {
  if (transporter) return transporter;
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    if (!avisoConfigMostrado) {
      console.warn(
        "⚠️  SMTP não configurado (SMTP_HOST/SMTP_USER/SMTP_PASS em falta) — emails de Suporte & Feedback só serão registados no log, não enviados. Ver backend/.env.example."
      );
      avisoConfigMostrado = true;
    }
    return null;
  }
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return transporter;
}

function escapeHtml(texto = "") {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function montarHtmlTicket(ticket) {
  const corTipo = ticket.tipoFluxo === "SUPORTE" ? "#ef4444" : "#3b82f6";
  const urgente = ticket.categoria === "ERRO" && ticket.urgencia === "ALTA";
  return `
    <div style="font-family: -apple-system, Arial, sans-serif; max-width: 560px; margin: 0 auto; color:#111;">
      <div style="background:${corTipo}; color:#fff; padding:16px 20px; border-radius:8px 8px 0 0;">
        <p style="margin:0; font-size:12px; opacity:.85; text-transform:uppercase; letter-spacing:.05em;">
          ${urgente ? "🚨 URGENTE — BUG CRÍTICO" : ticket.tipoFluxo === "SUPORTE" ? "Novo chamado de suporte" : "Nova sugestão / feedback"}
        </p>
        <h2 style="margin:4px 0 0; font-size:18px;">${escapeHtml(ticket.assunto)}</h2>
      </div>
      <div style="border:1px solid #e5e7eb; border-top:none; padding:20px; border-radius:0 0 8px 8px;">
        <table style="width:100%; font-size:13px; margin-bottom:14px;">
          <tr><td style="color:#6b7280; padding:3px 0; width:120px;">Tenant</td><td><strong>${escapeHtml(ticket.tenantId)}</strong></td></tr>
          <tr><td style="color:#6b7280; padding:3px 0;">Utilizador</td><td>${escapeHtml(ticket.usuarioNome)}</td></tr>
          <tr><td style="color:#6b7280; padding:3px 0;">Categoria</td><td>${escapeHtml(ticket.categoria)}${ticket.urgencia ? ` · Urgência: ${escapeHtml(ticket.urgencia)}` : ""}</td></tr>
          ${ticket.moduloAfetado ? `<tr><td style="color:#6b7280; padding:3px 0;">Módulo</td><td>${escapeHtml(ticket.moduloAfetado)}</td></tr>` : ""}
          <tr><td style="color:#6b7280; padding:3px 0;">Ticket #</td><td>${ticket.id}</td></tr>
        </table>
        <p style="white-space:pre-wrap; background:#f9fafb; border:1px solid #e5e7eb; border-radius:6px; padding:12px; font-size:13px; line-height:1.5;">${escapeHtml(ticket.descricao)}</p>
        <a href="${process.env.ADMIN_PANEL_URL || "http://localhost:5173"}#/admin/suporte/${ticket.id}"
           style="display:inline-block; margin-top:14px; background:#111827; color:#fff; text-decoration:none; padding:10px 18px; border-radius:6px; font-size:13px;">
          Abrir no painel de administração
        </a>
      </div>
    </div>`;
}

/**
 * Envia (ou regista, se SMTP não estiver configurado) a notificação de um
 * novo ticket/mensagem. Chamado em "fire-and-forget" pelas rotas — nunca
 * faz o pedido HTTP do utilizador esperar pelo envio de email.
 */
export async function notificarNovoTicket(ticket) {
  const t = obterTransporter();
  const assuntoEmail = `[SGBILE${ticket.categoria === "ERRO" && ticket.urgencia === "ALTA" ? " · URGENTE - BUG CRÍTICO" : ""}] ${ticket.tipoFluxo === "SUPORTE" ? "Suporte" : "Feedback"}: ${ticket.assunto}`;

  if (!t) {
    console.log(`📧 [email simulado] Para: ${FOUNDER_EMAIL} · Assunto: ${assuntoEmail}`);
    return { enviado: false, motivo: "smtp_nao_configurado" };
  }

  try {
    await t.sendMail({
      from: process.env.SMTP_FROM || `"SGBILE" <${process.env.SMTP_USER}>`,
      to: FOUNDER_EMAIL,
      subject: assuntoEmail,
      html: montarHtmlTicket(ticket),
    });
    return { enviado: true };
  } catch (err) {
    // Falha de email NUNCA deve derrubar a rota que criou o ticket — o
    // ticket já está guardado; o email é best-effort.
    console.error("🔴 Falha ao enviar email de notificação de ticket:", err.message);
    return { enviado: false, motivo: err.message };
  }
}

/** Notifica o cliente quando o founder responde a um ticket (opcional, mesmo mecanismo). */
export async function notificarRespostaAoCliente({ emailCliente, ticket, mensagem }) {
  const t = obterTransporter();
  if (!t || !emailCliente) return { enviado: false };
  try {
    await t.sendMail({
      from: process.env.SMTP_FROM || `"SGBILE" <${process.env.SMTP_USER}>`,
      to: emailCliente,
      subject: `Resposta ao teu chamado #${ticket.id} — ${ticket.assunto}`,
      html: `<p style="font-family:Arial,sans-serif; font-size:14px;">${escapeHtml(mensagem)}</p>`,
    });
    return { enviado: true };
  } catch (err) {
    console.error("🔴 Falha ao enviar email de resposta ao cliente:", err.message);
    return { enviado: false, motivo: err.message };
  }
}
