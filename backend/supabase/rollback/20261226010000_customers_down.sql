-- Undoes 20261226010000_customers.sql. Orders are kept. Guest customer records are deleted; registered accounts stay.
-- Run this before 20261224010000_orders_down.sql if you are undoing both.
begin;
drop trigger orders_customer on public.orders;
drop function public.shop_get_customer(jsonb), public.shop_list_customers(jsonb), public.shop_customer_rows(), public.shop_order_customer(),
  public.shop_remember_customer(uuid, text, text, text, jsonb, timestamptz);
alter table public.orders drop column profile_id;
drop index public.orders_phone;
delete from public.customers where last_login_at is null;
alter table public.customers drop constraint customers_contact, drop column phone, drop column name, drop column address, drop column updated_at,
  alter column email set not null;
commit;
