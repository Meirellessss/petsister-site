/** Regra única para habilitar as rotas internas de pagamento simulado. */
export function pagamentoTesteHabilitado(): boolean {
  return (
    process.env.PETSISTER_PAGAMENTO_TESTE === "true" &&
    (
      process.env.NODE_ENV !== "production" ||
      process.env.VERCEL_ENV === "preview"
    )
  );
}
