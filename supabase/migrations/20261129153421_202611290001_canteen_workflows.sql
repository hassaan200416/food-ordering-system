begin;
create schema if not exists canteen_private;
revoke all on schema canteen_private from public;
create extension if not exists pg_cron;

alter table public.menu_items add column if not exists archived_at timestamptz;
alter table public.orders add column if not exists rejection_reason text,
  add column if not exists paid_at timestamptz,
  add column if not exists estimated_minutes integer not null default 20;
alter table public.menu_items add constraint menu_positive_price check (price > 0) not valid;

create table public.canteen_settings (
  id boolean primary key default true check (id),
  opens_at time not null default '08:00',
  closes_at time not null default '18:00',
  estimated_minutes integer not null default 20 check (estimated_minutes between 1 and 180),
  check (opens_at < closes_at)
);
insert into public.canteen_settings default values;
alter table public.canteen_settings enable row level security;
grant select, update on public.canteen_settings to authenticated;
create policy settings_read on public.canteen_settings for select to authenticated using (true);

create or replace function public.canteen_role()
returns text language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = auth.uid() $$;
revoke all on function public.canteen_role() from public;
grant execute on function public.canteen_role() to authenticated;
create policy settings_admin on public.canteen_settings for update to authenticated
  using (public.canteen_role() = 'admin') with check (public.canteen_role() = 'admin');

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'User'),
    new.raw_user_meta_data->>'phone', 'customer');
  return new;
end;
$$;

drop policy if exists "Users can read own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
create policy profile_read on public.profiles for select to authenticated using (
  id = (select auth.uid()) or (select public.canteen_role()) = 'admin'
  or ((select public.canteen_role()) = 'staff' and exists (
    select 1 from public.orders where customer_id = profiles.id
  ))
);
revoke update on public.profiles from anon, authenticated;
grant update(full_name, phone) on public.profiles to authenticated;
create policy profile_edit on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create function public.set_canteen_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(29492026);
  if public.canteen_role() is distinct from 'admin' or p_user = auth.uid() then
    raise exception 'You cannot change this role.';
  end if;
  if p_role is null or p_role not in ('customer', 'staff', 'admin') then
    raise exception 'Select a valid role.';
  end if;
  update public.profiles set role = p_role where id = p_user;
  if not found then raise exception 'User not found.'; end if;
end;
$$;

drop policy if exists "Anyone can read menu" on public.menu_items;
drop policy if exists "Staff and admin can manage menu" on public.menu_items;
create policy menu_read on public.menu_items for select to authenticated
  using (true);
create policy menu_add on public.menu_items for insert to authenticated
  with check ((select public.canteen_role()) in ('staff','admin'));
create policy menu_edit on public.menu_items for update to authenticated
  using ((select public.canteen_role()) in ('staff','admin'))
  with check ((select public.canteen_role()) in ('staff','admin'));
revoke delete on public.menu_items from anon, authenticated;

drop policy if exists "Customers can create orders" on public.orders;
drop policy if exists "Customers can read own orders" on public.orders;
drop policy if exists "Staff and admin can update orders" on public.orders;
drop policy if exists "Users can read own order items" on public.order_items;
drop policy if exists "Customers can insert order items" on public.order_items;
revoke insert, update, delete on public.orders, public.order_items from anon, authenticated;
create policy orders_read on public.orders for select to authenticated
  using (customer_id = (select auth.uid()) or (select public.canteen_role()) in ('staff','admin'));
create policy lines_read on public.order_items for select to authenticated
  using (exists (select 1 from public.orders where id = order_id));

drop policy if exists "Anyone can read reviews" on public.reviews;
drop policy if exists "Customers can insert reviews" on public.reviews;
create policy reviews_read on public.reviews for select to authenticated
  using (customer_id = (select auth.uid()) or (select public.canteen_role()) = 'admin');
create policy reviews_add on public.reviews for insert to authenticated
  with check (customer_id = (select auth.uid()) and exists (
    select 1 from public.orders where id = order_id and customer_id = auth.uid() and status = 'Delivered'
  ) and char_length(coalesce(comment, '')) <= 1000);

create index if not exists orders_customer_created on public.orders(customer_id, created_at desc);
create index if not exists orders_created on public.orders(created_at);
create index if not exists orders_pending on public.orders(created_at) where status = 'Placed';
create index if not exists order_items_order on public.order_items(order_id);

