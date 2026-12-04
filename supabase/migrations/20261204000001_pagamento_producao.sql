begin;

create unique index if not exists petsister_pagamento_producao_referencia
  on public.petsister_pedidos (mp_idempotency_key)
  where mp_ambiente = 'producao';

create or replace function public.petsister_reservar_pagamento_producao(
  p_pedido_id bigint, p_usuario_id uuid, p_total numeric
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  pedido public.petsister_pedidos%rowtype;
  item record;
  preparo jsonb;
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_usuario_id::text, 0)
  );
  select * into strict pedido from public.petsister_pedidos
    where id = p_pedido_id and usuario_id = p_usuario_id for update;

  if pedido.mp_ambiente = 'producao'
     and pedido.status = 'aguardando_pagamento' and pedido.estoque_reservado then
    return jsonb_build_object('total', pedido.total,
      'idempotency_key', pedido.mp_idempotency_key, 'mp_order_id', pedido.mp_order_id);
  end if;

  if pedido.status <> 'pendente' or pedido.mp_ambiente is not null
     or pedido.mp_order_id is not null or pedido.estoque_reservado then
    raise exception 'Pedido indisponível';
  end if;

  preparo := public.petsister_preparar_pagamento(p_pedido_id, p_usuario_id);
  if (preparo->>'total')::numeric is distinct from p_total then
    raise exception 'O valor do carrinho mudou';
  end if;

  for item in
    select produto_id, sum(quantidade) as quantidade
    from public.petsister_itens_pedido where pedido_id = p_pedido_id
    group by produto_id order by produto_id
  loop
    update public.petsister_produtos set estoque = estoque - item.quantidade
      where id = item.produto_id and estoque >= item.quantidade;
    if not found then raise exception 'Estoque insuficiente'; end if;
  end loop;

  update public.petsister_pedidos
    set mp_ambiente = 'producao', estoque_reservado = true
    where id = p_pedido_id;
  return preparo;
end;
$$;

create or replace function public.petsister_conciliar_pagamento_producao(
  p_referencia uuid, p_order_id text, p_total numeric,
  p_status text, p_detalhe text, p_creditado boolean, p_encerrado boolean
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  pedido public.petsister_pedidos%rowtype;
  item record;
begin
  select * into pedido from public.petsister_pedidos
    where mp_idempotency_key = p_referencia and mp_ambiente = 'producao' for update;
  if not found then return 'ignorado'; end if;
  if pedido.total is distinct from p_total
     or (pedido.mp_order_id is not null and pedido.mp_order_id <> p_order_id) then
    raise exception 'O pagamento não corresponde ao pedido';
  end if;
  if pedido.status = 'pago' then return 'aprovado'; end if;
  if pedido.status = 'cancelado' then return 'encerrado'; end if;
  if pedido.status <> 'aguardando_pagamento' or not pedido.estoque_reservado then
    raise exception 'Pedido sem reserva ativa';
  end if;

  if p_encerrado and not p_creditado then
    for item in
      select produto_id, sum(quantidade) as quantidade
      from public.petsister_itens_pedido where pedido_id = pedido.id
      group by produto_id order by produto_id
    loop
      update public.petsister_produtos set estoque = estoque + item.quantidade
        where id = item.produto_id;
    end loop;
  end if;

  update public.petsister_pedidos set
    mp_order_id = p_order_id,
    mp_status = p_status,
    mp_status_detail = p_detalhe,
    status = case when p_creditado then 'pago' when p_encerrado then 'cancelado'
      else 'aguardando_pagamento' end,
    estoque_reservado = not (p_creditado or p_encerrado)
  where id = pedido.id;

  return case when p_creditado then 'aprovado' when p_encerrado then 'encerrado'
    else 'pendente' end;
end;
$$;

revoke all on function public.petsister_reservar_pagamento_producao(bigint, uuid, numeric)
  from public, anon, authenticated;
revoke all on function public.petsister_conciliar_pagamento_producao(uuid, text, numeric, text, text, boolean, boolean)
  from public, anon, authenticated;
grant execute on function public.petsister_reservar_pagamento_producao(bigint, uuid, numeric)
  to service_role;
grant execute on function public.petsister_conciliar_pagamento_producao(uuid, text, numeric, text, text, boolean, boolean)
  to service_role;

commit;
