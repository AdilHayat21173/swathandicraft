-- Orders, drafts, abandoned checkouts, customer accounts and stock.
-- Only adds objects; existing storefront tables and functions are not changed.
-- Every table is reached through the shop_* functions, which only the backend's secret key may call.
-- Errors use SH400 / SH404 / SH409, which the backend turns into the matching HTTP status.

create table public.shop_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.shop_settings (
  id integer primary key default 1 check (id = 1),
  shipping_fee integer not null default 250 check (shipping_fee >= 0),
  free_shipping_over integer default 5000 check (free_shipping_over >= 0),
  payments jsonb not null default '{"cod":{"enabled":true},"bank_transfer":{"enabled":true},"jazzcash":{"enabled":true},"easypaisa":{"enabled":true}}',
  updated_at timestamptz not null default now()
);
insert into public.shop_settings default values;

-- A row means the variant is tracked. No row means stock is not limited.
create table public.inventory (
  product_id integer not null,
  color text not null default '',
  size text not null default '',
  stock integer not null check (stock >= 0),
  updated_at timestamptz not null default now(),
  primary key (product_id, color, size)
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

create table public.customer_addresses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  name text not null,
  phone text not null,
  address jsonb not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index customer_addresses_customer on public.customer_addresses (customer_id);

create table public.login_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  ip_hash text not null,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes',
  used_at timestamptz
);
create index login_codes_email on public.login_codes (email, created_at desc);
create index login_codes_ip on public.login_codes (ip_hash, created_at desc);

create table public.customer_sessions (
  token_hash text primary key,
  customer_id uuid not null references public.customers(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days'
);
create index customer_sessions_customer on public.customer_sessions (customer_id);

create table public.checkouts (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null,
  customer_id uuid references public.customers(id) on delete set null,
  email text,
  phone text,
  name text not null default '',
  address jsonb not null default '{}',
  items jsonb not null,
  subtotal integer not null check (subtotal >= 0),
  shipping integer not null check (shipping >= 0),
  total integer not null check (total >= 0),
  reminders_opt_out boolean not null default false,
  was_abandoned boolean not null default false,
  contacted_at timestamptz,
  contacted_by text check (contacted_by in ('email', 'whatsapp')),
  email_sent_at timestamptz,
  order_id uuid,
  recovered_at timestamptz,
  created_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  check (email is not null or phone is not null)
);
create index checkouts_open on public.checkouts (last_activity_at desc) where order_id is null;
create index checkouts_email on public.checkouts (email);
create index checkouts_phone on public.checkouts (phone);

create table public.recovery_links (
  token_hash text primary key,
  checkout_id uuid not null references public.checkouts(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days'
);
create index recovery_links_checkout on public.recovery_links (checkout_id);

create table public.draft_orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  email text,
  phone text,
  name text not null default '',
  address jsonb not null default '{}',
  items jsonb not null default '[]',
  discount integer not null default 0 check (discount >= 0),
  custom_shipping integer check (custom_shipping >= 0),
  total integer not null default 0 check (total >= 0),
  payment_method text not null default 'cod' check (payment_method in ('cod', 'bank_transfer', 'jazzcash', 'easypaisa')),
  note text not null default '',
  version integer not null default 1,
  created_by text not null,
  converted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index draft_orders_updated on public.draft_orders (updated_at desc);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  source text not null check (source in ('online', 'draft')),
  -- Unique, so one checkout or draft can never create two orders.
  checkout_id uuid unique references public.checkouts(id) on delete set null,
  draft_id uuid unique references public.draft_orders(id) on delete set null,
  customer_id uuid references public.customers(id) on delete set null,
  email text,
  phone text,
  name text not null,
  address jsonb not null default '{}',
  note text not null default '',
  payment_method text not null check (payment_method in ('cod', 'bank_transfer', 'jazzcash', 'easypaisa')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'refunded')),
  fulfillment_status text not null default 'unfulfilled' check (fulfillment_status in ('unfulfilled', 'shipped', 'delivered', 'cancelled')),
  subtotal integer not null check (subtotal >= 0),
  discount integer not null default 0 check (discount between 0 and subtotal),
  shipping integer not null check (shipping >= 0),
  total integer not null,
  created_at timestamptz not null default now(),
  check (total = subtotal - discount + shipping)
);
create index orders_created on public.orders (created_at desc);
create index orders_customer on public.orders (customer_id);
create index orders_email on public.orders (email);
alter table public.checkouts add foreign key (order_id) references public.orders(id) on delete set null;

