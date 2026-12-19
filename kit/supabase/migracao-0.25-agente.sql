-- Spark 0.25: o agente do Spark na nuvem (memória, tarefas, clientes, rotinas e entregas) e o conector do Claude.
-- Rode uma vez no SQL Editor do Supabase (pode rodar de novo: é idempotente). Precisa do esquema até a 0.24.
--
--   agente_memoria     o que o Spark sabe do negócio de cada conta (um texto por conta, com número de versão)
--   agente_tarefas     a lista de tarefas
--   agente_contatos    os clientes DA PESSOA (não confundir com crm_contatos, que é o CRM do próprio Spark)
--   agente_rotinas     o que o agente faz sozinho, em que dias e a que horas (só roda com o plano Pro)
--   agente_execucoes   cada rodada na nuvem, com o custo
--   agente_entregas    o que o agente entregou em cada rodada
--   agente_nuvem       o cofre e o token de cada conta na nuvem (só o servidor lê)
--   agente_config      identificação do agente na Anthropic (só o servidor lê)
--   agente_limites     teto de gasto por plano, em centavos de dólar: é AQUI que se muda o limite
--
-- Quem acessa o quê:
--   - a pessoa, no site: só as linhas dela (RLS);
--   - o Claude dela, pelo conector: nenhuma tabela direto. A função "conector" confere o token e chama as funções
--     agente_*, que recebem a conta já conferida e só o servidor (service_role) pode executar;
--   - o agente da nuvem: as mesmas funções, com um token que só vale enquanto a rodada dele está aberta.

-- ---------- sessão do site x aplicativo conectado ----------
-- O token que um aplicativo recebe pelo OAuth (o Claude) traz "client_id"; o da sessão do site, não.
create or replace function privado.sessao_do_site() returns boolean
language sql stable security invoker set search_path = '' as $$
  select (auth.jwt() ->> 'client_id') is null
$$;
revoke execute on function privado.sessao_do_site() from public, anon;
grant execute on function privado.sessao_do_site() to authenticated;
grant usage on schema privado to authenticated, service_role;

-- Um aplicativo conectado não lê nem escreve nas tabelas que já existiam.
do $$
declare t text;
begin
  foreach t in array array['perfis', 'assinaturas', 'posts', 'equipe', 'crm_contatos'] loop
    execute format('drop policy if exists "só pelo site" on public.%I', t);
    execute format('create policy "só pelo site" on public.%I as restrictive for all to authenticated
                    using ((select privado.sessao_do_site())) with check ((select privado.sessao_do_site()))', t);
  end loop;
end $$;

-- crm_lista() lê por conta própria (security definer): a mesma trava precisa estar em quem decide se é da equipe.
create or replace function privado.da_equipe() returns boolean
language sql stable security definer set search_path = '' as $$
  select (auth.jwt() ->> 'client_id') is null
     and exists (select 1 from public.equipe e where e.conta = (select auth.uid()))
$$;
revoke execute on function privado.da_equipe() from public, anon;
grant execute on function privado.da_equipe() to authenticated;

-- ---------- tabelas ----------
create table if not exists public.agente_memoria (
  conta uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  texto text not null default '' check (char_length(texto) <= 20000),
  versao integer not null default 1,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.agente_tarefas (
  id bigint generated always as identity primary key,
  conta uuid not null default auth.uid() references auth.users (id) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 1 and 500),
  para date,
  feita_em timestamptz,
  origem text not null default 'site' check (origem in ('site', 'claude', 'nuvem')),
  criado_em timestamptz not null default now()
);
create index if not exists agente_tarefas_conta on public.agente_tarefas (conta, feita_em, para);

create table if not exists public.agente_contatos (
  id uuid primary key default gen_random_uuid(),
  conta uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 120),
  contato text not null default '' check (char_length(contato) <= 200),  -- telefone, e-mail ou @
  etapa text not null default 'novo' check (etapa in ('novo', 'conversando', 'orcamento', 'cliente', 'perdido')),
  proximo_passo text not null default '' check (char_length(proximo_passo) <= 300),
  retorno_em date,
  notas text not null default '' check (char_length(notas) <= 4000),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists agente_contatos_conta on public.agente_contatos (conta, atualizado_em desc);

create table if not exists public.agente_rotinas (
  id uuid primary key default gen_random_uuid(),
  conta uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('resumo', 'clientes', 'posts', 'livre')),
  pedido text not null default '' check (char_length(pedido) <= 600),
  dias smallint[] not null default '{1}' check (cardinality(dias) between 1 and 7 and dias <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),  -- 0 = domingo
  hora time not null default '07:30',
  fuso text not null default 'America/Sao_Paulo' check (char_length(fuso) <= 60),
  ligada boolean not null default true,
  avisar_email boolean not null default true,
  proxima_em timestamptz not null default now(),
  criado_em timestamptz not null default now(),
  check (tipo <> 'livre' or char_length(btrim(pedido)) >= 5)
);
create index if not exists agente_rotinas_conta on public.agente_rotinas (conta);
create index if not exists agente_rotinas_proxima on public.agente_rotinas (proxima_em) where ligada;

