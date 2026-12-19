-- Spark: contas, planos e comunidade no Supabase.
-- Rodar uma vez no projeto (SQL Editor do painel, ou pelo MCP do Supabase). Pode rodar de novo: é idempotente.
--
-- Quem é quem:
--   auth.users            contas (e-mail e senha, Google), cuidadas pelo Supabase Auth
--   public.perfis         nome, avatar e idioma de cada conta (a pessoa edita o próprio)
--   public.assinaturas    plano de cada conta; só as funções de pagamento (chave de serviço) escrevem aqui
--   public.posts          comunidade: só quem tem plano ativo lê e publica
--   public.eventos_pagamento avisos do Stripe e do Mercado Pago já processados (para não processar duas vezes)
--   public.equipe         quem é da equipe do Spark (vê o CRM)
--   public.crm_contatos   CRM interno: um contato por conta, mais os avulsos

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

-- ========== CRM interno e boas-vindas (0.24) ==========
--   public.equipe          quem é da equipe do Spark (vê e edita o CRM). Só entra pelo SQL Editor:
--                          insert into public.equipe (conta) select id from auth.users where email = 'seu@email';
--   public.crm_contatos    um contato por conta (entra sozinho quando a conta é criada) e contatos avulsos da equipe
--   public.crm_lista()     a lista da tela crm.html, com a etapa calculada na hora: lead, cadastrou, confirmou, pro

-- ---------- equipe ----------
create table if not exists public.equipe (
  conta uuid primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);
alter table public.equipe enable row level security;
revoke all on public.equipe from anon, authenticated;
grant select on public.equipe to authenticated;
drop policy if exists "equipe: ver a si mesmo" on public.equipe;
create policy "equipe: ver a si mesmo" on public.equipe for select to authenticated
  using ((select auth.uid()) = conta);
-- Sem política de escrita: ninguém se coloca na equipe pelo navegador.

-- Quem está logado é da equipe? (lê a tabela por conta própria, sem depender da RLS dela)
create or replace function privado.da_equipe() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.equipe e where e.conta = (select auth.uid()))
$$;
grant usage on schema privado to authenticated;
revoke execute on function privado.da_equipe() from public, anon;
grant execute on function privado.da_equipe() to authenticated;

