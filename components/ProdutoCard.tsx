import Link from "next/link";
import type { Produto } from "@/lib/types";
import { calcularPrecoComDesconto, formatarPrecoSimples, normalizarDescontoPercentual } from "@/lib/formatadores";
import { obterPrimeiraImagem } from "@/lib/imagens";
import Icon from "@/components/Icon";
import styles from "@/app/landing.module.css";

const ICONES_CATEGORIA: Record<string, string> = {
  "Ração Cachorro": "racao",
  "Ração Gato": "gato",
  Ração: "racao",
  Brinquedos: "brinquedos",
  Conforto: "conforto",
  Farmácia: "farmacia",
  Higiene: "higiene",
  Passeio: "passeio",
  Petiscos: "petiscos",
  "Banho e Tosa": "banho",
  "Banho & Tosa": "banho",
};

type ProdutoCardProps = {
  produto: Produto;
  variante: "oferta" | "vitrine";
};

/** Cartão compartilhado entre a área de ofertas e as vitrines por espécie. */
export default function ProdutoCard({ produto, variante }: ProdutoCardProps) {
  const desconto = normalizarDescontoPercentual(produto.desconto_percentual);
  const precoOriginal = Number(produto.preco);
  const precoFinal = calcularPrecoComDesconto(precoOriginal, desconto);
  const mostrarPrecoOriginal = variante === "oferta" || desconto > 0;
  const descontoExibido =
    variante === "oferta" ? desconto.toLocaleString("pt-BR") : String(desconto);
  const caminhoProduto = `/produto/${produto.id}`;

  return (
    <article className={styles.prodCard}>
      <Link
        href={caminhoProduto}
        className={styles.prodThumb}
        aria-label={
          variante === "oferta"
            ? `Ver oferta de ${produto.nome}`
            : `Ver ${produto.nome}`
        }
      >
        {variante === "vitrine" && produto.destaque && (
          <span className={styles.prodTag}>Destaque</span>
        )}
        {produto.imagem ? (
          <img
            src={obterPrimeiraImagem(produto.imagem)!}
            alt={produto.nome}
          />
        ) : (
          <span className={styles.phIc}>
            <Icon
              name={ICONES_CATEGORIA[produto.categoria ?? ""] ?? "pata"}
              size={64}
            />
          </span>
        )}
      </Link>

      <div className={styles.prodBody}>
        <div className={styles.prodCat}>{produto.categoria}</div>
        <Link href={caminhoProduto} className={styles.prodName}>
          {produto.nome}
        </Link>

        {produto.descricao?.trim() ? (
          <p className={styles.prodDescription}>{produto.descricao.trim()}</p>
        ) : null}

        {produto.porte ? (
          <span className={styles.prodPorte}>
            Porte: {produto.porte === "Medio" ? "Médio" : produto.porte}
          </span>
        ) : null}

        <div className={styles.prodPriceRow}>
          {mostrarPrecoOriginal && (
            <span className={styles.prodOldPrice}>
              R$ {formatarPrecoSimples(precoOriginal)}
            </span>
          )}
          <span className={styles.prodPrice}>
            R$ {formatarPrecoSimples(precoFinal)}
          </span>
          {desconto > 0 && (
            <span className={styles.prodDiscountBadge}>
              -{descontoExibido}%
            </span>
          )}
        </div>

        <Link href={caminhoProduto} className={styles.btnComprar}>
          {variante === "oferta" ? "Ver oferta" : "Ver produto"}
        </Link>
      </div>
    </article>
  );
}