create table if not exists public.agente_execucoes (
  id uuid primary key default gen_random_uuid(),
  conta uuid not null references auth.users (id) on delete cascade,
  rotina uuid references public.agente_rotinas (id) on delete set null,
  tipo text not null,
  status text not null default 'rodando' check (status in ('rodando', 'feita', 'falhou', 'sem_limite')),
  motivo text not null default '',
  sessao text,                             -- a sessão na Anthropic (apagada de lá quando a rodada fecha)
  reservado integer not null default 0,    -- centavos de dólar separados para a rodada enquanto ela não fecha
  custo integer,                           -- centavos de dólar gastos de verdade
  avisar_email boolean not null default true,
  comecou_em timestamptz not null default now(),
  terminou_em timestamptz
);
create index if not exists agente_execucoes_conta on public.agente_execucoes (conta, comecou_em desc);
create index if not exists agente_execucoes_rotina on public.agente_execucoes (rotina);
-- Uma rodada por vez em cada conta, garantido pelo banco.
create unique index if not exists agente_execucoes_uma_por_vez on public.agente_execucoes (conta) where status = 'rodando';

create table if not exists public.agente_entregas (
  id uuid primary key default gen_random_uuid(),
  conta uuid not null references auth.users (id) on delete cascade,
  execucao uuid unique references public.agente_execucoes (id) on delete set null,
  titulo text not null check (char_length(titulo) between 1 and 120),
  texto text not null check (char_length(texto) between 1 and 12000),
  lida boolean not null default false,
  email_em timestamptz,
  criado_em timestamptz not null default now()
);
create index if not exists agente_entregas_conta on public.agente_entregas (conta, criado_em desc);

create table if not exists public.agente_nuvem (
  conta uuid primary key references auth.users (id) on delete cascade,
  cofre text not null,               -- o cofre na Anthropic que guarda o token desta conta
  token_hash text not null unique,   -- só o resumo (SHA-256) do token
  criado_em timestamptz not null default now()
);
create table if not exists public.agente_config (chave text primary key, valor jsonb not null);

create table if not exists public.agente_limites (
  plano text primary key check (plano in ('mensal', 'anual', 'vitalicio')),
  por_mes integer not null check (por_mes >= 0),        -- centavos de dólar por conta, por mês
  por_rodada integer not null check (por_rodada >= 5)   -- centavos de dólar por rodada
);
insert into public.agente_limites (plano, por_mes, por_rodada) values
  ('mensal', 100, 25), ('anual', 60, 25), ('vitalicio', 60, 25)
on conflict (plano) do nothing;

