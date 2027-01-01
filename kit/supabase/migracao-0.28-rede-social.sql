-- Spark 0.28: a rede social dos clientes — perfil da comunidade, curtidas e comentários no feed.
-- Rode uma vez no SQL Editor do Supabase (pode rodar de novo: é idempotente). Precisa do esquema até a 0.25.
--
--   public.perfis_comunidade  o perfil que a pessoa escolhe mostrar na comunidade (opt-in; começa escondido)
--   public.curtidas           curtidas dos posts (uma por pessoa por post)
--   public.comentarios        comentários dos posts
--
-- As regras são as mesmas do resto do Spark:
--   - RLS em toda tabela; nada é exposto sem a pessoa escolher (o perfil só aparece com publico = true).
--   - Toda função com set search_path = '' e acesso escopado por auth.uid().
--   - A política restritiva "só pelo site" barra o aplicativo conectado (o Claude) de ler ou escrever aqui.
--   - A comunidade é só para quem tem plano ativo (privado.assinante()), como os posts já eram.

-- quem está logado tem plano ativo? (e é a sessão do site, não um aplicativo conectado)
create or replace function privado.assinante() returns boolean
language sql stable security definer set search_path = '' as $$
  select (auth.jwt() ->> 'client_id') is null
     and exists (
       select 1 from public.assinaturas a
       where a.conta = (select auth.uid())
         and (a.plano = 'vitalicio' or (a.plano in ('mensal', 'anual') and a.ativo_ate > now()))
     )
$$;
revoke execute on function privado.assinante() from public, anon;
grant usage on schema privado to authenticated;
grant execute on function privado.assinante() to authenticated;