create function public.place_canteen_order(p_request uuid, p_items jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  result public.orders;
  settings public.canteen_settings;
  local_time time;
  lines jsonb;
  total numeric;
  line_count integer;
  prices_changed boolean;
begin
  if public.canteen_role() is distinct from 'customer' or p_request is null then
    raise exception 'Sign in as a customer to place an order.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_request::text, 0));
  select * into result from public.orders where id = p_request and customer_id = auth.uid();
  if found then return to_jsonb(result); end if;

  if jsonb_typeof(p_items) is distinct from 'array' then raise exception 'Add items before placing an order.'; end if;
  if jsonb_array_length(p_items) not between 1 and 100 then raise exception 'Your cart must contain 1 to 100 different items.'; end if;
  if exists (select 1 from jsonb_to_recordset(p_items) as x(id uuid, quantity integer)
      where id is null or quantity is null or quantity not between 1 and 99) then
    raise exception 'Each item quantity must be between 1 and 99.';
  end if;
  select * into strict settings from public.canteen_settings where id;
  local_time := (clock_timestamp() at time zone 'Asia/Karachi')::time;
  if local_time < settings.opens_at or local_time >= settings.closes_at then
    raise exception 'The canteen accepts orders from % to % Pakistan time.', to_char(settings.opens_at, 'HH24:MI'), to_char(settings.closes_at, 'HH24:MI');
  end if;
  with locked_menu as materialized (
    select m.id, m.name, m.price, x.quantity, x.expected_price
    from jsonb_to_recordset(p_items) as x(id uuid, quantity integer, expected_price numeric)
    join public.menu_items m on m.id = x.id
    where m.is_available and m.archived_at is null and m.price > 0
    order by m.id for share of m
  )
  select jsonb_agg(to_jsonb(m)), sum(m.price * m.quantity), count(distinct m.id),
    bool_or(m.expected_price is not null and m.expected_price <> m.price)
    into lines, total, line_count, prices_changed from locked_menu m;
  if line_count <> jsonb_array_length(p_items) then
    raise exception 'An item is unavailable or duplicated. Review your cart.';
  end if;
  if prices_changed then
    raise exception using errcode = 'P0002', message = 'Menu prices changed. Review the updated total and try again.';
  end if;
  insert into public.orders(id, order_number, customer_id, total_amount, estimated_minutes)
    values (p_request, 'ORD-' || upper(replace(p_request::text, '-', '')), auth.uid(), total, settings.estimated_minutes)
    returning * into result;
  insert into public.order_items(order_id, menu_item_id, name, price, quantity)
    select result.id, x.id, x.name, x.price, x.quantity
    from jsonb_to_recordset(lines) as x(id uuid, name text, price numeric, quantity integer);
  return to_jsonb(result);
end;
$$;

create function public.advance_canteen_order(p_order uuid, p_status text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare result public.orders;
begin
  if coalesce(public.canteen_role(), '') not in ('staff', 'admin') then
    raise exception 'Only staff can update orders.';
  end if;
  update public.orders set status = p_status, updated_at = clock_timestamp(),
    paid_at = case when p_status = 'Delivered' then clock_timestamp() else paid_at end
  where id = p_order and (
    (status = 'Placed' and p_status in ('Accepted', 'Rejected') and clock_timestamp() < created_at + interval '5 minutes')
    or (status = 'Accepted' and p_status = 'Preparing')
    or (status = 'Preparing' and p_status = 'Ready')
    or (status = 'Ready' and p_status = 'Delivered')
  ) returning * into result;
  if not found then raise exception 'This order has already changed or passed its acceptance deadline.'; end if;
  return to_jsonb(result);
end;
$$;

create function canteen_private.expire_orders()
returns void language sql set search_path = '' as $$
  update public.orders set status = 'Rejected', updated_at = clock_timestamp(),
    rejection_reason = 'The canteen did not respond within five minutes.'
  where status = 'Placed' and created_at <= now() - interval '5 minutes';
$$;

do $$
declare target text;
begin
  foreach target in array array['orders','menu_items'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = target) then
      execute format('alter publication supabase_realtime add table public.%I', target);
    end if;
  end loop;
end;
$$;

revoke all on function public.set_canteen_role(uuid,text), public.place_canteen_order(uuid,jsonb),
  public.advance_canteen_order(uuid,text) from public, anon, authenticated;
grant execute on function public.set_canteen_role(uuid,text), public.place_canteen_order(uuid,jsonb),
  public.advance_canteen_order(uuid,text) to authenticated;
commit;