-- ---------- permissões ----------
do $$
declare t text;
begin
  foreach t in array array['agente_memoria', 'agente_tarefas', 'agente_contatos', 'agente_rotinas', 'agente_execucoes',
                           'agente_entregas', 'agente_nuvem', 'agente_config', 'agente_limites'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
  -- A pessoa, no site, só enxerga e mexe no que é dela. Nuvem, config e limites ficam sem política: só o servidor.
  foreach t in array array['agente_memoria', 'agente_tarefas', 'agente_contatos', 'agente_rotinas', 'agente_execucoes', 'agente_entregas'] loop
    execute format('drop policy if exists "agente: só o que é seu" on public.%I', t);
    execute format('create policy "agente: só o que é seu" on public.%I for all to authenticated
                    using ((select auth.uid()) = conta and (select privado.sessao_do_site()))
                    with check ((select auth.uid()) = conta and (select privado.sessao_do_site()))', t);
  end loop;
end $$;

grant select, delete, insert (texto), update (texto) on public.agente_memoria to authenticated;
grant select, delete, insert (texto, para), update (texto, para, feita_em) on public.agente_tarefas to authenticated;
grant select, delete, insert (nome, contato, etapa, proximo_passo, retorno_em, notas),
      update (nome, contato, etapa, proximo_passo, retorno_em, notas) on public.agente_contatos to authenticated;
grant select, delete, insert (tipo, pedido, dias, hora, fuso, ligada, avisar_email),
      update (tipo, pedido, dias, hora, fuso, ligada, avisar_email) on public.agente_rotinas to authenticated;
grant select (id, conta, rotina, tipo, status, motivo, comecou_em, terminou_em) on public.agente_execucoes to authenticated;
grant select, delete, update (lida) on public.agente_entregas to authenticated;

-- ---------- gatilhos ----------
create or replace function privado.agente_tocar() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.atualizado_em := now();
  if tg_table_name = 'agente_memoria' then new.versao := old.versao + 1; end if;
  return new;
end $$;

-- Teto de linhas por conta (o número vem na criação do gatilho), para uma conta não encher o banco.
create or replace function privado.agente_teto() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare n bigint;
begin
  execute format('select count(*) from public.%I where conta = $1', tg_table_name) into n using new.conta;
  if n >= tg_argv[0]::bigint then raise exception 'limite de % itens atingido', tg_argv[0] using errcode = 'P0001'; end if;
  return new;
end $$;

-- A próxima hora marcada depois de um instante, no fuso da pessoa.
create or replace function privado.agente_proxima(p_dias smallint[], p_hora time, p_fuso text, p_depois timestamptz) returns timestamptz
language sql stable security invoker set search_path = '' as $$
  select min(q.quando) from (
    select (d::date + p_hora) at time zone p_fuso as quando, extract(dow from d)::smallint as dia
    from generate_series((p_depois at time zone p_fuso)::date::timestamp, ((p_depois at time zone p_fuso)::date + 8)::timestamp, interval '1 day') d
  ) q where q.dia = any (p_dias) and q.quando > p_depois
$$;

create or replace function privado.agente_marcar() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.proxima_em := privado.agente_proxima(new.dias, new.hora, new.fuso, now());  -- um fuso inválido dá erro aqui
  return new;
end $$;

revoke execute on function privado.agente_tocar(), privado.agente_teto(), privado.agente_marcar(),
  privado.agente_proxima(smallint[], time, text, timestamptz) from public, anon;
grant execute on function privado.agente_tocar(), privado.agente_teto(), privado.agente_marcar(),
  privado.agente_proxima(smallint[], time, text, timestamptz) to authenticated, service_role;

drop trigger if exists agente_memoria_tocar on public.agente_memoria;
create trigger agente_memoria_tocar before update on public.agente_memoria for each row execute function privado.agente_tocar();
drop trigger if exists agente_contatos_tocar on public.agente_contatos;
create trigger agente_contatos_tocar before update on public.agente_contatos for each row execute function privado.agente_tocar();
drop trigger if exists agente_tarefas_teto on public.agente_tarefas;
create trigger agente_tarefas_teto before insert on public.agente_tarefas for each row execute function privado.agente_teto('1000');
drop trigger if exists agente_contatos_teto on public.agente_contatos;
create trigger agente_contatos_teto before insert on public.agente_contatos for each row execute function privado.agente_teto('2000');
drop trigger if exists agente_rotinas_teto on public.agente_rotinas;
create trigger agente_rotinas_teto before insert on public.agente_rotinas for each row execute function privado.agente_teto('3');
drop trigger if exists agente_rotinas_marcar on public.agente_rotinas;
create trigger agente_rotinas_marcar before insert or update of dias, hora, fuso, ligada on public.agente_rotinas
  for each row execute function privado.agente_marcar();

-- ---------- ferramentas do conector (só o servidor executa; a conta já chega conferida) ----------
create or replace function privado.agente_pro(p_conta uuid) returns text
language sql stable security invoker set search_path = '' as $$
  select a.plano from public.assinaturas a where a.conta = p_conta
    and (a.plano = 'vitalicio' or (a.plano in ('mensal', 'anual') and a.ativo_ate > now()))
$$;

create or replace function public.agente_contexto(p_conta uuid, p_fuso text default 'America/Sao_Paulo') returns jsonb
language sql stable security invoker set search_path = '' as $$
  with dia as (select (now() at time zone p_fuso)::date as hoje)
  select jsonb_build_object(
    'hoje', dia.hoje,
    'nome', coalesce((select p.nome from public.perfis p where p.id = p_conta), ''),
    'memoria', coalesce((select m.texto from public.agente_memoria m where m.conta = p_conta), ''),
    'versao_da_memoria', coalesce((select m.versao from public.agente_memoria m where m.conta = p_conta), 0),
    'tarefas', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'texto', t.texto, 'para', t.para, 'atrasada', coalesce(t.para < dia.hoje, false)) order by t.para nulls last, t.id)
                         from (select * from public.agente_tarefas x where x.conta = p_conta and x.feita_em is null order by x.para nulls last, x.id limit 50) t), '[]'::jsonb),
    'clientes_para_retornar', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'contato', c.contato, 'etapa', c.etapa, 'proximo_passo', c.proximo_passo, 'retorno_em', c.retorno_em) order by c.retorno_em)
                         from (select * from public.agente_contatos x where x.conta = p_conta and x.retorno_em <= dia.hoje + 2 and x.etapa <> 'perdido' order by x.retorno_em limit 30) c), '[]'::jsonb)
  ) from dia
