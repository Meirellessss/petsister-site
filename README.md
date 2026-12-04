# PetSister

Aplicação web da PetSister para catálogo e venda de produtos pet, conta de clientes, pedidos, agendamentos e administração da loja.

## Tecnologias

- Next.js 16 e React 19
- TypeScript
- Supabase (autenticação, banco de dados e operações do servidor)
- CSS Modules e CSS global

## Executar localmente

1. Instale o Node.js em uma versão compatível com o Next.js 16.
2. Na pasta do projeto, instale as dependências:

   ```bash
   npm ci
   ```

3. Configure as variáveis de ambiente em `.env.local` (não envie esse arquivo ao GitHub):

   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SECRET_KEY` (somente no servidor; nunca exponha no navegador)
   - `PETSISTER_PAGAMENTO_TESTE` (opcional, conforme a configuração do fluxo de pagamento de teste)

4. Inicie o ambiente de desenvolvimento:

   ```bash
   npm run dev
   ```

5. Acesse `http://localhost:3000`.

## Comandos

```bash
npm run dev    # desenvolvimento
npm run lint      # análise estática com ESLint
npm run typecheck # verificação de tipos e código não utilizado
npm run build     # build de produção
npm run start  # inicia o build de produção
```

## Organização principal

- `app/`: rotas, páginas e ações do servidor.
- `app/admin/`: painel administrativo, relatórios, produtos, pedidos, usuários, banners, categorias e configurações.
- `app/produtos/`: catálogo.
- `app/produto/`: detalhes de um produto.
- `app/carrinho/`: carrinho de compras.
- `app/pedidos/`: histórico e acompanhamento de pedidos.
- `app/agendamentos/`: agendamento de serviços.
- `app/login/`, `app/cadastro/`, `app/perfil/` e `app/esqueci-a-senha/`: conta do cliente.
- `components/`: componentes compartilhados, incluindo o cartão de produto reutilizado na página inicial (`ProdutoCard.tsx`).
- `lib/`: tipos, consultas, clientes Supabase e funções compartilhadas.
  - `lib/formatadores.ts`: normalização de busca, formatação de preços/moedas, descontos e cálculo de parcelas.
  - `lib/imagens.ts`: leitura padronizada da primeira URL em campos de imagem com várias linhas.
  - `lib/agenda-utils.ts`: normalização dos dias, horários e intervalos da agenda.
  - `lib/pagamento-teste.ts`: regra única de habilitação do pagamento simulado.
  - `lib/status-ui.ts`: cores compartilhadas dos status de pedidos e agendamentos.
- `public/`: imagens e arquivos públicos da marca.

## Cuidados importantes

- Não remova nem publique segredos do Supabase.
- As rotas e ações administrativas dependem das permissões verificadas no servidor.
- Antes de publicar alterações, execute `npm run lint` e `npm run build` em um ambiente com as dependências instaladas e as variáveis de ambiente configuradas.
- O fluxo de pagamento presente no projeto é identificado como fluxo de teste; não o trate como integração de pagamento real sem uma implementação e validação próprias.
