drop policy "Browse active products" on public.products;

create policy "Browse active products as a guest" on public.products
  for select to anon using (is_active);

alter policy "Read all products as admin" on public.products
  using (is_active or (select public.is_store_admin()));

alter policy "Read all products as admin" on public.products
  rename to "Browse active products or administer products";

-- The hosted automatic-RLS option installs this event-trigger function in public.
-- Event triggers run as configured without API roles being able to execute it directly.
do $$
begin
  if exists (
    select 1 from pg_proc
    where oid = to_regprocedure('public.rls_auto_enable()')
      and prorettype = 'event_trigger'::regtype
  ) then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end;
$$;
