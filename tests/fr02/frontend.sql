-- Local fixtures for the real register, login, and dashboard screens.
begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  role text not null default 'customer',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
grant select on public.profiles to authenticated;
drop policy if exists read_own_profile on public.profiles;
create policy read_own_profile on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create or replace function public.handle_new_demo_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'Local customer'),
    new.raw_user_meta_data->>'phone'
  );
  return new;
end;
$$;
revoke all on function public.handle_new_demo_user() from public, anon, authenticated;

create or replace trigger create_demo_profile after insert on auth.users
  for each row execute function public.handle_new_demo_user();

insert into public.profiles (id, full_name, phone)
select id,
  coalesce(nullif(trim(raw_user_meta_data->>'full_name'), ''), 'Local customer'),
  raw_user_meta_data->>'phone'
from auth.users on conflict (id) do nothing;

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price numeric(10,2) not null,
  category text not null,
  is_available boolean not null default true,
  archived_at timestamptz
);
alter table public.menu_items enable row level security;
grant select on public.menu_items to authenticated;
drop policy if exists read_demo_menu on public.menu_items;
create policy read_demo_menu on public.menu_items for select to authenticated
  using (is_available and archived_at is null);

insert into public.menu_items (id, name, description, price, category) values
  ('bf7ee042-efe1-4660-9555-3c4da90d9900', 'Chicken Burger', 'Crispy fried chicken with lettuce and mayo', 250, 'Main Course'),
  ('bf7ee042-efe1-4660-9555-3c4da90d9901', 'Cold Drink', 'Chilled soft drink', 80, 'Drinks'),
  ('bf7ee042-efe1-4660-9555-3c4da90d9902', 'Chocolate Brownie', 'Rich dark chocolate brownie', 180, 'Desserts')
on conflict (id) do nothing;

commit;
