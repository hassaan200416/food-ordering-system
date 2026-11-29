begin;
create or replace function public.canteen_report(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare summary jsonb;
begin
  if public.canteen_role() is distinct from 'admin' then raise exception 'Only administrators can view reports.'; end if;
  if p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to) or p_to < p_from then
    raise exception 'Select a start date on or before the end date.';
  end if;
  with filtered as materialized (
    select id, status, total_amount, (created_at at time zone 'Asia/Karachi')::date as day
    from public.orders
    where created_at >= (p_from::timestamp at time zone 'Asia/Karachi')
      and created_at < ((p_to + 1)::timestamp at time zone 'Asia/Karachi')
  ), days as (
    select day as date, count(*) as orders from filtered group by day
  ), popular as (
    select i.name, sum(i.quantity) as quantity
    from public.order_items i join filtered o on o.id = i.order_id
    where o.status <> 'Rejected'
    group by i.name order by quantity desc, i.name limit 5
  )
  select jsonb_build_object(
    'totalOrders', count(*),
    'delivered', count(*) filter (where status = 'Delivered'),
    'revenue', coalesce(sum(total_amount) filter (where status = 'Delivered'), 0),
    'daily', coalesce((select jsonb_agg(to_jsonb(days) order by date) from days), '[]'::jsonb),
    'popular', coalesce((select jsonb_agg(to_jsonb(popular) order by quantity desc, name) from popular), '[]'::jsonb))
  into summary from filtered;
  return summary;
end;
$$;
revoke all on function public.canteen_report(date,date) from public, anon, authenticated;
grant execute on function public.canteen_report(date,date) to authenticated;
commit;
