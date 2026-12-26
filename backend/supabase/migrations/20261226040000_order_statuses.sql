-- Lets the dashboard move shipping back a step and undo a refund. Replaces one function; no data changes.
create or replace function public.shop_update_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  action text := p->>'action';
  allowed boolean;
begin
  select * into o from public.orders where id = (p->>'id')::uuid for update;
  if not found then raise exception 'This order was not found.' using errcode = 'SH404'; end if;
  allowed := case action
    when 'paid' then o.payment_status = 'refunded' or (o.payment_status = 'pending' and o.fulfillment_status <> 'cancelled')
    when 'unpaid' then o.payment_status = 'paid'
    when 'refunded' then o.payment_status = 'paid'
    when 'unfulfilled' then o.fulfillment_status in ('shipped', 'delivered')
    when 'shipped' then o.fulfillment_status in ('unfulfilled', 'delivered')
    when 'delivered' then o.fulfillment_status in ('unfulfilled', 'shipped')
    when 'cancelled' then o.fulfillment_status in ('unfulfilled', 'shipped')
    else false end;
  -- The dashboard sends the status it was showing, so an outdated page cannot undo someone else's change.
  if not allowed or p->>'from' not in (o.payment_status, o.fulfillment_status) then raise exception 'This order has already changed. Reload it and try again.' using errcode = 'SH409'; end if;

  if action in ('paid', 'unpaid', 'refunded') then
    update public.orders set payment_status = case action when 'unpaid' then 'pending' else action end where id = o.id;
  else
    update public.orders set fulfillment_status = action where id = o.id;
  end if;
  if action = 'cancelled' and (p->>'restock')::boolean then
    update public.inventory i set stock = i.stock + r.quantity, updated_at = now()
    from (select product_id, stock_color, stock_size, sum(quantity)::integer as quantity from public.order_items
      where order_id = o.id and stock_taken group by 1, 2, 3) r
    where i.product_id = r.product_id and i.color = r.stock_color and i.size = r.stock_size;
    update public.order_items set stock_taken = false where order_id = o.id;
  end if;
  insert into public.order_events (order_id, type, actor) values (o.id, action, p->>'actor');
  return public.shop_get_order(p);
end;
$$;