-- ---------- perfil da comunidade (opt-in; não mexe na tabela perfis, que é a conta) ----------
create table if not exists public.perfis_comunidade (
  conta uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  apelido text not null default '' check (char_length(apelido) <= 40),
  bio text not null default '' check (char_length(bio) <= 280),
  negocio text not null default '' check (char_length(negocio) <= 80),
  cidade text not null default '' check (char_length(cidade) <= 60),
  site text not null default '' check (char_length(site) <= 200),
  instagram text not null default '' check (char_length(instagram) <= 80),
  whatsapp text not null default '' check (char_length(whatsapp) <= 40),
  foto text not null default '' check (char_length(foto) <= 400),
  publico boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.perfis_comunidade enable row level security;
revoke all on public.perfis_comunidade from anon, authenticated;
grant select, delete on public.perfis_comunidade to authenticated;
grant insert (conta, apelido, bio, negocio, cidade, site, instagram, whatsapp, foto, publico),
      update (apelido, bio, negocio, cidade, site, instagram, whatsapp, foto, publico)
  on public.perfis_comunidade to authenticated;

drop policy if exists "só pelo site" on public.perfis_comunidade;
create policy "só pelo site" on public.perfis_comunidade as restrictive for all to authenticated
  using ((select privado.sessao_do_site())) with check ((select privado.sessao_do_site()));
-- Ler: o próprio perfil sempre; o dos outros só se publico e quem lê tem plano.
drop policy if exists "perfil-com: ver público ou o próprio" on public.perfis_comunidade;
create policy "perfil-com: ver público ou o próprio" on public.perfis_comunidade for select to authenticated
  using ((select auth.uid()) = conta or (publico and (select privado.assinante())));
-- Criar: só o próprio, e só com plano ativo.
drop policy if exists "perfil-com: criar o próprio" on public.perfis_comunidade;
create policy "perfil-com: criar o próprio" on public.perfis_comunidade for insert to authenticated
  with check ((select auth.uid()) = conta and (select privado.assinante()));
drop policy if exists "perfil-com: editar o próprio" on public.perfis_comunidade;
create policy "perfil-com: editar o próprio" on public.perfis_comunidade for update to authenticated
  using ((select auth.uid()) = conta) with check ((select auth.uid()) = conta);
drop policy if exists "perfil-com: apagar o próprio" on public.perfis_comunidade;
create policy "perfil-com: apagar o próprio" on public.perfis_comunidade for delete to authenticated
  using ((select auth.uid()) = conta);

-- atualizado_em sobe sozinho (reaproveita o gatilho genérico da 0.25).
drop trigger if exists perfis_comunidade_tocar on public.perfis_comunidade;
create trigger perfis_comunidade_tocar before update on public.perfis_comunidade
  for each row execute function privado.agente_tocar();

-- ---------- curtidas ----------
create table if not exists public.curtidas (
  post bigint not null references public.posts (id) on delete cascade,
  conta uuid not null default auth.uid() references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (post, conta)
);
create index if not exists curtidas_post on public.curtidas (post);
alter table public.curtidas enable row level security;
revoke all on public.curtidas from anon, authenticated;
grant select, delete on public.curtidas to authenticated;
grant insert (post) on public.curtidas to authenticated;

drop policy if exists "só pelo site" on public.curtidas;
create policy "só pelo site" on public.curtidas as restrictive for all to authenticated
  using ((select privado.sessao_do_site())) with check ((select privado.sessao_do_site()));
drop policy if exists "curtidas: ler com plano" on public.curtidas;
create policy "curtidas: ler com plano" on public.curtidas for select to authenticated
  using ((select privado.assinante()));
drop policy if exists "curtidas: curtir com plano" on public.curtidas;
create policy "curtidas: curtir com plano" on public.curtidas for insert to authenticated
  with check (conta = (select auth.uid()) and (select privado.assinante()));
drop policy if exists "curtidas: descurtir o próprio" on public.curtidas;
create policy "curtidas: descurtir o próprio" on public.curtidas for delete to authenticated
  using (conta = (select auth.uid()));

-- ---------- comentários ----------
create table if not exists public.comentarios (
  id bigint generated always as identity primary key,
  post bigint not null references public.posts (id) on delete cascade,
  autor uuid not null default auth.uid() references auth.users (id) on delete cascade,
  autor_nome text not null default '' check (char_length(autor_nome) <= 60),
  texto text not null check (char_length(texto) between 1 and 500),
  criado_em timestamptz not null default now()
);
create index if not exists comentarios_post on public.comentarios (post, criado_em);
create index if not exists comentarios_autor on public.comentarios (autor, criado_em desc);
alter table public.comentarios enable row level security;
revoke all on public.comentarios from anon, authenticated;
grant select, delete on public.comentarios to authenticated;
grant insert (post, texto) on public.comentarios to authenticated;

drop policy if exists "só pelo site" on public.comentarios;
create policy "só pelo site" on public.comentarios as restrictive for all to authenticated
  using ((select privado.sessao_do_site())) with check ((select privado.sessao_do_site()));
drop policy if exists "comentarios: ler com plano" on public.comentarios;
create policy "comentarios: ler com plano" on public.comentarios for select to authenticated
  using ((select privado.assinante()));
drop policy if exists "comentarios: comentar com plano" on public.comentarios;
create policy "comentarios: comentar com plano" on public.comentarios for insert to authenticated
  with check (autor = (select auth.uid()) and (select privado.assinante()));
-- Apagar: o próprio comentário, ou a equipe do Spark (moderação).
drop policy if exists "comentarios: apagar o próprio ou moderar" on public.comentarios;
create policy "comentarios: apagar o próprio ou moderar" on public.comentarios for delete to authenticated
  using (autor = (select auth.uid()) or (select privado.da_equipe()));

-- Antes de gravar um comentário: autor = quem está logado, nome vem do perfil, no máximo 30 por hora.
create or replace function privado.preparar_comentario() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.autor := (select auth.uid());
  new.autor_nome := coalesce(
    nullif((select pc.apelido from public.perfis_comunidade pc where pc.conta = new.autor), ''),
    (select p.nome from public.perfis p where p.id = new.autor), '');
  new.texto := btrim(new.texto);
  if (select count(*) from public.comentarios c where c.autor = new.autor and c.criado_em > now() - interval '1 hour') >= 30 then
    raise exception 'devagar: no máximo 30 comentários por hora' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function privado.preparar_comentario() from public, anon;
grant execute on function privado.preparar_comentario() to authenticated;
drop trigger if exists antes_de_comentar on public.comentarios;
create trigger antes_de_comentar before insert on public.comentarios
  for each row execute function privado.preparar_comentario();

-- ---------- moderação dos posts: a equipe também pode apagar (soma à política de apagar o próprio) ----------
drop policy if exists "posts: equipe modera" on public.posts;
create policy "posts: equipe modera" on public.posts for delete to authenticated
  using ((select privado.da_equipe()));

-- ---------- leitura do feed, dos comentários e dos perfis (uma chamada por tela) ----------
-- Tudo security invoker: a RLS acima decide o que cada pessoa enxerga; o conector recebe vazio.

-- O feed: posts com nome e foto do autor (quando o perfil é público), contagem de curtidas e comentários,
-- e se EU já curti. p_de filtra por um autor (os posts de uma pessoa); p_antes pagina para trás.
create or replace function public.comunidade_feed(p_limite integer default 50, p_antes timestamptz default null, p_de uuid default null)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(linha order by criado_em desc), '[]'::jsonb) from (
    select p.criado_em,
      jsonb_build_object(
        'id', p.id,
        'autor', p.autor,
        'nome', coalesce(nullif(pc.apelido, ''), nullif(p.autor_nome, ''), ''),
        'foto', coalesce(pc.foto, ''),
        'perfil', (pc.conta is not null),
        'texto', p.texto,
        'criado_em', p.criado_em,
        'curtidas', (select count(*) from public.curtidas c where c.post = p.id),
        'eu_curti', exists (select 1 from public.curtidas c where c.post = p.id and c.conta = (select auth.uid())),
        'comentarios', (select count(*) from public.comentarios m where m.post = p.id),
        'meu', (p.autor = (select auth.uid()))
      ) as linha
    from public.posts p
    left join public.perfis_comunidade pc on pc.conta = p.autor
    where (p_de is null or p.autor = p_de)
      and (p_antes is null or p.criado_em < p_antes)
    order by p.criado_em desc
    limit least(coalesce(p_limite, 50), 100)
  ) q