$$;

-- Grava a memória inteira. p_versao é a versão que foi lida: se alguém mudou no meio, devolve a atual sem gravar.
create or replace function public.agente_memoria_gravar(p_conta uuid, p_texto text, p_versao integer) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare v integer;
begin
  if p_versao = 0 then
    insert into public.agente_memoria (conta, texto) values (p_conta, p_texto) on conflict (conta) do nothing returning versao into v;
  else
    update public.agente_memoria set texto = p_texto where conta = p_conta and versao = p_versao returning versao into v;
  end if;
  if v is not null then return jsonb_build_object('ok', true, 'versao', v); end if;
  return coalesce((select jsonb_build_object('ok', false, 'motivo', 'a memória mudou depois que você leu', 'versao', m.versao, 'memoria', m.texto)
                   from public.agente_memoria m where m.conta = p_conta),
                  jsonb_build_object('ok', false, 'motivo', 'ainda não há memória: grave com a versão 0', 'versao', 0, 'memoria', ''));
end $$;

-- Acrescenta uma linha datada no fim, sem mexer no resto (é o que o agente da nuvem usa).
create or replace function public.agente_memoria_anotar(p_conta uuid, p_nota text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare linha text := '- ' || to_char(now() at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') || ': ' || left(btrim(regexp_replace(p_nota, '\s+', ' ', 'g')), 300);
        atual text; v integer;
begin
  insert into public.agente_memoria (conta, texto) values (p_conta, '') on conflict (conta) do nothing;
  select texto into atual from public.agente_memoria where conta = p_conta for update;
  if atual !~ '(^|\n)## Anota' then atual := btrim(atual || E'\n\n## Anotações', E'\n'); end if;
  atual := rtrim(atual, E'\n ') || E'\n' || linha || E'\n';
  if char_length(atual) > 20000 then return jsonb_build_object('ok', false, 'motivo', 'a memória está cheia'); end if;
  update public.agente_memoria set texto = atual where conta = p_conta returning versao into v;
  return jsonb_build_object('ok', true, 'versao', v);
end $$;

create or replace function public.agente_tarefas_listar(p_conta uuid, p_feitas boolean default false) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'texto', t.texto, 'para', t.para, 'feita_em', t.feita_em)), '[]'::jsonb)
  from (select * from public.agente_tarefas x where x.conta = p_conta and (x.feita_em is not null) = p_feitas
        order by case when p_feitas then x.feita_em end desc, x.para nulls last, x.id limit 100) t
