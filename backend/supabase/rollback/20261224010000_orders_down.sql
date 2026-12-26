-- Undoes 20261224010000_orders.sql. WARNING: this deletes all orders, drafts, checkouts, customers and stock numbers.
-- Export the tables first if they hold anything you need. The products and storefront content are not touched.
begin;
do $$
declare
  item text;
begin
  for item in select p.oid::regprocedure::text from pg_proc p
    where p.pronamespace = 'public'::regnamespace and starts_with(p.proname, 'shop_') loop
    execute format('drop function %s cascade', item);
  end loop;
end;
$$;
alter table public.checkouts drop constraint checkouts_order_id_fkey;
drop table public.order_events, public.order_items, public.orders, public.draft_orders, public.recovery_links, public.checkouts,
  public.customer_sessions, public.login_codes, public.customer_addresses, public.customers, public.inventory, public.shop_settings, public.shop_staff;
commit;