$$;

create or replace function public.comunidade_comentarios(p_post bigint)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', m.id, 'autor', m.autor,
      'nome', coalesce(nullif(pc.apelido, ''), nullif(m.autor_nome, ''), ''),
      'foto', coalesce(pc.foto, ''),
      'perfil', (pc.conta is not null),
      'texto', m.texto, 'criado_em', m.criado_em,
      'meu', (m.autor = (select auth.uid()))
    ) order by m.criado_em), '[]'::jsonb)
  from public.comentarios m
  left join public.perfis_comunidade pc on pc.conta = m.autor
  where m.post = p_post
$$;

-- Um perfil (só volta se for público ou o seu). Devolve null quando a pessoa não tem/não mostra perfil.
create or replace function public.comunidade_perfil(p_de uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case when pc.conta is null then null else jsonb_build_object(
    'conta', pc.conta, 'apelido', pc.apelido, 'bio', pc.bio, 'negocio', pc.negocio,
    'cidade', pc.cidade, 'site', pc.site, 'instagram', pc.instagram, 'whatsapp', pc.whatsapp,
    'foto', pc.foto, 'publico', pc.publico, 'eu', (pc.conta = (select auth.uid()))
  ) end
  from public.perfis_comunidade pc where pc.conta = p_de
$$;

-- Cria ou atualiza o MEU perfil (a conta vem de auth.uid(), nunca do navegador).
create or replace function public.comunidade_salvar_perfil(p_campos jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  insert into public.perfis_comunidade as pc
    (conta, apelido, bio, negocio, cidade, site, instagram, whatsapp, foto, publico)
  values (u,
    left(btrim(coalesce(p_campos ->> 'apelido', '')), 40),
    left(btrim(coalesce(p_campos ->> 'bio', '')), 280),
    left(btrim(coalesce(p_campos ->> 'negocio', '')), 80),
    left(btrim(coalesce(p_campos ->> 'cidade', '')), 60),
    left(btrim(coalesce(p_campos ->> 'site', '')), 200),
    left(btrim(coalesce(p_campos ->> 'instagram', '')), 80),
    left(btrim(coalesce(p_campos ->> 'whatsapp', '')), 40),
    left(btrim(coalesce(p_campos ->> 'foto', '')), 400),
    coalesce((p_campos ->> 'publico')::boolean, false))
  on conflict (conta) do update set
    apelido = excluded.apelido, bio = excluded.bio, negocio = excluded.negocio, cidade = excluded.cidade,
    site = excluded.site, instagram = excluded.instagram, whatsapp = excluded.whatsapp,
    foto = excluded.foto, publico = excluded.publico;
  return jsonb_build_object('ok', true);
end $$;

revoke execute on function public.comunidade_feed(integer, timestamptz, uuid),
  public.comunidade_comentarios(bigint), public.comunidade_perfil(uuid),
  public.comunidade_salvar_perfil(jsonb) from public, anon;
grant execute on function public.comunidade_feed(integer, timestamptz, uuid),
  public.comunidade_comentarios(bigint), public.comunidade_perfil(uuid),
  public.comunidade_salvar_perfil(jsonb) to authenticated;
