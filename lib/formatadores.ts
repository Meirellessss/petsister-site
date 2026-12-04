/** Funções compartilhadas de busca e formatação usadas pela loja e pelo admin. */

/** Normaliza texto para buscas sem diferença entre acentos, caixa ou espaços. */
export function normalizarTextoBusca(valor: string | null | undefined): string {
  return (valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim()
    .replace(/\s+/g, " ");
}

/** Formata valores no padrão antigo da loja, sem separador de milhar. */
export function formatarPrecoSimples(valor: number): string {
  return valor.toFixed(2).replace(".", ",");
}

/** Formata valores com separador de milhar e duas casas decimais. */
export function formatarPrecoComMilhar(valor: number): string {
  return Number(valor).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Formata valores como moeda brasileira (R$). */
export function formatarMoedaBRL(valor: number): string {
  return Number(valor || 0).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}
/** Limita o desconto usado na loja ao intervalo de 0% a 90%. */
export function normalizarDescontoPercentual(
  valor: number | null | undefined
): number {
  const desconto = Number(valor ?? 0);
  if (!Number.isFinite(desconto)) {
    return 0;
  }

  return Math.min(90, Math.max(0, desconto));
}

/** Calcula o preço final com desconto e arredondamento para centavos. */
export function calcularPrecoComDesconto(
  preco: number,
  descontoPercentual: number | null | undefined
): number {
  const desconto = normalizarDescontoPercentual(descontoPercentual);
  return Math.round(Number(preco) * (1 - desconto / 100) * 100) / 100;
}


/** Calcula o valor de uma parcela, arredondado para centavos. */
export function calcularValorParcela(preco: number, quantidade: number): number {
  return Math.round((Number(preco) / quantidade) * 100) / 100;
}

