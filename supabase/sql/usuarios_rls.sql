begin;

alter table public.usuarios enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.usuarios
    where id = auth.uid()
      and rol = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

drop policy if exists "usuarios_select_self_or_admin" on public.usuarios;
create policy "usuarios_select_self_or_admin"
on public.usuarios
for select
to authenticated
using (
  auth.uid() = id
  or public.is_admin()
);

drop policy if exists "usuarios_insert_self_or_admin" on public.usuarios;
create policy "usuarios_insert_self_or_admin"
on public.usuarios
for insert
to authenticated
with check (
  auth.uid() = id
  or public.is_admin()
);

drop policy if exists "usuarios_update_admin_only" on public.usuarios;
create policy "usuarios_update_admin_only"
on public.usuarios
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "usuarios_delete_admin_only" on public.usuarios;
create policy "usuarios_delete_admin_only"
on public.usuarios
for delete
to authenticated
using (public.is_admin());

commit;
