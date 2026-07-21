/**
 * Serviço de SMS para alertas críticos do módulo Suporte & Feedback.
 *
 * Não integra a API do Twilio diretamente aqui — fazer isso exigiria
 * credenciais reais (Account SID, Auth Token, número Twilio) que não
 * existem no `.env` deste projeto, e enviar uma requisição de rede para
 * um serviço de terceiros com credenciais falsas geraria apenas erros.
 *
 * O que este ficheiro faz: define a interface exata que a rota de
 * suporte já chama (`enviarSmsCritico`), regista no log de forma bem
 * visível quando um SMS "seria" enviado, e deixa o corpo da chamada
 * Twilio pronto e comentado — descomentar 3 linhas e preencher o `.env`
 * é o único passo que falta para ligar isto a sério.
 */
const FOUNDER_PHONE = process.env.FOUNDER_PHONE || "+258845961528";

let avisoConfigMostrado = false;

export async function enviarSmsCritico(texto) {
  const temCredenciaisTwilio =
    process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER;

  if (!temCredenciaisTwilio) {
    if (!avisoConfigMostrado) {
      console.warn(
        "⚠️  Twilio não configurado (TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM_NUMBER em falta) — SMS críticos só serão registados no log. Ver backend/.env.example."
      );
      avisoConfigMostrado = true;
    }
    console.warn(`📱 [SMS simulado] Para ${FOUNDER_PHONE}: ${texto}`);
    return { enviado: false, motivo: "twilio_nao_configurado" };
  }

  try {
    // Integração real (descomentar depois de `npm install twilio` e
    // preencher as 3 variáveis TWILIO_* no .env):
    //
    // const twilio = (await import("twilio")).default;
    // const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    // await client.messages.create({ body: texto, from: process.env.TWILIO_FROM_NUMBER, to: FOUNDER_PHONE });

    console.warn(`📱 [SMS — credenciais presentes mas envio real ainda comentado no código] Para ${FOUNDER_PHONE}: ${texto}`);
    return { enviado: false, motivo: "envio_real_comentado_no_codigo" };
  } catch (err) {
    console.error("🔴 Falha ao enviar SMS crítico:", err.message);
    return { enviado: false, motivo: err.message };
  }
}
