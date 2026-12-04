This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Checkout Transparente em desenvolvimento

Com o Supabase local iniciado em `http://127.0.0.1:54321` e o schema do PetSister
importado, adicione as duas credenciais da seção **Credenciais de teste** do
Mercado Pago ao arquivo ignorado pelo Git `.env.development.local`:

```env
NEXT_PUBLIC_MP_TEST_PUBLIC_KEY=PUBLIC_KEY_DE_TESTE
MP_TEST_ACCESS_TOKEN=ACCESS_TOKEN_DE_TESTE
```

Reinicie com `npm.cmd run dev`, entre com uma conta fictícia, adicione um produto
ao carrinho e abra **Ir para o checkout de teste**. Use um pedido novo para cada
método. Para cartão, use os cartões de teste do painel do Mercado Pago. Pix e
boleto usam os dados fictícios definidos no servidor. O Pix de teste pode ser
aprovado automaticamente pelo provedor. O teste de boleto valida apenas a emissão.
Consulte o resultado na tela de checkout ou em **Meus pedidos → Pagamento**.

O fluxo valida o retorno da Orders API e não modifica estoque. Na Vercel, ele
roda somente como Preview da branch `checkout-mercado-pago`, com a URL e a chave
pública do projeto separado `petsister-preview`, a chave privada desse projeto
em `SUPABASE_PREVIEW_SECRET_KEY` e as duas credenciais de teste do Mercado Pago.
O banco de Preview precisa ter o schema da loja e dados fictícios.

Para aceitar pagamentos reais, ainda é necessário implementar confirmação
assíncrona por webhook, controle de estoque e revisar as permissões do Supabase.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
