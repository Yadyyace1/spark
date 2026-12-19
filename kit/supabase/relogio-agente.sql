-- Relógio do agente na nuvem: a cada 5 minutos o banco chama a função "agente-nuvem", que abre as rotinas que
-- chegaram na hora e fecha as que terminaram. Rode no SQL Editor DEPOIS de publicar a função e de criar o segredo
-- AGENTE_RELOGIO (Edge Functions > Secrets) com uma senha comprida inventada só para isto.
--
-- Troque as duas linhas marcadas. A senha é só do relógio (não é a chave do projeto): quem a tivesse conseguiria,
-- no máximo, adiantar a conferência de horários.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('https://SEU-PROJETO.supabase.co', 'spark_url');              -- troque pelo endereço do projeto
select vault.create_secret('A-MESMA-SENHA-DO-SEGREDO-AGENTE_RELOGIO', 'spark_relogio');  -- troque pela senha

select cron.schedule('spark-agente', '*/5 * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'spark_url') || '/functions/v1/agente-nuvem',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-spark-relogio', (select decrypted_secret from vault.decrypted_secrets where name = 'spark_relogio')),
    body := '{}'::jsonb, timeout_milliseconds := 60000)
$$);

-- Para desligar:  select cron.unschedule('spark-agente');
