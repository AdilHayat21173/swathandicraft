-- Customer records for the dashboard. Guests get a record with their first order; returning customers keep theirs.
-- A customer with last_login_at has signed in and is "registered". Everyone else is a guest.

alter table public.customers alter column email drop not null;
alter table public.customers
  add column phone text,
  add column name text not null default '',
  add column address jsonb not null default '{}',
  add column updated_at timestamptz not null default now(),
  add constraint customers_contact check (email is not null or phone is not null);
create index customers_phone on public.customers (phone);

-- profile_id groups orders for the dashboard and may be matched by phone number, which nobody has verified.
-- customer_id still decides which orders a signed-in customer can see. Never use profile_id for that.
alter table public.orders add column profile_id uuid references public.customers(id) on delete set null;
create index orders_profile on public.orders (profile_id, created_at desc);
create index orders_phone on public.orders (phone);

-- Finds or creates the customer behind an order: signed-in account first, then email, then phone.
-- Two different emails are always two customers, even with the same phone number.
create function public.shop_remember_customer(p_account uuid, p_email text, p_phone text, p_name text, p_address jsonb, p_at timestamptz) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  found_id uuid;
  has_address boolean := coalesce(p_address->>'line', '') <> '' or coalesce(p_address->>'city', '') <> '';
begin
  if p_account is null and p_email is null and p_phone is null then return null; end if;
  -- Two first orders from the same person at the same moment must not create two customers.
  perform pg_advisory_xact_lock(k.key) from (
    select distinct hashtextextended('customer:' || v, 0) as key from unnest(array[p_email, p_phone]) v where v is not null order by 1) k;

  select id into found_id from public.customers where id = p_account;
  if found_id is null and p_email is not null then
    select id into found_id from public.customers where email = p_email;
  end if;
  if found_id is null and p_phone is not null then
    select c.id into found_id from public.customers c
    where (p_email is null or c.email is null)
      and (c.phone = p_phone or c.id in (select o.profile_id from public.orders o where o.phone = p_phone))
    order by coalesce(c.phone = p_phone, false) desc, c.updated_at desc, c.id limit 1;
  end if;

  if found_id is null then
    insert into public.customers (email, phone, name, address, created_at, updated_at)
    values (p_email, p_phone, coalesce(p_name, ''), coalesce(p_address, '{}'), p_at, p_at)
    on conflict (email) do update set phone = coalesce(excluded.phone, customers.phone), name = excluded.name, address = excluded.address, updated_at = p_at
    returning id into found_id;
  else
    update public.customers set email = coalesce(email, p_email), phone = coalesce(p_phone, phone), name = coalesce(nullif(p_name, ''), name),
      address = case when has_address then p_address else address end, updated_at = p_at, created_at = least(created_at, p_at)
    where id = found_id;
  end if;

  -- Someone who first ordered with only a phone number and now gives an email is one customer, not two.
  if p_phone is not null then
    update public.orders set profile_id = found_id where profile_id in (
      select id from public.customers where phone = p_phone and email is null and last_login_at is null and id <> found_id);
    update public.customers set created_at = least(created_at, (select min(created_at) from public.orders where profile_id = found_id)) where id = found_id;
    delete from public.customers where phone = p_phone and email is null and last_login_at is null and id <> found_id;
  end if;
  return found_id;
end;
$$;

-- Runs inside the order's own transaction, so a customer is saved only if the order is.
create function public.shop_order_customer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.profile_id := public.shop_remember_customer(new.customer_id, new.email, new.phone, new.name, new.address, new.created_at);
  return new;
end;
$$;
create trigger orders_customer before insert on public.orders for each row execute function public.shop_order_customer();

-- Orders placed before this migration, oldest first so the newest details win.
do $$
declare
  o public.orders;
begin
  for o in select * from public.orders order by created_at, number loop
    update public.orders set profile_id = public.shop_remember_customer(o.customer_id, o.email, o.phone, o.name, o.address, o.created_at) where id = o.id;
  end loop;
end;
$$;

