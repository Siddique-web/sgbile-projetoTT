/**
 * Tenta chamar a API; em falha (backend offline) executa fallback local.
 */
export async function tryApi(apiCall, fallback) {
  try {
    return await apiCall();
  } catch {
    return typeof fallback === "function" ? fallback() : fallback;
  }
}
