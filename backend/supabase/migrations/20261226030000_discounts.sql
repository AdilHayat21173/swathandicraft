-- Discount codes. Needs only 20261224010000_orders.sql.
-- The backend works out the amount from the published catalog; the rules that can change between two orders
-- (dates, limits, active) are checked here again, in the same transaction that creates the order.

create table public.discounts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_-]{3,40}$'),
  type text not null check (type in ('percentage', 'fixed', 'buy_x_get_y', 'free_shipping')),
  -- Percent for percentage and buy_x_get_y (100 = free), rupees for fixed, 0 for free_shipping.
  value integer not null check (value >= 0),
  buy_quantity integer check (buy_quantity between 1 and 99),
  get_quantity integer check (get_quantity between 1 and 99),
  -- Which products count, and for buy_x_get_y which ones are discounted ('same' = the ones bought).
  applies_to text not null default 'all' check (applies_to in ('all', 'products', 'categories')),
  target_ids text[] not null default '{}',
  get_applies_to text not null default 'same' check (get_applies_to in ('same', 'products', 'categories')),
  get_ids text[] not null default '{}',
  minimum_amount integer not null default 0 check (minimum_amount >= 0),
  usage_limit integer check (usage_limit > 0),
  once_per_customer boolean not null default false,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  active boolean not null default true,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (type not in ('percentage', 'buy_x_get_y') or value between 1 and 100),
  check (type <> 'fixed' or value > 0),
  check (type <> 'buy_x_get_y' or (buy_quantity is not null and get_quantity is not null))
);
alter table public.discounts enable row level security;
revoke all on public.discounts from public, anon, authenticated;

-- The code stays on the order even if the discount is deleted later. orders.discount already holds the rupees taken off.
alter table public.orders
  add column discount_id uuid references public.discounts(id) on delete set null,
  add column discount_code text,
  add column shipping_discount integer not null default 0 check (shipping_discount >= 0);
create index orders_discount on public.orders (discount_id) where discount_id is not null;

create or replace function public.shop_order_json(o public.orders) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id, 'number', o.number, 'source', o.source, 'createdAt', o.created_at,
    'name', o.name, 'email', o.email, 'phone', o.phone, 'address', o.address, 'note', o.note,
    'paymentMethod', o.payment_method, 'paymentStatus', o.payment_status, 'fulfillmentStatus', o.fulfillment_status,
    'subtotal', o.subtotal, 'discount', o.discount, 'shipping', o.shipping, 'total', o.total,
    'discountCode', o.discount_code, 'shippingDiscount', o.shipping_discount,
    'items', coalesce((select jsonb_agg(jsonb_build_object('productId', i.product_id, 'name', i.name, 'color', i.color, 'size', i.size,
      'image', i.image, 'unitPrice', i.unit_price, 'quantity', i.quantity) order by i.id)
      from public.order_items i where i.order_id = o.id), '[]'));
$$;

-- A cancelled order gives its use back.
create function public.shop_discount_used(p_id uuid) returns bigint
language sql stable set search_path = '' as $$
  select count(*) from public.orders where discount_id = p_id and fulfillment_status <> 'cancelled';
$$;

create function public.shop_discount_status(d public.discounts) returns text
language sql stable set search_path = '' as $$
  select case when not d.active then 'inactive' when d.ends_at <= now() then 'expired' when d.starts_at > now() then 'scheduled'
    when public.shop_discount_used(d.id) >= d.usage_limit then 'used_up' else 'active' end;
$$;

-- Why this person cannot use the code, or null.
create function public.shop_discount_problem(d public.discounts, p jsonb) returns text
language sql stable set search_path = '' as $$
  select case public.shop_discount_status(d)
    when 'inactive' then 'This discount code is not valid.'
    when 'expired' then 'This discount code has expired.'
    when 'scheduled' then 'This discount code is not active yet.'
    when 'used_up' then 'This discount code has reached its usage limit.'
    else case when d.once_per_customer and exists (select 1 from public.orders o where o.discount_id = d.id and o.fulfillment_status <> 'cancelled'
        and (o.email = p->>'email' or o.phone = p->>'phone' or o.customer_id = (p->>'customerId')::uuid))
      then 'You have already used this discount code.' end end;
$$;

create function public.shop_discount_json(d public.discounts) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', d.id, 'code', d.code, 'type', d.type, 'value', d.value, 'buyQuantity', d.buy_quantity, 'getQuantity', d.get_quantity,
    'appliesTo', d.applies_to, 'targetIds', d.target_ids, 'getAppliesTo', d.get_applies_to, 'getIds', d.get_ids,
    'minimumAmount', d.minimum_amount, 'usageLimit', d.usage_limit, 'oncePerCustomer', d.once_per_customer,
    'startsAt', d.starts_at, 'endsAt', d.ends_at, 'active', d.active, 'version', d.version,
    'status', public.shop_discount_status(d), 'used', public.shop_discount_used(d.id));
$$;

-- Checkout ------------------------------------------------------------------