$$;

create or replace function public.agente_tarefa_criar(p_conta uuid, p_texto text, p_para date, p_origem text) returns jsonb
language sql security invoker set search_path = '' as $$
  insert into public.agente_tarefas (conta, texto, para, origem) values (p_conta, btrim(p_texto), p_para, p_origem)
  returning jsonb_build_object('ok', true, 'id', id)
$$;

create or replace function public.agente_tarefa_concluir(p_conta uuid, p_id bigint) returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
  update public.agente_tarefas set feita_em = coalesce(feita_em, now()) where conta = p_conta and id = p_id;
  return jsonb_build_object('ok', found, 'motivo', case when found then null else 'não há tarefa com esse número' end);
end $$;

create or replace function public.agente_contatos_buscar(p_conta uuid, p_busca text default '', p_etapa text default null) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'contato', c.contato, 'etapa', c.etapa,
                            'proximo_passo', c.proximo_passo, 'retorno_em', c.retorno_em, 'notas', c.notas)), '[]'::jsonb)
  from (select * from public.agente_contatos x where x.conta = p_conta and (p_etapa is null or x.etapa = p_etapa)
          and (coalesce(p_busca, '') = '' or strpos(lower(x.nome || ' ' || x.contato || ' ' || x.notas), lower(p_busca)) > 0)
        order by x.atualizado_em desc limit 30) c
$$;

-- p_id vazio cria; com p_id, muda só os campos que vieram.
create or replace function public.agente_contato_salvar(p_conta uuid, p_id uuid, p_campos jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare novo uuid;
begin
  if p_id is null then
    insert into public.agente_contatos (conta, nome, contato, etapa, proximo_passo, retorno_em, notas)
    values (p_conta, p_campos ->> 'nome', coalesce(p_campos ->> 'contato', ''), coalesce(p_campos ->> 'etapa', 'novo'),
            coalesce(p_campos ->> 'proximo_passo', ''), (p_campos ->> 'retorno_em')::date, coalesce(p_campos ->> 'notas', ''))
    returning id into novo;
  else
    update public.agente_contatos c set
      nome = coalesce(p_campos ->> 'nome', c.nome), contato = coalesce(p_campos ->> 'contato', c.contato),
      etapa = coalesce(p_campos ->> 'etapa', c.etapa), proximo_passo = coalesce(p_campos ->> 'proximo_passo', c.proximo_passo),
      retorno_em = case when p_campos ? 'retorno_em' then (p_campos ->> 'retorno_em')::date else c.retorno_em end,
      notas = coalesce(p_campos ->> 'notas', c.notas)
    where c.conta = p_conta and c.id = p_id returning c.id into novo;
  end if;
  return jsonb_build_object('ok', novo is not null, 'id', novo, 'motivo', case when novo is null then 'não há cliente com esse código' end);
end $$;

create or replace function public.agente_entregas_listar(p_conta uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('titulo', e.titulo, 'texto', e.texto, 'quando', e.criado_em)), '[]'::jsonb)
  from (select * from public.agente_entregas x where x.conta = p_conta order by x.criado_em desc limit 5) e
