import db from "../data/db.js";

/**
 * @deprecated Este middleware confiava no header `x-tenant-id`, que é
 * livre e não assinado — qualquer cliente podia forjá-lo para ler/escrever
 * dados de outro tenant. Substituído por `requireAuth` em
 * `middleware/auth.js`, que deriva o tenant de um JWT assinado pelo
 * servidor. Mantido apenas para referência histórica e para o modo de
 * demonstração explícito (`DEMO_SEM_AUTH=true`), que já vive dentro do
 * próprio `auth.js` — este ficheiro não é mais importado por `server.js`.
 */
export function resolveTenant(req, res, next) {
  const tenantId = req.header("x-tenant-id") || "nova-era";

  const tenantData = db[tenantId];
  if (!tenantData) {
    return res.status(404).json({
      error: "tenant_not_found",
      message: `Tenant '${tenantId}' não existe ou não está provisionado.`,
    });
  }

  req.tenantId = tenantId;
  req.tenantData = tenantData;
  next();
}