-- ---------- contatos ----------
create table if not exists public.crm_contatos (
  id uuid primary key default gen_random_uuid(),
  conta uuid unique references auth.users (id) on delete set null,  -- vazio: contato avulso (ou conta apagada)
  email text not null default '' check (char_length(email) <= 320),
  nome text not null default '' check (char_length(nome) <= 120),
  telefone text not null default '' check (char_length(telefone) <= 40),
  origem text not null default '' check (char_length(origem) <= 40),  -- email, google, github... ou manual
  etiquetas text[] not null default '{}' check (cardinality(etiquetas) <= 20),
  notas text not null default '' check (char_length(notas) <= 5000),
  boas_vindas_em timestamptz,  -- quando o e-mail de boas-vindas saiu (vazio: ainda não)
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists crm_contatos_criado_em on public.crm_contatos (criado_em desc);
create index if not exists crm_contatos_email on public.crm_contatos (lower(email));
alter table public.crm_contatos enable row level security;
revoke all on public.crm_contatos from anon, authenticated;
grant select, delete on public.crm_contatos to authenticated;
grant insert (email, nome, telefone, origem, etiquetas, notas) on public.crm_contatos to authenticated;
grant update (nome, telefone, etiquetas, notas) on public.crm_contatos to authenticated;
drop policy if exists "crm: equipe lê" on public.crm_contatos;
create policy "crm: equipe lê" on public.crm_contatos for select to authenticated
  using ((select privado.da_equipe()));
drop policy if exists "crm: equipe cria avulsos" on public.crm_contatos;
create policy "crm: equipe cria avulsos" on public.crm_contatos for insert to authenticated
  with check ((select privado.da_equipe()) and conta is null);
drop policy if exists "crm: equipe edita" on public.crm_contatos;
create policy "crm: equipe edita" on public.crm_contatos for update to authenticated
  using ((select privado.da_equipe())) with check ((select privado.da_equipe()));
-- Só os avulsos podem ser apagados: o contato de uma conta fica enquanto a conta existir.
drop policy if exists "crm: equipe apaga avulsos" on public.crm_contatos;
create policy "crm: equipe apaga avulsos" on public.crm_contatos for delete to authenticated
  using ((select privado.da_equipe()) and conta is null);

create or replace function privado.crm_tocar() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end $$;
revoke execute on function privado.crm_tocar() from public, anon;
grant execute on function privado.crm_tocar() to authenticated;
drop trigger if exists crm_antes_de_mudar on public.crm_contatos;
create trigger crm_antes_de_mudar before update on public.crm_contatos
  for each row execute function privado.crm_tocar();

-- ---------- conta nova (ou e-mail trocado): o contato acompanha ----------
-- Um erro aqui nunca impede a pessoa de criar a conta: vira só um aviso no log do banco.
create or replace function privado.crm_conta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    if tg_op = 'INSERT' then
      -- Já era um contato avulso com esse e-mail: liga à conta em vez de duplicar.
      update public.crm_contatos c set conta = new.id
        where c.id = (select x.id from public.crm_contatos x
                      where x.conta is null and new.email is not null and lower(x.email) = lower(new.email)
                      order by x.criado_em limit 1);
      if not found then
        insert into public.crm_contatos (conta, email, nome, origem, criado_em)
        values (
          new.id,
          left(coalesce(new.email, ''), 320),
          left(coalesce(new.raw_user_meta_data ->> 'nome', new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120),
          left(coalesce(new.raw_app_meta_data ->> 'provider', 'email'), 40),
          coalesce(new.created_at, now())
        )
        on conflict (conta) do nothing;
      end if;
    elsif new.email is distinct from old.email then
      update public.crm_contatos c set email = left(coalesce(new.email, ''), 320) where c.conta = new.id;
    end if;
  exception when others then
    raise warning 'crm: contato da conta % não foi gravado (%)', new.id, sqlerrm;
  end;
  return new;
end $$;
revoke execute on function privado.crm_conta() from public, anon, authenticated;
drop trigger if exists crm_ao_criar_conta on auth.users;
create trigger crm_ao_criar_conta after insert on auth.users
  for each row execute function privado.crm_conta();
drop trigger if exists crm_ao_mudar_email on auth.users;
create trigger crm_ao_mudar_email after update of email on auth.users
  for each row execute function privado.crm_conta();

-- Contas que já existiam entram no CRM agora.
insert into public.crm_contatos (conta, email, nome, origem, criado_em)
select u.id, left(coalesce(u.email, ''), 320),
       left(coalesce(nullif(p.nome, ''), u.raw_user_meta_data ->> 'nome', u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''), 120),
       left(coalesce(u.raw_app_meta_data ->> 'provider', 'email'), 40), u.created_at
from auth.users u left join public.perfis p on p.id = u.id
on conflict (conta) do nothing;

-- ---------- a lista da tela do CRM (só a equipe recebe linhas) ----------
create or replace function public.crm_lista()
returns table (
  id uuid, conta uuid, email text, nome text, telefone text, origem text, etiquetas text[], notas text,
  etapa text, plano text, ativo_ate timestamptz, confirmado_em timestamptz, ultimo_acesso timestamptz,
  boas_vindas_em timestamptz, idioma text, criado_em timestamptz
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.conta, coalesce(u.email, c.email), coalesce(nullif(p.nome, ''), c.nome), c.telefone, c.origem, c.etiquetas, c.notas,
         case when u.id is null then 'lead'
              when a.plano = 'vitalicio' or (a.plano in ('mensal', 'anual') and a.ativo_ate > now()) then 'pro'
              when u.email_confirmed_at is not null then 'confirmou'
              else 'cadastrou' end,
         coalesce(a.plano, ''), a.ativo_ate, u.email_confirmed_at, u.last_sign_in_at, c.boas_vindas_em,
         coalesce(p.idioma, ''), c.criado_em
  from public.crm_contatos c
  left join auth.users u on u.id = c.conta
  left join public.perfis p on p.id = c.conta
  left join public.assinaturas a on a.conta = c.conta
  where privado.da_equipe()
  order by c.criado_em desc
$$;
revoke execute on function public.crm_lista() from public, anon;
grant execute on function public.crm_lista() to authenticated;

-- O agente na nuvem e o conector do Claude ficam num arquivo à parte: rode também migracao-0.25-agente.sql (veja AGENTE.md).
