-- Spark: contas, planos e comunidade no Supabase.
-- Rodar uma vez no projeto (SQL Editor do painel, ou pelo MCP do Supabase). Pode rodar de novo: é idempotente.
--
-- Quem é quem:
--   auth.users            contas (e-mail e senha, Google), cuidadas pelo Supabase Auth
--   public.perfis         nome, avatar e idioma de cada conta (a pessoa edita o próprio)
--   public.assinaturas    plano de cada conta; só as funções de pagamento (chave de serviço) escrevem aqui
--   public.posts          comunidade: só quem tem plano ativo lê e publica
--   public.eventos_pagamento avisos do Stripe e do Mercado Pago já processados (para não processar duas vezes)

create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;
grant usage on schema privado to supabase_auth_admin;  -- o gatilho de conta nova roda pelo Auth

-- ---------- perfis ----------
create table if not exists public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null default '' check (char_length(nome) <= 60),
  avatar text not null default '' check (char_length(avatar) <= 40),
  idioma text not null default 'pt' check (char_length(idioma) <= 8),
  criado_em timestamptz not null default now()
);
alter table public.perfis enable row level security;
revoke all on public.perfis from anon, authenticated;
grant select on public.perfis to authenticated;
grant update (nome, avatar, idioma) on public.perfis to authenticated;
drop policy if exists "perfis: ler o próprio" on public.perfis;
create policy "perfis: ler o próprio" on public.perfis for select to authenticated
  using ((select auth.uid()) = id);
drop policy if exists "perfis: editar o próprio" on public.perfis;
create policy "perfis: editar o próprio" on public.perfis for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- ---------- assinaturas ----------
create table if not exists public.assinaturas (
  conta uuid primary key references auth.users (id) on delete cascade,
  plano text not null default '' check (plano in ('', 'mensal', 'anual', 'vitalicio')),
  ativo_ate timestamptz,                 -- vitalício: fica vazio (para sempre)
  cliente_stripe text unique,            -- id do cliente no Stripe (cus_...)
  origem text not null default '' check (origem in ('', 'stripe', 'mercadopago')),  -- onde foi pago o plano atual
  atualizado_em timestamptz not null default now()
);
alter table public.assinaturas add column if not exists origem text not null default '';
alter table public.assinaturas enable row level security;
revoke all on public.assinaturas from anon, authenticated;
grant select on public.assinaturas to authenticated;
drop policy if exists "assinaturas: ler a própria" on public.assinaturas;
create policy "assinaturas: ler a própria" on public.assinaturas for select to authenticated
  using ((select auth.uid()) = conta);
-- Sem política de escrita: só a chave de serviço (funções de pagamento) muda o plano.

-- ---------- conta nova: cria o perfil e a linha de assinatura ----------
-- O nome e o idioma vêm do cadastro (dados do usuário): servem só para exibir, nunca para autorizar.
create or replace function privado.criar_conta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfis (id, nome, idioma)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'nome', new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 60),
    left(coalesce(new.raw_user_meta_data ->> 'idioma', 'pt'), 8)
  )
  on conflict (id) do nothing;
  insert into public.assinaturas (conta) values (new.id) on conflict (conta) do nothing;
  return new;
end $$;
revoke execute on function privado.criar_conta() from public, anon, authenticated;
drop trigger if exists ao_criar_conta on auth.users;
create trigger ao_criar_conta after insert on auth.users
  for each row execute function privado.criar_conta();

-- ---------- comunidade ----------
create table if not exists public.posts (
  id bigint generated always as identity primary key,
  autor uuid not null default auth.uid() references auth.users (id) on delete cascade,
  autor_nome text not null default '' check (char_length(autor_nome) <= 60),
  texto text not null check (char_length(texto) between 2 and 1000),
  criado_em timestamptz not null default now()
);
create index if not exists posts_criado_em on public.posts (criado_em desc);
create index if not exists posts_autor_criado_em on public.posts (autor, criado_em desc);
alter table public.posts enable row level security;
revoke all on public.posts from anon, authenticated;
grant select, delete on public.posts to authenticated;
grant insert (texto) on public.posts to authenticated;

-- Plano ativo de quem está logado (lê só a própria assinatura, pela política acima).
drop policy if exists "posts: ler com plano" on public.posts;
create policy "posts: ler com plano" on public.posts for select to authenticated
  using (exists (
    select 1 from public.assinaturas a
    where a.conta = (select auth.uid()) and (a.plano = 'vitalicio' or (a.plano in ('mensal', 'anual') and a.ativo_ate > now()))
  ));
drop policy if exists "posts: publicar com plano" on public.posts;
create policy "posts: publicar com plano" on public.posts for insert to authenticated
  with check (
    autor = (select auth.uid())
    and exists (
      select 1 from public.assinaturas a
      where a.conta = (select auth.uid()) and (a.plano = 'vitalicio' or (a.plano in ('mensal', 'anual') and a.ativo_ate > now()))
    )
  );
drop policy if exists "posts: apagar o próprio" on public.posts;
create policy "posts: apagar o próprio" on public.posts for delete to authenticated
  using (autor = (select auth.uid()));

-- Antes de gravar um post: autor = quem está logado, nome vem do perfil, no máximo 10 posts por hora.
create or replace function privado.preparar_post() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.autor := auth.uid();
  new.autor_nome := coalesce((select p.nome from public.perfis p where p.id = auth.uid()), '');
  new.texto := btrim(new.texto);
  if (select count(*) from public.posts p where p.autor = auth.uid() and p.criado_em > now() - interval '1 hour') >= 10 then
    raise exception 'devagar: no máximo 10 posts por hora' using errcode = 'P0001';
  end if;
  return new;
end $$;
grant usage on schema privado to authenticated;
revoke execute on function privado.preparar_post() from public, anon;
grant execute on function privado.preparar_post() to authenticated;
drop trigger if exists antes_de_postar on public.posts;
create trigger antes_de_postar before insert on public.posts
  for each row execute function privado.preparar_post();

-- ---------- avisos de pagamento já processados (Stripe e Mercado Pago) ----------
create table if not exists public.eventos_pagamento (
  id text primary key,
  recebido_em timestamptz not null default now()
);
alter table public.eventos_pagamento enable row level security;
revoke all on public.eventos_pagamento from anon, authenticated;
-- Sem políticas: só a chave de serviço usa.
