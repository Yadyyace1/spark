-- Spark 0.20: plano Pro mensal (R$ 19,90). Rode uma vez no SQL Editor do Supabase em quem já tinha o esquema
-- da 0.16 a 0.19. O esquema.sql já vem com isso para projetos novos.
alter table public.assinaturas drop constraint if exists assinaturas_plano_check;
alter table public.assinaturas add constraint assinaturas_plano_check check (plano in ('', 'mensal', 'anual', 'vitalicio'));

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
