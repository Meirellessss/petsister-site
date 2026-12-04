begin;

-- Os fluxos de carrinho, perfil e cancelamento administrativo usam RPCs.
-- Os clientes autenticados continuam consultando os registros pelas políticas de leitura.
revoke insert, update, delete on table public.petsister_pedidos
  from public, anon, authenticated;
revoke insert, update, delete on table public.petsister_itens_pedido
  from public, anon, authenticated;
revoke update on table public.petsister_profiles
  from public, anon, authenticated;

-- A confirmação legada não consulta o provedor de pagamento.
revoke execute on function public.petsister_finalizar_pedido(bigint)
  from public, anon, authenticated;

commit;
