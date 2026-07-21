// Armazenamento de sessão do SGBILE. Guarda o access token (curta duração)
// e o refresh token (longa duração) em localStorage — aceitável aqui
// porque isto é a aplicação real entregue ao browser do utilizador, não
// um artefacto de pré-visualização.
//
// Nota de segurança: em produção, considerar mover o refresh token para
// um cookie httpOnly + Secure + SameSite=Strict (o backend teria de
// emitir esse cookie no /api/auth/login) — isso protege contra roubo do
// token via XSS, algo que localStorage não protege. O access token de
// curta duração em memória/localStorage é um risco aceitável dado o TTL
// curto (8h por defeito, configurável em JWT_EXPIRES_IN).

const CHAVE_ACCESS = "sgbile_access_token";
const CHAVE_REFRESH = "sgbile_refresh_token";
const CHAVE_UTILIZADOR = "sgbile_utilizador";

export const authStore = {
  getAccessToken: () => localStorage.getItem(CHAVE_ACCESS),
  getRefreshToken: () => localStorage.getItem(CHAVE_REFRESH),
  getUtilizador: () => {
    const raw = localStorage.getItem(CHAVE_UTILIZADOR);
    return raw ? JSON.parse(raw) : null;
  },

  guardarSessao: ({ accessToken, refreshToken, utilizador }) => {
    localStorage.setItem(CHAVE_ACCESS, accessToken);
    if (refreshToken) localStorage.setItem(CHAVE_REFRESH, refreshToken);
    if (utilizador) localStorage.setItem(CHAVE_UTILIZADOR, JSON.stringify(utilizador));
  },

  atualizarAccessToken: (accessToken) => localStorage.setItem(CHAVE_ACCESS, accessToken),

  limparSessao: () => {
    localStorage.removeItem(CHAVE_ACCESS);
    localStorage.removeItem(CHAVE_REFRESH);
    localStorage.removeItem(CHAVE_UTILIZADOR);
  },

  autenticado: () => Boolean(localStorage.getItem(CHAVE_ACCESS)),
};