-- Totals are always worked out from the orders, so they cannot drift.
-- Cancelled and refunded orders count as orders but not as spending.
create function public.shop_customer_rows() returns table (
  id uuid, email text, phone text, name text, address jsonb, registered boolean, created_at timestamptz, last_login_at timestamptz,
  orders bigint, spent bigint, last_order_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.email, coalesce(c.phone, a.phone), coalesce(nullif(c.name, ''), a.name, ''),
    case when c.address = '{}' then coalesce(a.address, '{}') else c.address end,
    c.last_login_at is not null, c.created_at, c.last_login_at, coalesce(o.orders, 0), coalesce(o.spent, 0), o.last_order_at
  from public.customers c
  left join (select profile_id, count(*) as orders, max(created_at) as last_order_at,
      sum(total) filter (where fulfillment_status <> 'cancelled' and payment_status <> 'refunded') as spent
    from public.orders group by profile_id) o on o.profile_id = c.id
  left join (select distinct on (customer_id) * from public.customer_addresses order by customer_id, is_default desc, created_at) a on a.customer_id = c.id;
$$;

create function public.shop_list_customers(p jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  with matched as (
    select * from public.shop_customer_rows() c
    where (p->>'type' is null or c.registered = (p->>'type' = 'registered'))
      and (case p->>'orders' when 'none' then c.orders = 0 when 'one' then c.orders = 1 when 'returning' then c.orders > 1 else true end)
      and ((p->>'from' is null and p->>'to' is null) or (c.last_order_at is not null and public.shop_in_dates(c.last_order_at, p)))
      and public.shop_matches(p->>'search', c.phone, c.name, c.email, c.address->>'city', c.address->>'province')
  ), page as (
    select *, row_number() over (order by
      case p->>'sort' when 'spent_desc' then spent when 'orders_desc' then orders end desc,
      case p->>'sort' when 'spent_asc' then spent when 'orders_asc' then orders end,
      case p->>'sort' when 'name_asc' then nullif(lower(name), '') end nulls last,
      case p->>'sort' when 'name_desc' then nullif(lower(name), '') end desc nulls last,
      case p->>'sort' when 'last_order_asc' then last_order_at end nulls last,
      case p->>'sort' when 'created_desc' then created_at end desc nulls last,
      last_order_at desc nulls last, created_at desc, id) as position
    from matched order by position limit (p->>'limit')::integer offset (p->>'offset')::integer
  )
  select jsonb_build_object('total', (select count(*) from matched), 'rows', coalesce((
    select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'email', email, 'phone', phone, 'address', address, 'registered', registered,
      'orders', orders, 'spent', spent, 'lastOrderAt', last_order_at, 'createdAt', created_at) order by position) from page), '[]'));
$$;

create function public.shop_get_customer(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  c record;
begin
  select * into c from public.shop_customer_rows() r where r.id = (p->>'id')::uuid;
  if not found then raise exception 'This customer was not found.' using errcode = 'SH404'; end if;
  return jsonb_build_object('id', c.id, 'name', c.name, 'email', c.email, 'phone', c.phone, 'address', c.address, 'registered', c.registered,
    'orders', c.orders, 'spent', c.spent, 'lastOrderAt', c.last_order_at, 'createdAt', c.created_at,
    'addresses', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'phone', a.phone, 'address', a.address, 'isDefault', a.is_default)
      order by a.is_default desc, a.created_at) from public.customer_addresses a where a.customer_id = c.id), '[]'),
    'orderHistory', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'number', o.number, 'createdAt', o.created_at, 'total', o.total,
      'paymentMethod', o.payment_method, 'paymentStatus', o.payment_status, 'fulfillmentStatus', o.fulfillment_status,
      'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i.name, 'quantity', i.quantity) order by i.id), '[]') from public.order_items i where i.order_id = o.id))
      order by o.created_at desc, o.number desc) from public.orders o where o.profile_id = c.id), '[]'),
    -- The newest 100 things that happened: order changes, open abandoned checkouts, reminders and the last sign-in.
    'activity', coalesce((select jsonb_agg(jsonb_build_object('type', e.type, 'at', e.at, 'actor', e.actor, 'orderId', e.order_id, 'orderNumber', e.number,
      'checkoutId', e.checkout_id) order by e.at desc, e.seq desc) from (
        select * from (
          select v.type, v.created_at as at, v.actor, o.id as order_id, o.number, null::uuid as checkout_id, v.id as seq
            from public.order_events v join public.orders o on o.id = v.order_id where o.profile_id = c.id
          union all
          select t.type, t.at, null, null, null, k.id, 0
            from public.checkouts k cross join lateral (values ('checkout_left', k.last_activity_at), ('reminded', k.contacted_at)) t(type, at)
            where k.order_id is null and k.last_activity_at < now() - interval '10 minutes' and t.at is not null
              and (k.customer_id = c.id or k.email = c.email or (k.phone = c.phone and (k.email is null or c.email is null)))
          union all
          select 'signed_in', c.last_login_at, null, null, null, null, 0 where c.last_login_at is not null
        ) every_event order by at desc, seq desc limit 100) e), '[]'));
end;
$$;

-- Same access as the other shop functions: only the backend's secret key may call them.
do $$
declare
  item text;
begin
  foreach item in array array['shop_remember_customer', 'shop_order_customer', 'shop_customer_rows', 'shop_list_customers', 'shop_get_customer'] loop
    select p.oid::regprocedure::text into item from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = item;
    execute format('revoke all on function %s from public, anon, authenticated, service_role', item);
    if item like '%(jsonb)' then execute format('grant execute on function %s to service_role', item); end if;
  end loop;
end;
$$;
