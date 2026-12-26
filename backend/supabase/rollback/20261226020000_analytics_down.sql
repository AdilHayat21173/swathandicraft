-- Undoes 20261226020000_analytics.sql. Only the visit counts are deleted; orders and customers are not touched.
-- Run this before the customers or orders rollback if you are undoing those too.
begin;
drop function public.shop_analytics(jsonb), public.shop_analytics_totals(timestamptz, timestamptz), public.shop_save_visit(jsonb);
drop table public.shop_visits;
commit;