$$;

-- ---------- agente na nuvem (plano Pro) ----------
-- De quem é o token: só responde enquanto a rodada daquela conta está aberta (e há menos de 45 minutos).
create or replace function public.agente_quem(p_hash text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('conta', n.conta, 'execucao', x.id)
  from public.agente_nuvem n join public.agente_execucoes x on x.conta = n.conta and x.status = 'rodando'
  where n.token_hash = p_hash and x.comecou_em > now() - interval '45 minutes'
$$;

-- Uma entrega por rodada: chamar de novo corrige a mesma.
create or replace function public.agente_entregar(p_conta uuid, p_execucao uuid, p_titulo text, p_texto text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from public.agente_execucoes x where x.id = p_execucao and x.conta = p_conta and x.status = 'rodando') then
    return jsonb_build_object('ok', false, 'motivo', 'esta rodada já foi encerrada');
  end if;
  insert into public.agente_entregas (conta, execucao, titulo, texto) values (p_conta, p_execucao, left(btrim(p_titulo), 120), p_texto)
  on conflict (execucao) do update set titulo = excluded.titulo, texto = excluded.texto;
  return jsonb_build_object('ok', true);
end $$;

-- Pega as rotinas que chegaram na hora (só de quem tem plano ativo), separa o dinheiro da rodada e marca a próxima.
create or replace function public.agente_pegar_rotinas(p_limite integer default 5) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare r record; gasto integer; teto integer; nova uuid; saida jsonb := '[]'::jsonb;
begin
  for r in
    select t.*, l.por_mes, l.por_rodada, n.cofre
    from public.agente_rotinas t
    join public.agente_limites l on l.plano = privado.agente_pro(t.conta)
    left join public.agente_nuvem n on n.conta = t.conta
    where t.ligada and t.proxima_em <= now()
      and not exists (select 1 from public.agente_execucoes x where x.conta = t.conta and x.status = 'rodando')
    order by t.proxima_em limit p_limite for update of t skip locked
  loop
    -- Outra rotina da mesma conta já entrou nesta volta: esta fica para a próxima.
    continue when exists (select 1 from public.agente_execucoes x where x.conta = r.conta and x.status = 'rodando');
    update public.agente_rotinas set proxima_em = privado.agente_proxima(r.dias, r.hora, r.fuso, now()) where id = r.id;
    -- Muito atrasada (o relógio ficou parado ou o plano voltou agora): espera o próximo horário.
    continue when r.proxima_em < now() - interval '12 hours';
    select coalesce(sum(coalesce(x.custo, x.reservado)), 0) into gasto from public.agente_execucoes x
      where x.conta = r.conta and x.comecou_em >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
    teto := least(r.por_rodada, r.por_mes - gasto);
    if teto < 5 then
      insert into public.agente_execucoes (conta, rotina, tipo, status, motivo, terminou_em, custo)
      values (r.conta, r.id, r.tipo, 'sem_limite', 'o limite do mês acabou; volta no dia 1º', now(), 0);
      continue;
    end if;
    insert into public.agente_execucoes (conta, rotina, tipo, reservado, avisar_email)
    values (r.conta, r.id, r.tipo, teto, r.avisar_email) returning id into nova;
    saida := saida || jsonb_build_object('execucao', nova, 'conta', r.conta, 'tipo', r.tipo, 'pedido', r.pedido, 'fuso', r.fuso, 'teto', teto, 'cofre', r.cofre);
  end loop;
  return saida;
end $$;

create or replace function public.agente_abertas() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('execucao', x.id, 'sessao', x.sessao, 'reservado', x.reservado,
                            'minutos', floor(extract(epoch from now() - x.comecou_em) / 60))), '[]'::jsonb)
  from (select * from public.agente_execucoes e where e.status = 'rodando' order by e.comecou_em limit 50) x
