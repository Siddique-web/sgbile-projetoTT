import { useState } from "react";
import { api } from "../lib/api";

function Secao({ titulo, children }) {
  return (
    <div className="mb-6">
      <h2 className="font-display text-sm font-semibold text-ink-100 mb-2">{titulo}</h2>
      <div className="text-xs text-ink-500 leading-relaxed space-y-2">{children}</div>
    </div>
  );
}

function Casca({ titulo, children }) {
  return (
    <div className="min-h-screen bg-base-950 px-4 py-10 flex justify-center">
      <div className="w-full max-w-2xl card-surface p-8">
        <h1 className="font-display text-xl font-bold text-ink-100 mb-1">{titulo}</h1>
        <p className="text-[11px] text-ink-600 mb-6">Última atualização: julho de 2026 · Investimento Rego Services, Beira, Moçambique</p>
        {children}
      </div>
    </div>
  );
}

export function PoliticaCookies() {
  return (
    <Casca titulo="Política de Cookies">
      <Secao titulo="O que são cookies">
        <p>
          Cookies são pequenos ficheiros de texto guardados no teu navegador quando visitas a plataforma. Servem
          para manter a tua sessão ativa e, quando autorizado, para entender como a plataforma é usada.
        </p>
      </Secao>
      <Secao titulo="Cookies que usamos">
        <p><strong>Essenciais</strong> — token de sessão/autenticação. Sem estes não é possível entrar na plataforma. Carregados sempre, sem necessitar de consentimento prévio.</p>
        <p><strong>Analíticos</strong> — ajudam-nos a perceber que módulos são mais usados. Só carregados com o teu consentimento explícito.</p>
        <p><strong>Marketing</strong> — atualmente não utilizados por definição, mas a categoria existe no banner de consentimento para uso futuro transparente.</p>
      </Secao>
      <Secao titulo="Como desativar">
        <p>
          Podes alterar as tuas preferências a qualquer momento no banner de cookies (repõe-se em "Configurações →
          Privacidade") ou diretamente nas definições de cookies do teu navegador — cada navegador tem instruções
          próprias, normalmente em Definições → Privacidade e Segurança → Cookies.
        </p>
      </Secao>
    </Casca>
  );
}

export function PoliticaPrivacidade() {
  const [email, setEmail] = useState("");
  const [tipo, setTipo] = useState("acesso");
  const [enviado, setEnviado] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);

  async function enviarSolicitacao(e) {
    e.preventDefault();
    setAEnviar(true);
    try {
      await api.solicitarDireitoTitular({ tipo, emailTitular: email });
      setEnviado(true);
    } catch {
      /* o toast global já mostra o erro */
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <Casca titulo="Política de Privacidade">
      <Secao titulo="Finalidade da recolha de dados">
        <p>
          Recolhemos dados de integrantes, motoristas e artistas exclusivamente para gerir a logística dos
          eventos em que participam — identificação, contacto, documentos de viagem quando aplicável, e histórico
          de participação. Não usamos estes dados para fins não relacionados sem novo consentimento.
        </p>
      </Secao>
      <Secao titulo="Base legal e conformidade">
        <p>
          O tratamento de dados nesta plataforma segue a Lei nº 3/2017 (Transações Eletrónicas) e observa os
          princípios da nova Lei de Proteção de Dados Pessoais de Moçambique: precisão, finalidade clara,
          confidencialidade e minimização dos dados recolhidos.
        </p>
      </Secao>
      <Secao titulo="Segurança dos dados">
        <p>
          Campos sensíveis (ex: documentos de identificação) são cifrados em repouso com AES-256-GCM. Todas as
          ações de escrita ficam registadas num log de auditoria à prova de adulteração.
        </p>
      </Secao>
      <Secao titulo="Os teus direitos">
        <p>Tens direito de acesso, retificação, eliminação e portabilidade dos teus dados pessoais. Usa o formulário abaixo para exercer qualquer um destes direitos.</p>
      </Secao>

      {enviado ? (
        <p className="text-xs text-signal-green bg-signal-green/10 border border-signal-green/30 rounded-lg px-3 py-2">
          Pedido registado. A nossa equipa responde dentro do prazo legal aplicável.
        </p>
      ) : (
        <form onSubmit={enviarSolicitacao} className="space-y-3 mt-4 border-t border-base-700 pt-4">
          <select
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
            className="w-full rounded-lg bg-base-800 border border-base-700 px-3 py-2 text-xs text-ink-100"
          >
            <option value="acesso">Quero aceder aos meus dados</option>
            <option value="retificacao">Quero corrigir os meus dados</option>
            <option value="eliminacao">Quero eliminar o meu perfil/dados</option>
            <option value="portabilidade">Quero uma cópia portátil dos meus dados</option>
          </select>
          <input
            type="email"
            required
            placeholder="O teu email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg bg-base-800 border border-base-700 px-3 py-2 text-xs text-ink-100 placeholder:text-ink-600"
          />
          <button
            type="submit"
            disabled={aEnviar}
            className="rounded-lg bg-signal-green/90 hover:bg-signal-green text-base-950 font-semibold text-xs px-4 py-2 transition disabled:opacity-60"
          >
            Enviar pedido
          </button>
        </form>
      )}
    </Casca>
  );
}

export function TermosDeUso() {
  return (
    <Casca titulo="Termos de Uso">
      <Secao titulo="Objeto">
        <p>O SGBILE é disponibilizado como ferramenta de gestão logística de eventos para a organização contratante e os seus colaboradores autorizados.</p>
      </Secao>
      <Secao titulo="Responsabilidades do utilizador">
        <p>Cada utilizador é responsável por manter as suas credenciais de acesso confidenciais e por reportar imediatamente qualquer suspeita de acesso não autorizado à sua conta.</p>
      </Secao>
      <Secao titulo="Limitação de responsabilidade">
        <p>A plataforma é fornecida "tal como está". A organização gestora não se responsabiliza por decisões operacionais tomadas exclusivamente com base nos dados do sistema, sem verificação humana adicional em situações críticas.</p>
      </Secao>
      <Secao titulo="Alterações">
        <p>Estes termos podem ser atualizados periodicamente; alterações materiais serão comunicadas aos utilizadores através da plataforma.</p>
      </Secao>
    </Casca>
  );
}