create table public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id integer not null,
  name text not null,
  color text not null default '',
  size text not null default '',
  image text,
  unit_price integer not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  stock_color text not null default '',
  stock_size text not null default '',
  stock_taken boolean not null default false
);
create index order_items_order on public.order_items (order_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  type text not null,
  actor text not null,
  created_at timestamptz not null default now()
);
create index order_events_order on public.order_events (order_id);

-- Helpers -------------------------------------------------------------------

create function public.shop_order_json(o public.orders) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id, 'number', o.number, 'source', o.source, 'createdAt', o.created_at,
    'name', o.name, 'email', o.email, 'phone', o.phone, 'address', o.address, 'note', o.note,
    'paymentMethod', o.payment_method, 'paymentStatus', o.payment_status, 'fulfillmentStatus', o.fulfillment_status,
    'subtotal', o.subtotal, 'discount', o.discount, 'shipping', o.shipping, 'total', o.total,
    'items', coalesce((select jsonb_agg(jsonb_build_object('productId', i.product_id, 'name', i.name, 'color', i.color, 'size', i.size,
      'image', i.image, 'unitPrice', i.unit_price, 'quantity', i.quantity) order by i.id)
      from public.order_items i where i.order_id = o.id), '[]'));
$$;

create function public.shop_checkout_json(c public.checkouts) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', c.id, 'email', c.email, 'phone', c.phone, 'name', c.name, 'address', c.address, 'items', c.items,
    'subtotal', c.subtotal, 'shipping', c.shipping, 'total', c.total, 'createdAt', c.created_at, 'lastActivityAt', c.last_activity_at,
    'contactedAt', c.contacted_at, 'contactedBy', c.contacted_by, 'recoveredAt', c.recovered_at, 'orderId', c.order_id,
    'orderNumber', (select number from public.orders where id = c.order_id),
    'status', case when c.order_id is not null then 'recovered' when c.contacted_at is not null then 'contacted' else 'not_contacted' end,
    'optedOut', exists (select 1 from public.checkouts x where x.reminders_opt_out and (x.email = c.email or x.phone = c.phone)));
$$;

create function public.shop_draft_json(d public.draft_orders) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', d.id, 'number', d.number, 'email', d.email, 'phone', d.phone, 'name', d.name, 'address', d.address, 'items', d.items,
    'discount', d.discount, 'customShipping', d.custom_shipping, 'total', d.total, 'paymentMethod', d.payment_method, 'note', d.note,
    'version', d.version, 'createdBy', d.created_by, 'createdAt', d.created_at, 'updatedAt', d.updated_at, 'convertedAt', d.converted_at,
    'orderId', (select id from public.orders where draft_id = d.id), 'orderNumber', (select number from public.orders where draft_id = d.id));
$$;

