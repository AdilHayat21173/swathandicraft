-- Analytics for the dashboard. Every number is worked out from the orders when it is asked for, so nothing has to be kept in step.
-- Needs 20261226010000_customers.sql, for new and returning customers.

-- One row per visit to the shop, for the conversion rate. The id is random: no address, device or customer is stored.
create table public.shop_visits (
  id uuid primary key,
  started_at timestamptz not null default now(),
  order_id uuid references public.orders(id) on delete set null
);
create index shop_visits_started on public.shop_visits (started_at);
create index shop_visits_order on public.shop_visits (order_id) where order_id is not null;
alter table public.shop_visits enable row level security;
revoke all on public.shop_visits from public, anon, authenticated;

create function public.shop_save_visit(p jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.shop_visits (id, order_id) values ((p->>'id')::uuid, (p->>'orderId')::uuid)
  on conflict (id) do update set order_id = coalesce(shop_visits.order_id, excluded.order_id) where excluded.order_id is not null;
$$;

-- Each order is counted once, in the period it was placed, by the status it has now:
--   sales      every order that is not cancelled or refunded, paid or not
--   completed  every payment received, including those refunded later
--   revenue    completed payments minus refunds
create function public.shop_analytics_totals(p_start timestamptz, p_end timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
  with placed as (
    select *, fulfillment_status <> 'cancelled' and payment_status <> 'refunded' as counted
    from public.orders where created_at >= p_start and created_at < p_end
  ), buyers as (
    select exists (select 1 from public.orders o where o.profile_id = b.profile_id and o.created_at < p_start) as returning_customer
    from (select distinct profile_id from placed where profile_id is not null) b
  )
  select (select jsonb_build_object(
      'orders', count(*), 'countedOrders', count(*) filter (where counted), 'sales', coalesce(sum(total) filter (where counted), 0),
      'average', round(avg(total) filter (where counted)),
      'pending', coalesce(sum(total) filter (where payment_status = 'pending' and fulfillment_status <> 'cancelled'), 0),
      'pendingOrders', count(*) filter (where payment_status = 'pending' and fulfillment_status <> 'cancelled'),
      'completed', coalesce(sum(total) filter (where payment_status in ('paid', 'refunded')), 0),
      'completedOrders', count(*) filter (where payment_status in ('paid', 'refunded')),
      'refunds', coalesce(sum(total) filter (where payment_status = 'refunded'), 0),
      'refundedOrders', count(*) filter (where payment_status = 'refunded'),
      'revenue', coalesce(sum(total) filter (where payment_status = 'paid'), 0)) from placed)
    || (select jsonb_build_object('customers', count(*), 'newCustomers', count(*) filter (where not returning_customer),
      'returningCustomers', count(*) filter (where returning_customer)) from buyers)
    || (select jsonb_build_object('visits', count(*), 'convertedVisits', count(order_id)) from public.shop_visits
      where started_at >= p_start and started_at < p_end);
$$;

-- from and to are whole days in Pakistan time. The previous period is equally long and stops at the same point as the current one.
create function public.shop_analytics(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  zone constant text := 'Asia/Karachi';
  unit text := p->>'group';
  first_day timestamp := (p->>'from')::date;
  last_day timestamp := (p->>'to')::date + 1;
  start_at timestamptz := first_day at time zone zone;
  end_at timestamptz := last_day at time zone zone;
  before_at timestamptz := start_at - (end_at - start_at);
begin
  return jsonb_build_object(
    'totals', public.shop_analytics_totals(start_at, end_at),
    'previous', public.shop_analytics_totals(before_at, before_at + (greatest(least(now(), end_at), start_at) - start_at)),
    'allCustomers', (select count(*) from public.customers),
    'visitsSince', (select min(started_at) from public.shop_visits),
    -- A period that began before visits were counted has no fair conversion rate to compare with.
    'compareVisits', exists (select 1 from public.shop_visits where started_at <= before_at),
    'series', (select coalesce(jsonb_agg(jsonb_build_object('start', to_char(b.at, 'YYYY-MM-DD"T"HH24:MI'), 'sales', coalesce(s.sales, 0), 'orders', coalesce(s.orders, 0)) order by b.at), '[]')
      from generate_series(date_trunc(unit, first_day), least(last_day - interval '1 second', now() at time zone zone), ('1 ' || unit)::interval) b(at)
      left join (select date_trunc(unit, created_at at time zone zone) as at, sum(total) as sales, count(*) as orders from public.orders
        where created_at >= start_at and created_at < end_at and fulfillment_status <> 'cancelled' and payment_status <> 'refunded' group by 1) s on s.at = b.at),
    -- An order's discount is shared across its products, so products add up to sales without delivery.
    'products', (select coalesce(jsonb_agg(jsonb_build_object('productId', r.product_id, 'name', r.name, 'units', r.units, 'orders', r.orders, 'revenue', r.revenue)
        order by r.revenue desc, r.units desc, r.product_id), '[]') from (
      select i.product_id, (array_agg(i.name order by i.id desc))[1] as name, sum(i.quantity) as units, count(distinct o.id) as orders,
        round(sum(i.unit_price::numeric * i.quantity * (1 - coalesce(o.discount::numeric / nullif(o.subtotal, 0), 0)))) as revenue
      from public.orders o join public.order_items i on i.order_id = o.id
      where o.created_at >= start_at and o.created_at < end_at and o.fulfillment_status <> 'cancelled' and o.payment_status <> 'refunded'
      group by i.product_id) r),
    'recentOrders', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'number', r.number, 'name', r.name, 'total', r.total, 'createdAt', r.created_at,
        'paymentStatus', r.payment_status, 'fulfillmentStatus', r.fulfillment_status) order by r.created_at desc, r.number desc), '[]')
      from (select * from public.orders order by created_at desc, number desc limit 8) r),
    'activity', (select coalesce(jsonb_agg(jsonb_build_object('type', e.type, 'actor', e.actor, 'at', e.created_at, 'orderId', o.id, 'orderNumber', o.number) order by e.id desc), '[]')
      from (select * from public.order_events order by id desc limit 8) e join public.orders o on o.id = e.order_id));
end;
$$;

do $$
declare
  item text;
begin
  foreach item in array array['shop_save_visit(jsonb)', 'shop_analytics(jsonb)', 'shop_analytics_totals(timestamptz, timestamptz)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', item);
    if item like '%(jsonb)' then execute format('grant execute on function public.%s to service_role', item); end if;
  end loop;
end;
$$;
