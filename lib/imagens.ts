/** Utilitários para campos de imagem que podem armazenar uma URL por linha. */
export function obterPrimeiraImagem(imagem: string | null | undefined): string | null {
  return imagem ? imagem.split(/\r?\n/)[0] : null;
}