-- Phone numbers are saved as +92300…, but people search for 0300….
create function public.shop_matches(search text, phone text, variadic fields text[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(search, '') = ''
    or strpos(lower(array_to_string(fields, ' ')), lower(search)) > 0
    or (length(regexp_replace(search, '\D', '', 'g')) >= 4 and search !~ '[a-zA-Z@]'
      and strpos(coalesce(phone, ''), ltrim(regexp_replace(search, '\D', '', 'g'), '0')) > 0);
$$;

-- Date filters are whole days in Pakistan time.
create function public.shop_in_dates(at timestamptz, p jsonb) returns boolean
language sql stable set search_path = '' as $$
  select (p->>'from' is null or at >= (p->>'from')::date::timestamp at time zone 'Asia/Karachi')
    and (p->>'to' is null or at < ((p->>'to')::date + 1)::timestamp at time zone 'Asia/Karachi');
$$;

-- Settings, stock and access ------------------------------------------------

create function public.shop_role(p jsonb) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.storefront_admins where user_id = (p->>'userId')::uuid) then 'admin'
    when exists (select 1 from public.shop_staff where user_id = (p->>'userId')::uuid) then 'staff' end;
$$;

create function public.shop_config() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('shippingFee', s.shipping_fee, 'freeShippingOver', s.free_shipping_over, 'payments', s.payments,
    'stock', coalesce((select jsonb_agg(jsonb_build_object('productId', product_id, 'color', color, 'size', size, 'stock', stock)) from public.inventory), '[]'))
  from public.shop_settings s where s.id = 1;
$$;

create function public.shop_save_settings(p jsonb) returns void
language sql security definer set search_path = '' as $$
  update public.shop_settings set shipping_fee = (p->>'shippingFee')::integer, free_shipping_over = (p->>'freeShippingOver')::integer,
    payments = p->'payments', updated_at = now() where id = 1;
$$;

-- Changes only the variants it is given. A null stock stops tracking that variant.
create function public.shop_set_stock(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.inventory i using jsonb_to_recordset(p->'entries') as e(color text, size text, stock integer)
    where i.product_id = (p->>'productId')::integer and i.color = e.color and i.size = e.size and e.stock is null;
  insert into public.inventory (product_id, color, size, stock)
    select (p->>'productId')::integer, e.color, e.size, e.stock
    from jsonb_to_recordset(p->'entries') as e(color text, size text, stock integer) where e.stock is not null
    on conflict (product_id, color, size) do update set stock = excluded.stock, updated_at = now();
end;
$$;

-- Checkouts -----------------------------------------------------------------

create function public.shop_save_checkout(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c public.checkouts;
begin
  if p->>'id' is null then
    insert into public.checkouts (token_hash, customer_id, email, phone, name, address, items, subtotal, shipping, total, reminders_opt_out)
    values (p->>'tokenHash', (p->>'customerId')::uuid, p->>'email', p->>'phone', p->>'name', p->'address', p->'items',
      (p->>'subtotal')::integer, (p->>'shipping')::integer, (p->>'total')::integer, (p->>'optOut')::boolean)
    returning * into c;
    return public.shop_checkout_json(c);
  end if;

  select * into c from public.checkouts where id = (p->>'id')::uuid and token_hash = p->>'tokenHash' for update;
  if not found then raise exception 'This checkout was not found.' using errcode = 'SH404'; end if;
  if exists (select 1 from public.orders where checkout_id = c.id) then
    raise exception 'This checkout is already complete.' using errcode = 'SH409';
  end if;
  update public.checkouts set customer_id = coalesce((p->>'customerId')::uuid, customer_id), email = p->>'email', phone = p->>'phone',
    name = p->>'name', address = p->'address', items = p->'items', subtotal = (p->>'subtotal')::integer, shipping = (p->>'shipping')::integer,
    total = (p->>'total')::integer, reminders_opt_out = (p->>'optOut')::boolean,
    was_abandoned = was_abandoned or last_activity_at < now() - interval '10 minutes',
    order_id = null, recovered_at = null, last_activity_at = now()
  where id = c.id returning * into c;
  return public.shop_checkout_json(c);
end;
$$;

create function public.shop_get_checkout(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  c public.checkouts;
  o public.orders;
begin
  select * into c from public.checkouts where id = (p->>'id')::uuid and token_hash = p->>'tokenHash';
  if not found then raise exception 'This checkout was not found.' using errcode = 'SH404'; end if;
  select * into o from public.orders where checkout_id = c.id;
  return public.shop_checkout_json(c) || jsonb_build_object('ownOptOut', c.reminders_opt_out,
    'order', case when o.id is not null then public.shop_order_json(o) end);
end;
$$;

-- The only place orders are created and stock is reduced. Everything happens in one transaction.
create function public.shop_create_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c public.checkouts;
  d public.draft_orders;
  o public.orders;
  line record;
  available integer;
  item_total bigint;
  lowered jsonb := '[]';
begin
  if p->>'checkoutId' is not null then
    select * into c from public.checkouts where id = (p->>'checkoutId')::uuid and token_hash = p->>'tokenHash' for update;
    if not found then raise exception 'This checkout was not found.' using errcode = 'SH404'; end if;
    select * into o from public.orders where checkout_id = c.id;
  elsif p->>'draftId' is not null then
    select * into d from public.draft_orders where id = (p->>'draftId')::uuid for update;
    if not found then raise exception 'This draft was not found.' using errcode = 'SH404'; end if;
    select * into o from public.orders where draft_id = d.id;
    if o.id is null and d.version <> (p->>'version')::integer then
      raise exception 'This draft was changed by someone else. Reload it first.' using errcode = 'SH409';
    end if;
  else
    raise exception 'An order needs a checkout or a draft.' using errcode = 'SH400';
  end if;
  if o.id is not null then return public.shop_order_json(o); end if;

  if jsonb_array_length(p->'items') = 0 then raise exception 'Add at least one product.' using errcode = 'SH400'; end if;

  -- A fixed order of locks keeps two orders for the same products from blocking each other.
  for line in
    select i."productId" as product_id, i."stockColor" as color, i."stockSize" as size, sum(i.quantity)::integer as quantity, min(i.name) as name
    from jsonb_to_recordset(p->'items') as i("productId" integer, "stockColor" text, "stockSize" text, quantity integer, name text)
    group by 1, 2, 3 order by 1, 2, 3
  loop
    select stock into available from public.inventory
      where product_id = line.product_id and color = line.color and size = line.size for update;
    if found then
      if available < line.quantity then
        raise exception '%', case when available = 0 then format('%s is sold out.', line.name)
          else format('Only %s left of %s.', available, line.name) end using errcode = 'SH409';
      end if;
      update public.inventory set stock = stock - line.quantity, updated_at = now()
        where product_id = line.product_id and color = line.color and size = line.size;
      lowered := lowered || jsonb_build_array(jsonb_build_array(line.product_id, line.color, line.size));
    end if;
  end loop;

  select sum("unitPrice"::bigint * quantity) into item_total from jsonb_to_recordset(p->'items') as i("unitPrice" integer, quantity integer);
  insert into public.orders (source, checkout_id, draft_id, customer_id, email, phone, name, address, note, payment_method, subtotal, discount, shipping, total)
  values (case when d.id is null then 'online' else 'draft' end, c.id, d.id,
    coalesce((p->>'customerId')::uuid, (select id from public.customers where email = p->>'email')),
    p->>'email', p->>'phone', p->>'name', p->'address', coalesce(p->>'note', ''), p->>'paymentMethod',
    item_total, (p->>'discount')::integer, (p->>'shipping')::integer, item_total - (p->>'discount')::integer + (p->>'shipping')::integer)
  returning * into o;

  insert into public.order_items (order_id, product_id, name, color, size, image, unit_price, quantity, stock_color, stock_size, stock_taken)
  select o.id, i."productId", i.name, i.color, i.size, i.image, i."unitPrice", i.quantity, i."stockColor", i."stockSize",
    lowered @> jsonb_build_array(jsonb_build_array(i."productId", i."stockColor", i."stockSize"))
  from jsonb_to_recordset(p->'items') as i("productId" integer, name text, color text, size text, image text, "unitPrice" integer,
    quantity integer, "stockColor" text, "stockSize" text);
  insert into public.order_events (order_id, type, actor) values (o.id, 'created', p->>'actor');

  if d.id is not null then update public.draft_orders set converted_at = now(), updated_at = now(), total = o.total where id = d.id; end if;
  -- Close this checkout and any other open one from the same person, so nobody is reminded after ordering.
  update public.checkouts set order_id = o.id, recovered_at = now(),
    was_abandoned = was_abandoned or last_activity_at < now() - interval '10 minutes'
  where id = c.id or (order_id is null and (email = o.email or phone = o.phone));
  return public.shop_order_json(o);
end;
$$;

-- Admin: orders -------------------------------------------------------------

create function public.shop_list_orders(p jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  with matched as (
    select o from public.orders o
    where (p->>'payment' is null or o.payment_status = p->>'payment')
      and (p->>'fulfillment' is null or o.fulfillment_status = p->>'fulfillment')
      and (p->>'method' is null or o.payment_method = p->>'method')
      and public.shop_in_dates(o.created_at, p)
      and public.shop_matches(p->>'search', o.phone, '#' || o.number, o.name, o.email,
        (select string_agg(i.name, ' ') from public.order_items i where i.order_id = o.id))
  )
  select jsonb_build_object('total', (select count(*) from matched), 'rows', coalesce((
    select jsonb_agg(public.shop_order_json(page.o) order by (page.o).created_at desc, (page.o).number desc) from (
      select o from matched order by (o).created_at desc, (o).number desc limit (p->>'limit')::integer offset (p->>'offset')::integer) page), '[]'));
$$;

create function public.shop_get_order(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  o public.orders;
begin
  select * into o from public.orders where id = (p->>'id')::uuid;
  if not found then raise exception 'This order was not found.' using errcode = 'SH404'; end if;
  return public.shop_order_json(o) || jsonb_build_object('events', (select coalesce(jsonb_agg(jsonb_build_object(
    'type', type, 'actor', actor, 'at', created_at) order by id), '[]') from public.order_events where order_id = o.id));
end;
$$;

create function public.shop_update_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  action text := p->>'action';
  allowed boolean;
begin
  select * into o from public.orders where id = (p->>'id')::uuid for update;
  if not found then raise exception 'This order was not found.' using errcode = 'SH404'; end if;
  allowed := case action
    when 'paid' then o.payment_status = 'pending' and o.fulfillment_status <> 'cancelled'
    when 'unpaid' then o.payment_status = 'paid'
    when 'refunded' then o.payment_status = 'paid'
    when 'shipped' then o.fulfillment_status = 'unfulfilled'
    when 'delivered' then o.fulfillment_status in ('unfulfilled', 'shipped')
    when 'cancelled' then o.fulfillment_status in ('unfulfilled', 'shipped')
    else false end;
  if not allowed then raise exception 'This order has already changed. Reload it and try again.' using errcode = 'SH409'; end if;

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

-- Admin: drafts -------------------------------------------------------------

create function public.shop_list_drafts(p jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  with matched as (
    select d from public.draft_orders d
    where (case coalesce(p->>'status', 'open') when 'open' then d.converted_at is null when 'converted' then d.converted_at is not null else true end)
      and public.shop_in_dates(d.updated_at, p)
      and public.shop_matches(p->>'search', d.phone, 'D' || d.number, d.name, d.email,
        (select string_agg(i->>'name', ' ') from jsonb_array_elements(d.items) i))
  )
  select jsonb_build_object('total', (select count(*) from matched), 'rows', coalesce((
    select jsonb_agg(public.shop_draft_json(page.d) order by (page.d).updated_at desc, (page.d).number desc) from (
      select d from matched order by (d).updated_at desc, (d).number desc limit (p->>'limit')::integer offset (p->>'offset')::integer) page), '[]'));
$$;

create function public.shop_get_draft(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  d public.draft_orders;
begin
  select * into d from public.draft_orders where id = (p->>'id')::uuid;
  if not found then raise exception 'This draft was not found.' using errcode = 'SH404'; end if;
  return public.shop_draft_json(d);
end;
$$;

create function public.shop_save_draft(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  d public.draft_orders;
begin
  if p->>'id' is null then
    insert into public.draft_orders (created_by) values (p->>'actor') returning * into d;
  else
    select * into d from public.draft_orders where id = (p->>'id')::uuid for update;
    if not found then raise exception 'This draft was not found.' using errcode = 'SH404'; end if;
    if d.converted_at is not null then raise exception 'This draft is already an order.' using errcode = 'SH409'; end if;
    if d.version <> (p->>'version')::integer then
      raise exception 'This draft was changed by someone else. Reload it first.' using errcode = 'SH409';
    end if;
  end if;
  update public.draft_orders set email = p->>'email', phone = p->>'phone', name = p->>'name', address = p->'address', items = p->'items',
    discount = (p->>'discount')::integer, custom_shipping = (p->>'customShipping')::integer, total = (p->>'total')::integer,
    payment_method = p->>'paymentMethod', note = p->>'note', updated_at = now(),
    version = version + case when p->>'id' is null then 0 else 1 end
  where id = d.id returning * into d;
  return public.shop_draft_json(d);
end;
$$;

create function public.shop_delete_draft(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  d public.draft_orders;
begin
  select * into d from public.draft_orders where id = (p->>'id')::uuid for update;
  if not found then return; end if;
  if d.converted_at is not null then raise exception 'This draft is already an order.' using errcode = 'SH409'; end if;
  delete from public.draft_orders where id = d.id;
end;
$$;

-- Admin: abandoned checkouts ------------------------------------------------

create function public.shop_list_abandoned(p jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  with matched as (
    select c from public.checkouts c
    where (case when c.order_id is null then c.last_activity_at < now() - interval '10 minutes' else c.was_abandoned end)
      and (case coalesce(p->>'status', 'open')
        when 'open' then c.order_id is null
        when 'not_contacted' then c.order_id is null and c.contacted_at is null
        when 'contacted' then c.order_id is null and c.contacted_at is not null
        when 'recovered' then c.order_id is not null else true end)
      and public.shop_in_dates(c.last_activity_at, p)
      and public.shop_matches(p->>'search', c.phone, c.name, c.email, (select string_agg(i->>'name', ' ') from jsonb_array_elements(c.items) i))
  )
  select jsonb_build_object('total', (select count(*) from matched), 'rows', coalesce((
    select jsonb_agg(public.shop_checkout_json(page.c) order by (page.c).last_activity_at desc, (page.c).id) from (
      select c from matched order by (c).last_activity_at desc, (c).id limit (p->>'limit')::integer offset (p->>'offset')::integer) page), '[]'));
$$;

create function public.shop_get_abandoned(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  c public.checkouts;
begin
  select * into c from public.checkouts where id = (p->>'id')::uuid
    and (case when order_id is null then last_activity_at < now() - interval '10 minutes' else was_abandoned end);
  if not found then raise exception 'This abandoned checkout was not found.' using errcode = 'SH404'; end if;
  return public.shop_checkout_json(c);
end;
$$;

-- Creates a recovery link. With a channel it also records the reminder, unless the customer opted out.
create function public.shop_recovery_link(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c jsonb := public.shop_get_abandoned(p);
  channel text := p->>'channel';
begin
  perform 1 from public.checkouts where id = (p->>'id')::uuid for update;
  if c->>'orderId' is not null then raise exception 'This customer has already ordered.' using errcode = 'SH409'; end if;
  if channel is not null and (c->>'optedOut')::boolean then
    raise exception 'This customer opted out of reminders.' using errcode = 'SH409';
  end if;
  if channel = 'email' then
    if c->>'email' is null then raise exception 'This customer did not leave an email.' using errcode = 'SH400'; end if;
    update public.checkouts set email_sent_at = now() where id = (p->>'id')::uuid
      and (email_sent_at is null or email_sent_at < now() - interval '10 minutes');
    if not found then raise exception 'A reminder was just sent. Wait 10 minutes before sending another.' using errcode = 'SH409'; end if;
  end if;
  insert into public.recovery_links (token_hash, checkout_id) values (p->>'tokenHash', (p->>'id')::uuid);
  if channel is not null then update public.checkouts set contacted_at = now(), contacted_by = channel where id = (p->>'id')::uuid; end if;
  return public.shop_get_abandoned(p);
end;
$$;

-- Lets staff retry when the email service refused the message.
create function public.shop_reminder_failed(p jsonb) returns void
language sql security definer set search_path = '' as $$
  update public.checkouts set email_sent_at = null, contacted_at = null, contacted_by = null where id = (p->>'id')::uuid;
$$;

create function public.shop_open_recovery(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c public.checkouts;
begin
  select k.* into c from public.recovery_links l join public.checkouts k on k.id = l.checkout_id
    where l.token_hash = p->>'linkHash' and l.expires_at > now() for update of k;
  if not found then raise exception 'This link has expired. Please start a new checkout.' using errcode = 'SH404'; end if;
  if (p->>'optOut')::boolean then
    update public.checkouts set reminders_opt_out = true where id = c.id;
    return '{}';
  end if;
  if c.order_id is not null then raise exception 'This order is already complete.' using errcode = 'SH409'; end if;
  update public.checkouts set token_hash = p->>'tokenHash', was_abandoned = true where id = c.id;
  -- The address is left out in case the link was forwarded.
  return jsonb_build_object('id', c.id, 'email', c.email, 'phone', c.phone, 'name', c.name, 'items', c.items);
end;
$$;

-- Customer accounts ---------------------------------------------------------

create function public.shop_request_code(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  -- One request at a time per email, so the limits below cannot be raced.
  perform pg_advisory_xact_lock(hashtextextended(p->>'email', 0));
  delete from public.login_codes where created_at < now() - interval '1 day';
  delete from public.customer_sessions where expires_at < now();
  if exists (select 1 from public.login_codes where email = p->>'email' and created_at > now() - interval '1 minute')
    or (select count(*) from public.login_codes where email = p->>'email' and created_at > now() - interval '15 minutes') >= 3
    or (select count(*) from public.login_codes where ip_hash = p->>'ipHash' and created_at > now() - interval '1 hour') >= 10 then
    return '{"ok": false}';
  end if;
  update public.login_codes set used_at = now() where email = p->>'email' and used_at is null;
  insert into public.login_codes (email, code_hash, ip_hash) values (p->>'email', p->>'codeHash', p->>'ipHash');
  return '{"ok": true}';
end;
$$;

-- Returns a result instead of raising, so that failed attempts are saved.
create function public.shop_verify_code(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  l public.login_codes;
  customer public.customers;
begin
  select * into l from public.login_codes where email = p->>'email' and used_at is null and expires_at > now()
    order by created_at desc limit 1 for update;
  if not found or l.attempts >= 5 then return '{"ok": false, "expired": true}'; end if;
  if l.code_hash <> p->>'codeHash' then
    update public.login_codes set attempts = attempts + 1 where id = l.id;
    return jsonb_build_object('ok', false, 'expired', l.attempts + 1 >= 5);
  end if;
  update public.login_codes set used_at = now() where id = l.id;
  insert into public.customers (email, last_login_at) values (l.email, now())
    on conflict (email) do update set last_login_at = now() returning * into customer;
  insert into public.customer_sessions (token_hash, customer_id) values (p->>'sessionHash', customer.id);
  -- The email is now verified, so earlier guest orders can be shown.
  update public.orders set customer_id = customer.id where email = customer.email and customer_id is null;
  return jsonb_build_object('ok', true, 'customer', jsonb_build_object('id', customer.id, 'email', customer.email));
end;
$$;

create function public.shop_session(p jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'email', c.email) from public.customer_sessions s join public.customers c on c.id = s.customer_id
  where s.token_hash = p->>'sessionHash' and s.expires_at > now();
$$;

create function public.shop_sign_out(p jsonb) returns void
language sql security definer set search_path = '' as $$
  delete from public.customer_sessions where token_hash = p->>'sessionHash';
$$;

create function public.shop_account(p jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'orders', coalesce((select jsonb_agg(public.shop_order_json(o) - 'note' order by o.created_at desc)
      from (select * from public.orders where customer_id = (p->>'customerId')::uuid order by created_at desc limit 100) o), '[]'),
    'addresses', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'phone', a.phone, 'address', a.address, 'isDefault', a.is_default)
      order by a.is_default desc, a.created_at) from public.customer_addresses a where a.customer_id = (p->>'customerId')::uuid), '[]'));
$$;

create function public.shop_save_address(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  owner uuid := (p->>'customerId')::uuid;
  first_one boolean;
begin
  perform 1 from public.customers where id = owner for update;
  select count(*) = 0 into first_one from public.customer_addresses where customer_id = owner;
  if (p->>'isDefault')::boolean then update public.customer_addresses set is_default = false where customer_id = owner; end if;
  if p->>'id' is null then
    if (select count(*) from public.customer_addresses where customer_id = owner) >= 20 then
      raise exception 'You can save up to 20 addresses.' using errcode = 'SH400';
    end if;
    insert into public.customer_addresses (customer_id, name, phone, address, is_default)
      values (owner, p->>'name', p->>'phone', p->'address', first_one or (p->>'isDefault')::boolean);
  else
    update public.customer_addresses set name = p->>'name', phone = p->>'phone', address = p->'address', is_default = is_default or (p->>'isDefault')::boolean
      where id = (p->>'id')::uuid and customer_id = owner;
    if not found then raise exception 'This address was not found.' using errcode = 'SH404'; end if;
  end if;
end;
$$;

create function public.shop_delete_address(p jsonb) returns void
language sql security definer set search_path = '' as $$
  delete from public.customer_addresses where id = (p->>'id')::uuid and customer_id = (p->>'customerId')::uuid;
$$;

-- Access: browsers get nothing, and the backend may only call the functions above.
do $$
declare
  item text;
begin
  foreach item in array array['shop_staff', 'shop_settings', 'inventory', 'customers', 'customer_addresses', 'login_codes', 'customer_sessions',
    'checkouts', 'recovery_links', 'draft_orders', 'orders', 'order_items', 'order_events'] loop
    execute format('alter table public.%I enable row level security', item);
    execute format('revoke all on public.%I from public, anon, authenticated', item);
  end loop;
  for item in select p.oid::regprocedure::text from pg_proc p
    where p.pronamespace = 'public'::regnamespace and starts_with(p.proname, 'shop_') loop
    execute format('revoke all on function %s from public, anon, authenticated', item);
    execute format('grant execute on function %s to service_role', item);
  end loop;
end;
$$;
