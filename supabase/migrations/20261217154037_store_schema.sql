create schema store_private;
revoke all on schema store_private from public, anon, authenticated;

create table public.store_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null default '' check (char_length(display_name) <= 100),
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique check (sku ~ '^[A-Z0-9][A-Z0-9_-]{0,39}$'),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 4000),
  fabric text not null check (fabric in ('Silk', 'Tissue', 'Georgette', 'Crepe', 'Other')),
  color text not null check (char_length(btrim(color)) between 1 and 80),
  collection text check (collection in ('Festive', 'Wedding', 'Pastels', 'Evening')),
  price_paise integer not null check (price_paise between 1 and 100000000),
  stock_quantity integer not null default 0 check (stock_quantity between 0 and 1000000),
  image_url text check (char_length(image_url) <= 2048 and image_url ~ '^https://[^[:space:]]+$'),
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references auth.users (id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'shipped', 'delivered', 'cancelled')),
  total_paise bigint not null check (total_paise >= 0),
  created_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  product_id uuid references public.products (id) on delete set null,
  sku text not null,
  product_name text not null,
  unit_price_paise integer not null check (unit_price_paise > 0),
  quantity integer not null check (quantity > 0)
);

create index orders_customer_created_idx on public.orders (customer_id, created_at desc);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);
create index products_active_created_idx on public.products (created_at desc) where is_active;

alter table public.store_admins enable row level security;
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

revoke all on public.store_admins, public.profiles, public.products, public.orders,
  public.order_items from public, anon, authenticated;
grant select on public.store_admins to authenticated;
grant select, update (display_name) on public.profiles to authenticated;
grant select on public.products to anon, authenticated;
grant insert (sku, name, description, fabric, color, collection, price_paise,
  stock_quantity, image_url, is_active) on public.products to authenticated;
grant update (sku, name, description, fabric, color, collection, price_paise,
  stock_quantity, image_url, is_active) on public.products to authenticated;
grant select on public.orders, public.order_items to authenticated;
grant update (status) on public.orders to authenticated;

create policy "Read own admin membership" on public.store_admins
  for select to authenticated using (user_id = (select auth.uid()));

create function public.is_store_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.store_admins where user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_store_admin() from public, anon, authenticated;
grant execute on function public.is_store_admin() to authenticated;

create policy "Read own profile or administer profiles" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_store_admin()));
create policy "Update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Browse active products" on public.products
  for select to anon, authenticated using (is_active);
create policy "Read all products as admin" on public.products
  for select to authenticated using ((select public.is_store_admin()));
create policy "Add products as admin" on public.products
  for insert to authenticated with check ((select public.is_store_admin()));
create policy "Edit products as admin" on public.products
  for update to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));

create policy "Read own or administer orders" on public.orders
  for select to authenticated
  using (customer_id = (select auth.uid()) or (select public.is_store_admin()));
create policy "Manage orders as admin" on public.orders
  for update to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));
create policy "Read items on accessible orders" on public.order_items
  for select to authenticated using (
    exists (select 1 from public.orders where id = order_items.order_id)
  );

-- The Auth hook writes confirmed accounts into the customer directory.
-- It is private and cannot be invoked by Data API roles.
create function store_private.sync_confirmed_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is not null and new.email_confirmed_at is not null then
    insert into public.profiles (id, email, display_name, created_at)
    values (
      new.id, new.email,
      left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 100),
      new.created_at
    )
    on conflict (id) do update set email = excluded.email;
  end if;
  return new;
end;
$$;
revoke all on function store_private.sync_confirmed_profile() from public, anon, authenticated;

create trigger sync_confirmed_store_profile
  after insert or update of email, email_confirmed_at on auth.users
  for each row execute function store_private.sync_confirmed_profile();

insert into public.profiles (id, email, display_name, created_at)
select id, email, left(coalesce(raw_user_meta_data ->> 'display_name', ''), 100), created_at
from auth.users
where email is not null and email_confirmed_at is not null
on conflict (id) do nothing;

create function store_private.check_order_status()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.status = old.status
    or (old.status = 'pending' and new.status in ('processing', 'cancelled'))
    or (old.status = 'processing' and new.status in ('shipped', 'cancelled'))
    or (old.status = 'shipped' and new.status = 'delivered') then
    return new;
  end if;
  raise check_violation using message = 'Invalid order status change';
end;
$$;
revoke all on function store_private.check_order_status() from public, anon, authenticated;
create trigger check_store_order_status
  before update of status on public.orders
  for each row execute function store_private.check_order_status();

create function public.adjust_inventory(product_id uuid, quantity_change integer)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_quantity integer;
begin
  if not public.is_store_admin() then
    raise insufficient_privilege using message = 'Store administrator access required';
  end if;
  if quantity_change is null or quantity_change = 0
    or quantity_change not between -1000000 and 1000000 then
    raise check_violation using message = 'Invalid quantity change';
  end if;

  update public.products
  set stock_quantity = stock_quantity + quantity_change
  where id = product_id and stock_quantity + quantity_change between 0 and 1000000
  returning stock_quantity into new_quantity;

  if not found then
    raise check_violation using message = 'Product missing or stock quantity would be out of range';
  end if;
  return new_quantity;
end;
$$;
revoke all on function public.adjust_inventory(uuid, integer) from public, anon, authenticated;
grant execute on function public.adjust_inventory(uuid, integer) to authenticated;