create function public.shop_find_discount(p jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.shop_discount_json(d) || jsonb_build_object('problem', public.shop_discount_problem(d, p))
  from public.discounts d where d.code = p->>'code';
$$;

create function public.shop_create_discounted_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  d public.discounts;
  o public.orders;
  problem text;
begin
  -- Orders with the same code wait for each other here, so a usage limit cannot be passed.
  select * into d from public.discounts where id = (p->>'discountId')::uuid for update;
  select x.* into o from public.orders x join public.checkouts c on c.id = x.checkout_id
    where c.id = (p->>'checkoutId')::uuid and c.token_hash = p->>'tokenHash';
  if o.id is not null then return public.shop_order_json(o); end if;
  if d.id is null then raise exception 'This discount code is not valid.' using errcode = 'SH409'; end if;
  problem := public.shop_discount_problem(d, p);
  if problem is not null then raise exception '%', problem using errcode = 'SH409'; end if;
  if d.version <> (p->>'discountVersion')::integer then
    raise exception 'This discount changed. Please check the new total.' using errcode = 'SH409';
  end if;
  perform public.shop_create_order(p);
  update public.orders set discount_id = d.id, discount_code = d.code, shipping_discount = (p->>'shippingDiscount')::integer
    where checkout_id = (p->>'checkoutId')::uuid returning * into o;
  return public.shop_order_json(o);
end;
$$;

-- Admin ---------------------------------------------------------------------

create function public.shop_list_discounts(p jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  with matched as (
    select d from public.discounts d
    where (p->>'type' is null or d.type = p->>'type')
      and (p->>'status' is null or public.shop_discount_status(d) = p->>'status')
      and public.shop_in_dates(d.starts_at, p)
      and (coalesce(p->>'search', '') = '' or strpos(d.code, upper(p->>'search')) > 0)
  )
  select jsonb_build_object('total', (select count(*) from matched), 'rows', coalesce((
    select jsonb_agg(public.shop_discount_json(page.d) order by (page.d).created_at desc, (page.d).id) from (
      select d from matched order by (d).created_at desc, (d).id limit (p->>'limit')::integer offset (p->>'offset')::integer) page), '[]'));
$$;

create function public.shop_get_discount(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  d public.discounts;
begin
  select * into d from public.discounts where id = (p->>'id')::uuid;
  if not found then raise exception 'This discount was not found.' using errcode = 'SH404'; end if;
  return public.shop_discount_json(d);
end;
$$;

create function public.shop_save_discount(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  d public.discounts;
begin
  if p->>'id' is not null then
    select * into d from public.discounts where id = (p->>'id')::uuid for update;
    if not found then raise exception 'This discount was not found.' using errcode = 'SH404'; end if;
    if d.version <> (p->>'version')::integer then
      raise exception 'This discount was changed by someone else. Reload it first.' using errcode = 'SH409';
    end if;
    d.version := d.version + 1;
  else
    d.id := gen_random_uuid(); d.version := 1; d.created_at := now();
  end if;
  d.code := p->>'code'; d.type := p->>'type'; d.value := (p->>'value')::integer;
  d.buy_quantity := (p->>'buyQuantity')::integer; d.get_quantity := (p->>'getQuantity')::integer;
  d.applies_to := p->>'appliesTo'; d.target_ids := array(select jsonb_array_elements_text(p->'targetIds'));
  d.get_applies_to := p->>'getAppliesTo'; d.get_ids := array(select jsonb_array_elements_text(p->'getIds'));
  d.minimum_amount := (p->>'minimumAmount')::integer; d.usage_limit := (p->>'usageLimit')::integer; d.once_per_customer := (p->>'oncePerCustomer')::boolean;
  d.starts_at := (p->>'startsAt')::timestamptz; d.ends_at := (p->>'endsAt')::timestamptz; d.active := (p->>'active')::boolean; d.updated_at := now();
  if p->>'id' is null then
    insert into public.discounts values (d.*);
  else
    update public.discounts set code = d.code, type = d.type, value = d.value, buy_quantity = d.buy_quantity, get_quantity = d.get_quantity,
      applies_to = d.applies_to, target_ids = d.target_ids, get_applies_to = d.get_applies_to, get_ids = d.get_ids, minimum_amount = d.minimum_amount,
      usage_limit = d.usage_limit, once_per_customer = d.once_per_customer, starts_at = d.starts_at, ends_at = d.ends_at, active = d.active,
      version = d.version, updated_at = d.updated_at where id = d.id;
  end if;
  return public.shop_discount_json(d);
exception when unique_violation then
  raise exception 'The code % is already in use.', p->>'code' using errcode = 'SH409';
end;
$$;

create function public.shop_activate_discount(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  d public.discounts;
begin
  update public.discounts set active = (p->>'active')::boolean, version = version + 1, updated_at = now() where id = (p->>'id')::uuid returning * into d;
  if not found then raise exception 'This discount was not found.' using errcode = 'SH404'; end if;
  return public.shop_discount_json(d);
end;
$$;

create function public.shop_delete_discount(p jsonb) returns void
language sql security definer set search_path = '' as $$
  delete from public.discounts where id = (p->>'id')::uuid;
$$;

-- Browsers get nothing. The backend may call only the functions that take one jsonb value.
do $$
declare
  item text;
begin
  for item in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('shop_discount_used', 'shop_discount_status', 'shop_discount_problem', 'shop_discount_json', 'shop_find_discount', 'shop_create_discounted_order',
      'shop_list_discounts', 'shop_get_discount', 'shop_save_discount', 'shop_activate_discount', 'shop_delete_discount') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', item);
    if item like '%(jsonb)' then execute format('grant execute on function %s to service_role', item); end if;
  end loop;
end;
$$;
