-- Vizor Hub: estrutura inicial Supabase. Execute no SQL Editor do projeto.
create table if not exists public.vizor_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text not null default '',
  role text not null default 'pending' check (role in ('pending','diretor','head','designer','parceiro')),
  person text not null default '',
  active boolean not null default false,
  owner boolean not null default false,
  clients text[] not null default '{}',
  created_at timestamptz not null default now()
);

create or replace function public.vizor_on_signup()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.vizor_profiles (id, name, email, role, active, owner)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), coalesce(new.email, ''), 'pending', false, false)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists vizor_auth_user_created on auth.users;
create trigger vizor_auth_user_created after insert on auth.users
for each row execute procedure public.vizor_on_signup();

create table if not exists public.vizor_documents (
  path text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists vizor_documents_path_prefix on public.vizor_documents (path text_pattern_ops);

create or replace function public.vizor_current_profile()
returns public.vizor_profiles language sql stable security definer set search_path = public
as $$ select * from public.vizor_profiles where id = auth.uid() limit 1 $$;

create or replace function public.vizor_is_owner()
returns boolean language sql stable security definer set search_path = public
as $$ select coalesce((select owner and active from public.vizor_profiles where id = auth.uid()), false) $$;

create or replace function public.vizor_can_access_client(cid text)
returns boolean language sql stable security definer set search_path = public
as $$
  select coalesce((select owner or (active and role = 'head') or (active and cid = any(clients)) from public.vizor_profiles where id = auth.uid()), false)
  or exists (
    select 1 from public.vizor_documents d
    join public.vizor_profiles p on p.id = auth.uid()
    where d.path = 'clientes/' || cid and p.active and p.role = 'designer'
      and coalesce(d.data #>> '{resp,social}', '') = p.person
  );
$$;

create or replace function public.vizor_doc_client_id(doc_path text)
returns text language sql immutable
as $$
  select case when doc_path like 'acoes/%' then regexp_replace(split_part(doc_path, '/', 2), '_[0-9]{4}-[0-9]{2}$', '') else split_part(doc_path, '/', 2) end
$$;

alter table public.vizor_profiles enable row level security;
alter table public.vizor_documents enable row level security;

drop policy if exists "profiles read self or owner" on public.vizor_profiles;
create policy "profiles read self or owner" on public.vizor_profiles for select to authenticated
using (id = auth.uid() or public.vizor_is_owner());
drop policy if exists "owner manages profiles" on public.vizor_profiles;
create policy "owner manages profiles" on public.vizor_profiles for all to authenticated
using (public.vizor_is_owner()) with check (public.vizor_is_owner());

-- Leituras limitadas por perfil e por cliente. O Diretor tem acesso total.
drop policy if exists "read permitted vizor docs" on public.vizor_documents;
create policy "read permitted vizor docs" on public.vizor_documents for select to authenticated
using (
  public.vizor_is_owner()
  or (select active from public.vizor_profiles where id = auth.uid()) and (
    path = 'acessos/' || auth.uid()::text
    or path = 'auditoria/' || auth.uid()::text
    or path like 'clientes/%' and public.vizor_can_access_client(public.vizor_doc_client_id(path))
    or path like 'acoes/%' and public.vizor_can_access_client(public.vizor_doc_client_id(path))
    or path like 'config/%'
    or path like 'alertas/%'
  )
);

-- Escritas: operação por usuários ativos com acesso ao cliente; CRM/config/acessos só Diretor;
-- auditoria própria para cada usuário. O Diretor pode tudo.
drop policy if exists "write permitted vizor docs" on public.vizor_documents;
create policy "write permitted vizor docs" on public.vizor_documents for all to authenticated
using (
  public.vizor_is_owner()
  or (select active from public.vizor_profiles where id = auth.uid()) and (
    path like 'acoes/%' and public.vizor_can_access_client(public.vizor_doc_client_id(path))
    or path like 'clientes/%' and (select role = 'head' from public.vizor_profiles where id = auth.uid()) and public.vizor_can_access_client(public.vizor_doc_client_id(path))
    or path = 'auditoria/' || auth.uid()::text
  )
)
with check (
  public.vizor_is_owner()
  or (select active from public.vizor_profiles where id = auth.uid()) and (
    path like 'acoes/%' and public.vizor_can_access_client(public.vizor_doc_client_id(path))
    or path like 'clientes/%' and (select role = 'head' from public.vizor_profiles where id = auth.uid()) and public.vizor_can_access_client(public.vizor_doc_client_id(path))
    or path = 'auditoria/' || auth.uid()::text
  )
);

grant select on public.vizor_profiles to authenticated;
grant select, insert, update, delete on public.vizor_documents to authenticated;
grant select, update on public.vizor_profiles to authenticated;

-- Depois de criar sua conta pelo Supabase Auth, promova-a a Diretor:
-- update public.vizor_profiles set name = 'Kaique', role = 'diretor', person = 'Kaique', active = true, owner = true
-- where email = 'SEU_EMAIL';

-- Habilite atualizações em tempo real para a tabela usada pelo adaptador.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'vizor_documents') then
    alter publication supabase_realtime add table public.vizor_documents;
  end if;
end $$;
