-- Undoes 20261226030000_discounts.sql. Orders keep their totals, but discount codes and which code each order used are deleted.
-- Run this before the orders rollback if you are undoing both.
begin;
drop function public.shop_delete_discount(jsonb), public.shop_activate_discount(jsonb), public.shop_save_discount(jsonb), public.shop_get_discount(jsonb),
  public.shop_list_discounts(jsonb), public.shop_create_discounted_order(jsonb), public.shop_find_discount(jsonb), public.shop_discount_json(public.discounts),
  public.shop_discount_problem(public.discounts, jsonb), public.shop_discount_status(public.discounts), public.shop_discount_used(uuid);
create or replace function public.shop_order_json(o public.orders) returns jsonb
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
alter table public.orders drop column discount_id, drop column discount_code, drop column shipping_discount;
drop table public.discounts;
commit;