$$;

create or replace function public.agente_sessao(p_execucao uuid, p_sessao text) returns jsonb
language sql security invoker set search_path = '' as $$
  update public.agente_execucoes set sessao = p_sessao where id = p_execucao and status = 'rodando' returning jsonb_build_object('ok', true)
$$;

-- Fecha a rodada com o custo real. "Feita" é só a que entregou alguma coisa.
create or replace function public.agente_fechar(p_execucao uuid, p_custo integer, p_motivo text default '') returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare entregou boolean := exists (select 1 from public.agente_entregas e where e.execucao = p_execucao);
begin
  update public.agente_execucoes set status = case when entregou then 'feita' else 'falhou' end, custo = greatest(p_custo, 0),
    motivo = case when entregou then '' else left(coalesce(nullif(p_motivo, ''), 'a rodada terminou sem entrega'), 300) end, terminou_em = now()
  where id = p_execucao and status = 'rodando';
  return jsonb_build_object('ok', found, 'entregou', entregou);
end $$;

create or replace function public.agente_cofre_gravar(p_conta uuid, p_cofre text, p_hash text) returns jsonb
language sql security invoker set search_path = '' as $$
  insert into public.agente_nuvem (conta, cofre, token_hash) values (p_conta, p_cofre, p_hash)
  on conflict (conta) do update set cofre = excluded.cofre, token_hash = excluded.token_hash, criado_em = now()
  returning jsonb_build_object('ok', true)
$$;

create or replace function public.agente_config_ler(p_chave text) returns jsonb
language sql stable security invoker set search_path = '' as $$ select valor from public.agente_config where chave = p_chave $$;
create or replace function public.agente_config_gravar(p_chave text, p_valor jsonb) returns jsonb
language sql security invoker set search_path = '' as $$
  insert into public.agente_config (chave, valor) values (p_chave, p_valor)
  on conflict (chave) do update set valor = excluded.valor returning jsonb_build_object('ok', true)
$$;

-- O e-mail da conta (auth.users só é lido por dentro do banco).
create or replace function privado.agente_email(p_conta uuid) returns text
language sql stable security definer set search_path = '' as $$
  select u.email from auth.users u where u.id = p_conta and u.email_confirmed_at is not null
$$;

-- Reserva os e-mails das entregas de hoje que ainda não saíram. Se o envio falhar, agente_email_devolver.
create or replace function public.agente_emails_pegar(p_limite integer default 10) returns jsonb
language sql security invoker set search_path = '' as $$
  with fila as (
    select e.id from public.agente_entregas e join public.agente_execucoes x on x.id = e.execucao
    where e.email_em is null and x.avisar_email and x.status = 'feita' and e.criado_em > now() - interval '24 hours'
    order by e.criado_em limit p_limite for update of e skip locked
  ), reservadas as (
    update public.agente_entregas e set email_em = now() from fila where e.id = fila.id returning e.id, e.conta, e.titulo, e.texto
  )
  select coalesce(jsonb_agg(jsonb_build_object('entrega', r.id, 'titulo', r.titulo, 'texto', r.texto, 'email', privado.agente_email(r.conta))), '[]'::jsonb) from reservadas r
$$;
create or replace function public.agente_email_devolver(p_entrega uuid) returns jsonb
language sql security invoker set search_path = '' as $$
  update public.agente_entregas set email_em = null where id = p_entrega returning jsonb_build_object('ok', true)
$$;

-- Nada disso pode ser chamado pelo navegador nem por um aplicativo conectado: só o servidor.
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'public' and p.proname like 'agente\_%') or (n.nspname = 'privado' and p.proname in ('agente_pro', 'agente_email')) loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
