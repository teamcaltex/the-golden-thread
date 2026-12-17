-- Run against a Golden Thread database after applying the migration.
-- Every fixture and change is rolled back.
begin;

insert into auth.users (id, email, email_confirmed_at, created_at, raw_user_meta_data)
values
  ('71000000-0000-4000-8000-000000000001', 'admin-fixture@example.invalid', now(), now(), '{}'),
  ('71000000-0000-4000-8000-000000000002', 'buyer-fixture@example.invalid', now(), now(), '{"display_name":"Buyer fixture"}'),
  ('71000000-0000-4000-8000-000000000003', 'other-fixture@example.invalid', now(), now(), '{}');

insert into public.store_admins (user_id) values ('71000000-0000-4000-8000-000000000001');

insert into public.products (id, sku, name, fabric, color, price_paise, stock_quantity, is_active)
values ('72000000-0000-4000-8000-000000000001', 'CHECK-RLS-1', 'Inventory fixture', 'Silk', 'Gold', 99000, 4, true);

insert into public.orders (id, customer_id, total_paise)
values ('73000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000002', 99000);

insert into public.order_items (order_id, product_id, sku, product_name, unit_price_paise, quantity)
values ('73000000-0000-4000-8000-000000000001', '72000000-0000-4000-8000-000000000001',
  'CHECK-RLS-1', 'Original sold item', 99000, 1);

set local role anon;
do $$
begin
  if not exists (select 1 from public.products where sku = 'CHECK-RLS-1') then
    raise exception 'Anonymous storefront cannot read a visible product';
  end if;
  begin
    perform id from public.profiles;
    raise exception 'Anonymous user can read customer data';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local role authenticated;
set local request.jwt.claim.sub = '71000000-0000-4000-8000-000000000002';
do $$
begin
  if public.is_store_admin() or not exists (
    select 1 from public.profiles where display_name = 'Buyer fixture'
  ) or exists (
    select 1 from public.profiles where email = 'other-fixture@example.invalid'
  ) then
    raise exception 'Buyer profile or admin membership access is wrong';
  end if;
  if not exists (
    select 1 from public.order_items where order_id = '73000000-0000-4000-8000-000000000001'
  ) then
    raise exception 'Buyer cannot see their own order items';
  end if;
  update public.orders set status = 'processing' where id = '73000000-0000-4000-8000-000000000001';
  if found then raise exception 'Buyer can change order status'; end if;
  begin
    perform public.adjust_inventory('72000000-0000-4000-8000-000000000001', 5);
    raise exception 'Buyer can adjust inventory';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.store_admins (user_id) values ('71000000-0000-4000-8000-000000000002');
    raise exception 'Buyer can grant themselves admin access';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.orders (customer_id, total_paise) values ('71000000-0000-4000-8000-000000000002', 1);
    raise exception 'Buyer can create an unverified order';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local request.jwt.claim.sub = '71000000-0000-4000-8000-000000000003';
do $$
begin
  if exists (select 1 from public.orders where id = '73000000-0000-4000-8000-000000000001') or
     exists (select 1 from public.order_items where order_id = '73000000-0000-4000-8000-000000000001') then
    raise exception 'Unrelated customer can read buyer order';
  end if;
end;
$$;

set local request.jwt.claim.sub = '71000000-0000-4000-8000-000000000001';
do $$
begin
  if not public.is_store_admin() or not exists (
    select 1 from public.profiles where email = 'buyer-fixture@example.invalid'
  ) then
    raise exception 'Administrator cannot access store customers';
  end if;
  if public.adjust_inventory('72000000-0000-4000-8000-000000000001', 3) <> 7 then
    raise exception 'Inventory adjustment returned the wrong quantity';
  end if;
  begin
    perform public.adjust_inventory('72000000-0000-4000-8000-000000000001', -8);
    raise exception 'Inventory can become negative';
  exception when check_violation then null;
  end;
  if (select stock_quantity from public.products where sku = 'CHECK-RLS-1') <> 7 then
    raise exception 'Inventory adjustment did not persist';
  end if;
  update public.products set is_active = false where sku = 'CHECK-RLS-1';
  if not found then raise exception 'Administrator could not archive product'; end if;
  update public.orders set status = 'processing' where id = '73000000-0000-4000-8000-000000000001';
  if not found then raise exception 'Administrator could not update order'; end if;
  begin
    update public.orders set status = 'delivered' where id = '73000000-0000-4000-8000-000000000001';
    raise exception 'Order bypassed a required status';
  exception when check_violation then null;
  end;
end;
$$;

set local role anon;
do $$
begin
  if exists (select 1 from public.products where sku = 'CHECK-RLS-1') then
    raise exception 'Archived product is public';
  end if;
end;
$$;

reset role;
delete from public.products where sku = 'CHECK-RLS-1';
do $$
begin
  if not exists (
    select 1 from public.order_items
    where order_id = '73000000-0000-4000-8000-000000000001'
      and product_id is null and product_name = 'Original sold item' and unit_price_paise = 99000
  ) then
    raise exception 'Deleting a product damaged its order history';
  end if;
end;
$$;

rollback;
select 'store access, inventory, status and history checks passed' as result;
