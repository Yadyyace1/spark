# Changelog

## 0.27.1 — 2026-12-29

- **Ícone do Claude no Windows (boost-temas 0.3.1):** com o Claude do Spark fixado na barra de tarefas, a troca às vezes dava certo, mas a barra continuava com o ícone antigo. O Windows 11 perde o primeiro aviso quando a barra está há alguns minutos sem trocas; agora o lançador repete o aviso por 10 segundos.
- **Restaurar backup mais seguro (boost-backup 0.1.2):** o `restaurar.mjs` ignora, com um aviso, qualquer arquivo do backup cujo caminho saia da pasta `~/.claude`.

## 0.27.0 — 2026-12-27

- **Engrenagem no painel Hoje (boost-painel 0.7.0):** um botão ⚙ na parte de cima do chat e na barra da direita, que abre os ajustes ali mesmo. Também abre com `/painel ajustes`.
  - **Tirar a parte de cima do chat** (o painel acima da caixa de mensagem) e **deixar a barra da direita só para quando a pessoa pedir**. As escolhas valem na hora e ficam gravadas.
  - **Mostrar ou esconder cada parte:** 5 na de cima e 8 na barra (opção nova `ocultar`).
  - **Editar** o nome, os atalhos (até 6) e as skills (até 12), sem passar pelo `/config`.
  - "Esconder" virou "Esconder por agora": vale só para a conversa aberta.
  - O `/lembrete` não abre mais a barra de quem escolheu deixá-la fechada (o padrão).

## 0.26.0 — 2026-12-27

- **Plugin novo `spark-processos` (Spark Processos), opcional:** consultoria de processos, engenharia de produção e automação industrial.
  - **6 skills:** `consultoria` (conduz o caso, da primeira conversa à proposta), `mapear-processo`, `indicadores-producao`, `priorizar-automacao`, `projeto-automacao` e `criar-agentes` (desenha, escreve, confere e testa agentes e subagentes).
  - **4 especialistas (subagentes):** `analista-processos`, `engenheiro-producao`, `arquiteto-automacao` e `revisor-automacao` (este só lê).
  - **`scripts/mapa.mjs`:** um JSON do processo vira uma página com o mapa em raias (tempos, esperas, voltas e problemas) e um arquivo BPMN 2.0. Não sobrescreve versões.
  - **`scripts/indicadores.mjs`:** OEE (de um ou de vários turnos), takt, gargalo, capacidade, balanceamento, tempo de travessia e a fila de automação com o cenário conservador.
  - **`scripts/conferir-agentes.mjs`:** confere arquivos de agente (campos, ferramentas demais, limites, proteção contra ordem escondida em texto).
  - **Regra do plugin:** a IA lê e recomenda, nunca comanda máquina. Segurança de máquina (NR-12) é de profissional habilitado.
  - Testes: `node --test kit/plugins/spark-processos/tests/`.
- **Assistente:** opção "Indústria e engenharia" na pergunta sobre a área de trabalho, que recomenda o Spark Processos. Traduzida nos 9 idiomas.
- **Versões:** boost-onboarding 0.12.0, boost-base 0.3.2 (o `/diagnostico` também sugere o Spark Processos), spark-processos 0.1.0.

## 0.25.0 — 2026-12-23

- **Instalação numa pasta fixa:** o kit agora fica em `~/.spark/kit` (no Windows, `%USERPROFILE%\.spark\kit`), e não mais na pasta baixada. A pasta de Downloads pode ser apagada depois da instalação. Rodar o instalador de novo atualiza o kit e os plugins no lugar, mantendo as escolhas. Quem já tinha o kit registrado em outra pasta passa para a pasta fixa (o instalador pergunta antes). Uma versão mais velha não rebaixa o kit.
- **Instaladores mais seguros:**
  - Windows: o comando do PowerShell confere o SHA-256 do zip com o que o GitHub publicou e apaga o arquivo se for diferente. O `Spark para Windows.exe` chama os programas do Windows pelo caminho completo e só acha os outros (node, claude, winget) nas pastas do PATH.
  - Mac: aspas e barras no nome da pasta não quebram mais as janelas (o texto vai como argumento do `osascript`). O `site/mac.sh` confere o zip com o `mac_sha256` do `versao.json`.
  - `instalador/montar_release.py --site` grava `windows_sha256` e `mac_sha256` no `versao.json`.
- **Plugin novo `spark-agente` (Spark Agente):** transforma o Claude no Spark, um agente que trabalha pelo negócio da pessoa.
  - Memória do negócio (`/conhecer`), lista de tarefas (`/tarefas`), resumo do dia (`/bom-dia`) e rotinas (`/rotinas`). Fica tudo em `~/.spark/`, só no computador.
  - **Já começa sabendo do seu negócio:** o assistente pergunta o que a pessoa faz e grava a primeira versão da memória.
  - **Três especialistas:** atendimento, marketing e financeiro, que o Spark chama quando o trabalho é grande.
  - Enviar, publicar, apagar e gastar sempre pedem o OK. As tarefas são anotadas sem risco de um texto de e-mail virar comando.
- **Seu agente na conta do Spark:** página `agente.html` com a memória, as tarefas e os clientes, e um cartão para ela na página da conta. O conector do Spark (função `conector`, com a autorização em `conectar.html`) deixa o Claude ler e atualizar esses dados quando a pessoa pede, e `/sincronizar` junta com o que está no computador. O agente na nuvem aparece como "Em breve".
- **Ícone do Claude (Windows):** 14 ícones novos para o app do Claude, um para cada tema e mais Pixel, Neon, Rubro-negro e Brasil. Escolha na etapa Aparência do assistente, na aba Visual do painel Hoje, no `/config` ou com `/icone <nome>` (`/icone original` volta ao de fábrica, e `/icone arquivo.ico` usa um ícone seu). Muda o ícone na barra de tarefas e cria um atalho na Área de Trabalho, sem modificar o app.
- **Assistente:**
  - **Chaves de API mais rápidas:** no começo, toque nos serviços que você usa e cole as chaves uma de cada vez. Cada uma salva sozinha ao colar, com um passo a passo curto e um placar.
  - **Segurança:** só aceita pedidos da própria página e com o código da execução, escolhe os comandos pelo sistema real do computador e recusa chaves com quebra de linha. Dependências atualizadas (`cross-spawn`, `minimatch`).
  - **Correções:** escolher um item na Personalização não traz mais de volta cartões que já tinham passado (o botão "Reordenar pelo vibed" reorganiza quando a pessoa quiser); voltar uma etapa não apaga mais a recomendação ajustada; recarregar a página durante a instalação volta para a instalação; categorias e ícones certos em todos os idiomas; o progresso é lembrado entre uma abertura e outra; barras de rolagem certas no tema escuro.
- **Painel Hoje:** mostra as tarefas do Spark e o que ele já sabe, com um clique para concluir.
- **Site:**
  - Privacidade: o que o agente guarda, para quê, e quando a Anthropic (Claude) recebe esses dados, em português e em inglês.
  - CRM: na planilha exportada, um nome ou uma anotação que começa como fórmula sai como texto.
  - Celular: campos e botões num tamanho melhor para o toque.
- **Plugin novo `spark-game` (Spark Game, a tela se chama Spark Arcade), opcional:** são quatro minijogos curtos num painel, para passar o tempo enquanto o Claude trabalha.
  - **Menu:** fica no estilo das Activities do Discord, em que um clique já começa o jogo (ou as teclas de 1 a 4).
    - **Enxame:** a nave-faísca atira sozinha nos bugs que descem em formação. Você move com o mouse ou as setas, pega a energia para aumentar o tiro (até 4 níveis) e enfrenta o Rei Besouro a cada 5 ondas. São 3 vidas. Os personagens são artes do PixelLab, em que cada pixel vira uma gaussiana.
    - **Faísca:** você é a faísca do Spark, pega as ideias (combo até x9) e desvia dos bugs. São 3 vidas, e a velocidade sobe a cada 15 s.
    - **Caça-bugs:** você clica nos bugs que saem do chão antes que fujam. Clicar numa ideia custa 2 s. Cada rodada dura 30 s.
    - **Constelação:** você repete a ordem em que as estrelas acendem, clicando nelas ou usando as teclas 1 a 7. A cada acerto, a sequência cresce uma estrela.
  - **Desafios do dia:** são quatro por dia, um de cada jogo, sorteados pela data (por exemplo, "esmague 18 bugs numa rodada"). Cada desafio dá de 10 a 30 faíscas, e cumprir todos dá mais 20.
    - As faíscas são pontos do jogo, sem cripto e sem prêmio.
    - Elas destravam cores novas para a faísca: Violeta, Gelo, Esmeralda e Rubi.
  - **Reage ao Claude:** o jogo corre só enquanto o Claude trabalha (`session.state` = busy). Ele pausa quando o Claude espera uma resposta, quando a resposta chega ou quando a janela sai de foco.
  - **Abertura:** `/jogo` abre o painel na janela inteira do app (`placement: "full"`), e o Esc volta ao chat. Na primeira vez que o Claude trabalha numa conversa, o painel abre sozinho ao lado do chat. Isso dá para desligar em `/config` (opção `abrir`).
  - **Visual:** tudo continua feito de Gaussian splats montados por código (projeção EWA, como no 3DGS). A diferença é que o "pixel" agora é uma célula de texto. A luz de cada célula escolhe um caractere ASCII colorido, num cenário noturno com lua, estrelas, brasas e grama que se mexe, no estilo dos jogos em ASCII.
    - O desenho fica num `Box` `mono`, então a grade é a mesma no app e no terminal, e o clique cai na célula certa.
    - Quem desenha é o processador, sem placa de vídeo: uns 4 ms por quadro a 15 fps na janela inteira.
  - **Números:** no Enxame, os tiros são feitos do número do poder da nave, o próximo poder gira em volta da energia e a vida do Rei Besouro é uma barra de 1 e 0. O dano e os pontos sobem na tela, e as explosões voam em 0 e 1.
  - **Dados:** os recordes de cada jogo, as partidas, as faíscas, a cor escolhida e o progresso dos desafios ficam só no computador (`$.store`). O recorde da versão anterior do jogo é aproveitado.
  - **Onde está registrado:** nos dois `marketplace.json`, no catálogo do assistente (`Arte e jogos`) e nas traduções dos 9 idiomas.
  - **Para saber mais:** o conceito está em `plugins/spark-game/CONCEITO.md`.
- boost-onboarding 0.11.0, boost-painel 0.6.0, boost-temas 0.3.0, spark-agente 0.1.0, spark-game 0.1.0.

## 0.24.2 — 2026-12-06

- **Mac sem o bloqueio "A Apple não pôde verificar...":** o macOS bloqueia na primeira vez todo programa baixado pelo navegador sem a assinatura paga da Apple (Developer ID), e o `Spark para Mac.command` ainda não tem. No site, o botão **Baixar para Mac** agora mostra primeiro o comando do Terminal (`curl -fsSL https://spark-claude.vercel.app/mac.sh | bash`, com botão Copiar), porque o que o `curl` baixa não recebe a marca de quarentena. O zip continua logo abaixo, com o aviso do bloqueio e o caminho Ajustes do Sistema → Privacidade e Segurança → Abrir Mesmo Assim.
- **`site/mac.sh` (novo):** baixa o mesmo `baixar/Spark-Mac.zip` do botão, copia para `Downloads/Spark Instalador vX.Y.Z` por cima da pasta, se ela já existir (não apaga nada, então um `perfil.json` ao lado continua lá), tira a quarentena dessa pasta (`xattr -dr com.apple.quarantine`, para quem já tinha baixado pelo navegador) e abre o `Spark para Mac.command` numa janela nova do Terminal. Fora do Mac, só avisa e para.
- `instalador/instalar-mac.sh` (o endereço antigo do GitHub) agora só chama o `mac.sh` do site, para existir um instalador só. Antes ele apagava a pasta da versão antes de descompactar.
- LEIA-ME e LEIA-ME-MAC: comando curto, e no macOS 15 clicar em **OK** (ou **Concluído**) no aviso, nunca em *Mover para o Lixo*.

## 0.24.1 — 2026-12-06

- **Assistente sem login, por enquanto:** o login do Spark está com problema, então `dados/marca.json` ganhou `"login": false` (ou `SPARK_SEM_LOGIN=1`). O assistente abre direto, sem a tela "Entrar no Spark", como na consultoria: sem conta, o plano não é conferido e tudo fica liberado (sem cadeados do Pro). A configuração do Supabase continua no arquivo; para religar o login, é só tirar a linha `"login": false`. O login do Claude no instalador não muda.
- boost-onboarding 0.10.1.

## 0.24.0 — 2026-12-06

E-mails da conta e CRM interno. Só site e Supabase: o instalador continua o da 0.23.0.

- **E-mails em português, pelo Gmail do Spark:** modelos novos de confirmação de conta e de senha nova (`supabase/emails/`), enviados pelo SMTP do Gmail configurado no Supabase Auth (o envio de teste do Supabase só mandava para a equipe, em inglês, umas 2 vezes por hora).
- **Boas-vindas:** função nova `boas-vindas` (SMTP na porta 465, segredos `SMTP_USUARIO` e `SMTP_SENHA`). A página da conta chama uma vez por sessão; a função confere o token, só manda para quem já confirmou o e-mail (até 7 dias depois) e uma vez só, marcando `crm_contatos.boas_vindas_em` (se o envio falha, a marca volta).
- **Reenviar a confirmação:** depois de criar a conta, ou ao tentar entrar sem ter confirmado, aparece "Não chegou? Reenviar o e-mail". As mensagens lembram de olhar o spam e a aba Promoções.
- **CRM interno (`site/crm.html`):** toda conta entra sozinha (gatilho em `auth.users`, que nunca bloqueia o cadastro), e as que já existiam entram na migração. Funil com Leads, Cadastraram, Confirmaram e Pro (etapa calculada na hora por `crm_lista()`), plano, origem, último acesso e boas-vindas; busca, filtro por etiqueta, ficha com telefone, etiquetas e anotações, contatos avulsos, atalhos de e-mail e WhatsApp e exportação para planilha (CSV com `;`, abre direto no Excel).
- **Só a equipe vê:** tabela `public.equipe` (sem escrita pelo navegador) e RLS em `crm_contatos`; contatos de conta não podem ser apagados pelo CRM. O link "CRM" aparece no topo da conta só para a equipe.
- Migração `supabase/migracao-0.24-crm.sql` (o `esquema.sql` já inclui). Passo a passo em `docs/CONTAS-E-PAGAMENTOS.md`, seção "E-mails da conta e CRM interno".
- Política de privacidade: e-mails da conta, cadastro interno e o Google (Gmail) entre os serviços usados.

## 0.23.0 — 2026-12-06

Redesign enxuto do assistente de onboarding (a página que abre no navegador durante a instalação).

- **Animação de abertura:** o logo do Spark acende, solta faíscas e o assistente aparece (uns 2 segundos, uma vez por sessão do navegador; clique, Esc ou Enter pulam). Quem pede menos movimento no sistema (`prefers-reduced-motion`) não vê a animação, e o resto do assistente passa a respeitar a mesma configuração (`MotionConfig reducedMotion="user"`).
- **Nova etapa "Começo"**, antes das perguntas, com a duração e as chaves.
- **3 versões de duração:** Rápida (8 perguntas, ~3 min), Normal (14, ~6 min) e Completa (20, ~8 min). Cada pergunta de `dados/perguntas.json` ganhou `"duracao"` com a versão mais curta em que aparece (sem o campo, aparece em todas); as obrigatórias aparecem sempre. Dá para trocar depois sem perder as respostas, e a escolha vai para a `selecao.json` (`duracao`).
- **Chaves de API logo no início:** a etapa Começo lista os serviços do catálogo que pedem chave (ElevenLabs, GitHub, OBS, Obsidian, PixelLab, Tripo), com o jeito de pegar e o link, e um campo protegido para colar. As que já estão salvas aparecem como "salva"; no plano grátis, as do Pro ficam com cadeado. Opcional: quem pular cola no cartão do item, como antes.
- **Servidor:** `/segredo` passa a valer antes do plano (e fora do modo `--instalar`), mas só aceita nomes de passos `segredo` do `catalogo.json` (ou do plano) e continua exigindo o código secreto no `x-boost-token`. Novo `GET /segredos` (também com o código) diz só quais chaves já estão salvas, nunca o valor, conferindo todas num PowerShell só no Windows e no `~/.config/spark/segredos.sh` no Mac. A `selecao.json` ganha `chaves_salvas` (só os nomes), e a skill de onboarding não pede de novo o que já foi salvo.
- **Etapas em abas:** as perguntas viram abas no topo (fixas ao rolar), com o ícone, o nome e quantas foram respondidas (✓ quando completa, vermelho quando falta uma obrigatória). Dá para ir e voltar entre as abas à vontade; ao sair da última, o assistente confere todas e abre a aba que ficou faltando. A barra lateral agora mostra as fases: Começo, Perguntas, Aparência, Recomendação, Personalização, Skills e Revisão.
- Traduções das frases novas nos 9 idiomas (e "Etapa X de Y", "Salvar", "salva" e "Ver o Pro", que ficavam em português).
- boost-onboarding 0.10.0.

## 0.22.3 — 2026-12-06

Revisão da versão para Mac (testada por simulação no Windows, não num Mac de verdade).

- **"Agora não" funciona no Mac:** as janelas de confirmação do `Spark para Mac.command` não tinham botão de cancelar, então "Agora não" seguia igual a "Continuar" (instalava o Homebrew, o Claude Code etc. mesmo com a recusa). Agora para.
- **Git no Mac:** o `/usr/bin/git` existe em todo Mac, mas só funciona com as Ferramentas de Linha de Comando da Apple (que somem depois de algumas atualizações do macOS). O instalador confere isso e, se faltar, instala o Git pelo Homebrew. No catálogo, o Git do Mac passa de `xcode-select --install` (que abre uma janela e "termina" antes de instalar) para `brew install git`.
- **PixelLab no Mac:** a chave ia no cabeçalho como `${PIXELLAB_API_KEY}` literal, que o app do Claude no Mac não troca pelo valor. O plano agora grava o valor na hora em qualquer comando com `${CHAVE}` entre aspas simples, não só no `-e NOME=${CHAVE}`.
- **Chaves ao reabrir o instalador:** no Mac, cada comando do plano carrega antes o `~/.config/spark/segredos.sh`, então uma chave salva numa execução anterior não vira vazia. E o Homebrew vem antes do `/usr/bin` no PATH, como no instalador.
- **`~/.bash_profile` só se já existir:** criar um novo fazia o bash deixar de ler o `~/.profile` da pessoa.
- **Exa, Apify e Pipedream** (Windows e Mac) eram registrados sem `-s user`, ou seja, só valiam dentro da pasta do instalador. Agora valem em qualquer pasta.
- **Barra de status:** num Mac (ou Git Bash) em português, o custo aparecia "$0,00" e a porcentagem arredondava errado (o `printf` esperava vírgula). Quem já instalou a barra roda `/boost-setup statusline` de novo para pegar a correção.
- **macOS 15 (Sequoia) ou mais novo:** o "botão direito → Abrir" não libera mais programas sem assinatura. LEIA-ME, LEIA-ME-MAC e o aviso do site depois de baixar agora ensinam **Ajustes do Sistema → Privacidade e Segurança → Abrir Mesmo Assim** (e mantêm o botão direito para o macOS 14 ou anterior).
- No assistente, a ajuda "Onde fica a chave" não diz mais "variável do Windows" no Mac (com tradução nos 9 idiomas).
- **Restaurar backup no Mac:** as chaves dos MCPs voltavam como `${BOOST_...}` e o script mandava salvá-las no `~/.zshrc`, que o app do Claude no Mac não lê, então esses conectores não funcionavam no app. Agora o `restaurar.mjs` grava o valor na hora, lido do `~/.config/spark/segredos.sh`; MCP cuja chave ainda não foi salva fica esperando, e rodar a restauração de novo adiciona só ele. No Windows nada muda.
- boost-onboarding 0.9.1, boost-base 0.3.1, boost-backup 0.1.1.

## 0.22.2 — 2026-12-01

- **Abertura:** título "Sua IA pronta para trabalhar para você em minutos", frase nova e dois botões, um embaixo do outro: **Baixar para Windows** e **Baixar para Mac** (sem a linha "grátis para sempre").
- **Por que o Spark existe:** "Você não precisa entender de IA. Precisa que ela funcione.", com texto novo; os itens 4 e 5 do sem × com falam do que a IA faz por você e de dados confidenciais. A chave começa em "Com o Spark" e só troca sozinha a cada 30 segundos.
- **Login:** os botões Google, Outlook, Facebook, GitHub e X aparecem sempre; os que ainda não foram ligados no Supabase avisam que chegam em breve.

## 0.22.1 — 2026-12-01

- **Pagamento no ar com o Pro mensal:** migração do banco rodada no Supabase (plano `mensal` aceito) e as funções `pagamento` e `stripe-webhook` publicadas de novo.
- A chave secreta do Stripe é lida de `STRIPE_SECRET_KEY` ou, se não houver, do segredo `API STRIPE` (nome usado no painel do projeto).

## 0.22.0 — 2026-11-30

- **Primeira tela enxuta** (referências: Raycast, Warp e Cursor): só o título, uma frase, um botão "Baixar grátis" que já vem com o sistema de quem visita (Windows ou Mac, o outro num link discreto) e a faixa de ferramentas fechando a tela. Saíram o selo, a linha "funciona hoje com o Claude", os tamanhos e versões de sistema. A instrução de descompactar e o aviso do Windows/Mac só aparecem depois do clique em baixar.
- **Sem × com o Spark** centralizado, sem a janela ao lado; a demonstração do Spark preparando a IA foi para baixo dos 3 passos de "Como funciona".
- **Temas mais visuais:** cada tema vira uma telinha do app (barra lateral, mensagens e caixa de escrever), em mais fileiras, e uma linha com fundo animado, a sua foto, estilo das mensagens e claro/escuro. Novo título: "Escolha o visual da sua IA".
- **LGPD:** páginas de **Privacidade e cookies** e **Termos de uso** (português e inglês), links no rodapé e um aviso de cookies discreto no canto (só o essencial, sem rastreamento). O e-mail de contato vem de `contato` em `site/config.js` (falta preencher).

## 0.21.0 — 2026-11-30

- **O assistente separa o grátis do Pro.** Lê o plano da conta; no grátis, o topo mostra "Grátis · Assinar o Pro" e o que é do Pro (conectores com chave ou login, pagos ou com limites, fluxos prontos, anúncios, vídeo, backup, as skills do ofício e os níveis generoso e extremo) aparece com o selo 🔒 Pro, sem vir marcado, e oferece o upgrade ao clicar.
- **O servidor garante:** ao confirmar, confere o plano no Supabase com o acesso da conta e tira da instalação o que for do Pro (o acesso não vai para arquivo). Sem contas configuradas, libera tudo, como antes.
- Regras em `dados/planos.json`; explicação em `docs/PLANOS.md`. boost-onboarding 0.9.0.
- Site: o Painel Hoje entra no grátis; o Pro destaca backup e restauração.

## 0.20.0 — 2026-11-30

- **Plano grátis + Pro:** grátis (instalador, todos os temas, conectores gratuitos, economia básica de tokens e perfil), **Pro mensal R$ 19,90** ou **anual R$ 99,90** (as habilidades do ofício, todos os conectores com instalação guiada, economia completa, memória do negócio, painel completo, backup, comunidade) e **vitalício R$ 499**. O porquê e a tabela completa em `docs/PLANOS.md`.
- **Site:** os botões de baixar (grátis, Windows e Mac) foram para a abertura, no lugar de "Quero minha IA pronta" e "Ver como funciona"; o aviso do Windows/Mac virou uma linha só e a instrução de descompactar, uma nota com *. A demonstração do Spark preparando a IA fica ao lado do "sem × com o Spark", agora com 5 itens de cada lado. Planos em três cartões, com a chave mensal/anual. Nova dúvida: "O grátis é grátis mesmo?".
- **Pagamento:** o Pro mensal é uma assinatura mês a mês no Stripe (`pagamento` e `stripe-webhook`); cancelar volta para o grátis. Para o banco que já existe: `supabase/migracao-0.20-pro-mensal.sql`.
- Ainda falta: o assistente separar o que é do grátis e o que é do Pro (hoje libera tudo).

## 0.19.0 — 2026-11-30

- **Site reescrito como uma história** (Comece pelo Porquê): a promessa, por que o Spark existe (sem × com o Spark), como funciona em 3 passos, o que muda no dia a dia, planos, dúvidas e o "Deixa com a gente".
- **Copy nova em português e inglês**, sem números de quantidade: fala do que a pessoa ganha (limite rendendo mais, IA que faz e não só responde, tarefas inteiras num comando, fala do seu jeito, painel do dia, chaves seguras). Nova dúvida: "Vou gastar mais do meu limite?".
- **Animações:** entrada em cascata, janela que mostra o Spark preparando a IA, faixa de ferramentas rolando, chave sem/com o Spark que alterna sozinha, linha que se desenha entre os passos, medidor de economia, luz que segue o mouse nos cartões e brilho nos botões. Tudo desliga para quem pede menos movimento.
- Feito em HTML, CSS e JavaScript puros: sem framework, a página abre mais rápido.

## 0.18.4 — 2026-11-30

- Site: sai a faixa de números da abertura (conectores, habilidades, temas, idiomas) e a seção **Baixar** sobe para logo depois dela, também primeiro no menu.

## 0.18.3 — 2026-11-30

- **Entrar com Google, Outlook, Facebook, GitHub e X** na página de conta (entrar e criar conta). Cada botão aparece sozinho quando a rede é ligada no Supabase (o site pergunta ao `auth/v1/settings`).
- A conta criada pela rede já vem com o **nome** e a **foto** de lá: o nome vai para o perfil (se ainda não houver um) e a foto aparece no topo da conta.
- Passo a passo de cada rede em `docs/CONTAS-E-PAGAMENTOS.md`.

## 0.18.2 — 2026-11-30

- **Baixar pelo site:** seção **Baixar** com os botões **Baixar para Windows** e **Baixar para Mac**, a versão, a data e o tamanho de cada arquivo, e o comando sem aviso para quem vir o alerta do Windows ou do Mac. A página de conta leva para lá.
- `montar_release.py <versão> --site kit/site/baixar` gera `Spark-Windows.zip`, `Spark-Mac.zip` e `versao.json`; os zips vão só para o site (não entram no git) e são refeitos a cada versão.

## 0.18.1 — 2026-11-30

- **"We got you" agora fala a língua de cada um:** em português virou **"Deixa com a gente"** no site, no fim do assistente, no tutorial e no instalador do Mac. Em inglês continua "We got you", e os outros 8 idiomas do assistente ganharam a expressão deles ("Déjalo en nuestras manos", "On s’occupe de tout", "Ci pensiamo noi"…).
- boost-onboarding 0.8.1.

## 0.18.0 — 2026-11-30

- **Site para qualquer IA e qualquer país:** "Sua IA pronta para o seu trabalho em minutos". Os textos falam de IA em geral; o site diz com clareza que hoje funciona com o Claude e que ChatGPT, Gemini e Cursor estão chegando.
- **Português e inglês:** `site/i18n.js` traduz a página inicial e a de conta (incluindo mensagens de erro e de pagamento). Abre no idioma do navegador e tem um botão de idioma ao lado do Entrar.
- **Tema claro e escuro:** botão ao lado do idioma; abre no escuro e lembra a escolha.
- "O que vem" virou **Recursos**; os 6 recursos ficam em 3 + 3, e os 4 passos de "Como funciona" numa linha só.

## 0.17.1 — 2026-11-30

- **No ar:** projeto `spark` no Supabase (São Paulo) com o banco e as três funções publicadas, site em `spark-claude.vercel.app`, webhook e portal do cliente do Stripe em modo de teste.
- **Mercado Pago desligado** no site por enquanto: a página de conta cobra só pelo Stripe. O código continua no kit; para voltar com Pix, boleto e parcelamento, ponha `mercadopago: true` em `site/config.js` e os segredos `MP_*` no Supabase.

## 0.17.0 — 2026-11-30

- **Mercado Pago para o Brasil**, ao lado do Stripe (que fica para pagamentos internacionais):
  - na página de conta, a pessoa escolhe **Brasil** (Pix, boleto ou cartão em até 12x) ou **Internacional** (cartão de qualquer país);
  - a função `pagamento` cria a preferência do Checkout Pro com o preço definido no servidor e o parcelamento (segredo `MP_PARCELAS`, padrão 12);
  - nova função `mercadopago-webhook`: confere a assinatura do aviso (`x-signature`), busca o pagamento na API e só libera o plano se a situação, o valor e a moeda baterem; estorno e chargeback tiram o plano;
  - no Mercado Pago o anual é um pagamento por ano: renovar antes de vencer soma mais um ano, sem perder dias.
- `assinaturas` guarda a origem do plano (`stripe` ou `mercadopago`); a tabela de avisos virou `eventos_pagamento`.
- O vitalício no site mostra "até 12x no cartão"; o passo a passo do Mercado Pago está em `docs/CONTAS-E-PAGAMENTOS.md`.

## 0.16.0 — 2026-11-30

- **Contas no Supabase** (no lugar do servidor próprio da Vultr, que saiu):
  - `supabase/esquema.sql`: perfis, assinaturas, comunidade e eventos do Stripe, todos com RLS (cada pessoa vê só o que é dela; a comunidade só abre com plano ativo; no máximo 10 posts por hora);
  - login por e-mail e senha, confirmação por e-mail, recuperar senha e Google (opcional);
  - o assistente do instalador pede login quando o `marca.json` tem `"supabase"`; a sessão fica só na aba.
- **Planos e pagamento pelo Stripe**, em `supabase/functions/`:
  - `pagamento` abre o Checkout do Stripe (anual R$ 99,90/ano com renovação; vitalício R$ 499 uma vez) e o portal do cliente (trocar o cartão, faturas, cancelar);
  - `stripe-webhook` confere a assinatura de cada aviso do Stripe e é o único que muda o plano de alguém;
  - os dados do cartão são digitados só nas páginas do Stripe.
- **Página de conta do site** (`site/conta.html`): entrar ou criar conta, o plano, **Configurações da conta** (nome, cartão e assinatura) e a comunidade.
- O preço do anual no site passa a ser R$ 99,90.
- Passo a passo para ligar tudo em `docs/CONTAS-E-PAGAMENTOS.md`. O Stripe no Brasil não parcela nem aceita PayPal: o documento explica as alternativas.

## 0.15.0 — 2026-11-30

- **Instalar sem o aviso "O Windows protegeu o computador":** um comando no PowerShell (`kit/instalador/instalar-windows.ps1`) baixa a versão mais nova da página de Releases, descompacta em `Downloads\Spark Instalador vX.Y.Z` e abre o instalador. O SmartScreen só avisa sobre arquivos baixados pelo navegador, então por esse caminho o aviso não aparece. No Mac, o mesmo com `kit/instalador/instalar-mac.sh`, que também evita o bloqueio do Gatekeeper.
- **Nomes que dizem o sistema:** `Spark para Windows.exe` e `Spark para Mac.command`.
- **Zip de cada versão com o número na pasta:** `kit/instalador/montar_release.py` gera `Spark-Instalador-vX.Y.Z.zip`, que abre a pasta `Spark Instalador vX.Y.Z` (com os dois instaladores, o LEIA-ME e o kit), publicado em Releases.
- LEIA-ME com os comandos como caminho principal e o download pelo navegador como alternativa.

## 0.14.1 — 2026-11-30

- **Repositório simplificado:** na raiz ficam só o `LEIA-ME.md`, o `Spark.exe` (Windows), o `Spark.command` (Mac) e a pasta `kit`, com todo o resto. Quem baixa o zip do GitHub já recebe os instaladores prontos para usar.
  - o `Spark.exe` passa a ir no repositório, compilado por `kit/instalador/montar.ps1` (com `-Pacote`, ele também monta a pasta de entrega com os instaladores offline);
  - o `Spark.command` vai com a permissão de execução gravada no git, então abre no Mac sem o `chmod`;
  - o catálogo da raiz (`.claude-plugin/marketplace.json`) é gerado a partir do `kit/.claude-plugin` por `kit/instalador/sincronizar-catalogo.mjs`, para `claude plugin marketplace add Yadyyace1/spark` continuar funcionando.
- **LEIA-ME novo:** baixar, instalar no Windows e no Mac, o assistente, os módulos, os comandos, atualizar e problemas comuns.
- O `cloud-init.yaml` baixa a API de `kit/server/`. A descrição do boost-criacao agora diz 29 skills.

## 0.14.0 — 2026-11-28

- **Assistente em 10 idiomas:** português, inglês, espanhol, francês, alemão, italiano, japonês, chinês, coreano e russo.
  - **seletor de idioma:** fica no topo e na tela de login; na primeira visita usa o idioma do computador;
  - **o que é traduzido:** a interface, as perguntas, o catálogo, as skills e os temas;
  - **como foi gerado:** `scripts/traduzir.mjs` traduz uma vez com o Claude Haiku, sem ferramentas, e grava em `dados/i18n/<idioma>.json`, que vai no kit.
- **Login antes das configurações:**
  - telas de entrar e criar conta, com a sessão só na aba aberta e o botão Sair;
  - aparece quando o Spark tem servidor de contas (`"api"` no `marca.json` ou `SPARK_API`);
  - o assistente só libera esse endereço na política de segurança (CSP).
- **API de contas** (`server/spark-api.mjs`): Node 24 sem dependências, SQLite, scrypt, sessões assinadas e que dá para revogar, limite contra força bruta e CORS só do assistente local. Passou em 16 testes.
- **Servidor na Vultr São Paulo (GMT-3), pronto para criar:**
  - `server/cloud-init.yaml` instala Node, Caddy (HTTPS), firewall e backup diário;
  - `server/criar-servidor.ps1` mostra o preço oficial (vc2-1c-1gb, US$ 5/mês) e só cria com `-Confirmar`.

## 0.13.0 — 2026-11-28

- **Repositório renomeado para `Yadyyace1/spark`.** O GitHub redireciona o endereço antigo, e o kit dentro do Claude continua com o nome técnico `claude-boost`. O plano entende que `Yadyyace1/spark` é o mesmo kit e não tenta registrar de novo.
- **boost-painel (0.5.0), painel Hoje redesenhado:**
  - cabeçalho com a saudação e 3 números (conversas, projetos e lembretes);
  - abas Hoje, Comandos, Arquivos e Visual;
  - seções em cartões com borda;
  - guia de comandos enxuto, com a descrição ao lado e as suas skills;
  - o `/guia` abre direto na aba Comandos.
- **Assistente:**
  - 12 avatares ilustrados em SVG: faísca, gato, raposa, panda, robô, fantasma, astronauta, alien, sapo, coruja, dragão e unicórnio;
  - seletor maior, com um leve giro;
  - o exemplo do campo do nome agora é neutro.

## 0.12.0 — 2026-11-27

- **Versão para Mac:** `instalador/mac/Spark.command`, que abre com dois cliques no Terminal. Ele faz o mesmo que o Spark.exe:
  - Homebrew, Git, Node.js e uv;
  - o Claude Code pelo instalador oficial, com uma segunda tentativa;
  - o login, a troca de kit antigo (com confirmação) e o assistente;
  - confirmações em janelas do macOS e o fim com "We got you".
- O zip do Mac é montado por `instalador/montar_mac.py`, que grava a permissão de execução. O script foi testado numa simulação de ponta a ponta, não num Mac de verdade.
- **Assistente no Mac:**
  - o PATH inclui o Homebrew (`/opt/homebrew/bin` e `/usr/local/bin`);
  - as chaves ficam em `~/.config/spark/segredos.sh` (permissão 600), carregado pelo `~/.zshrc`;
  - comandos com `${CHAVE}` gravam o valor na hora, porque o app do Claude no Mac não lê as variáveis do terminal.
- **Licenças:** o LEIA-ME do Windows lista as licenças e o código-fonte do Git, do Node.js e do uv, que vão no pacote.

## 0.11.0 — 2026-11-27

- **Catálogo com 104 itens.** Entram 5 IAs com MCP oficial: Pollinations (grátis, sem conta), Picsart (140+ modelos), Recraft (imagem e vetor), Magnific (aumentar e refinar) e Civitai (modelos da comunidade). Elas se somam a Higgsfield, PixelLab, Tripo, ElevenLabs, Perplexity e Replicate.
- **boost-criacao (0.3.0), 29 skills.** As novas: `prompt-imagem-video`, `traducao`, `precificacao` e `rotina-semanal`.
- **boost-painel (0.4.0):** **guia de comandos** na barra lateral (conversa, ajustes e Spark; um clique escreve o comando), o comando `/guia` e um botão no painel da página de criar.
- **Docs:** `docs/SERVIDOR-VULTR.md` com a proposta de servidor em São Paulo (para que serve, menor custo e passo a passo). Não foi contratado.

## 0.10.0 — 2026-11-27

- **Catálogo de 84 para 99 itens:**
  - conectores do diretório do Claude: Adobe, Affinity, Ableton, Splice, SketchUp, Squarespace, Tines e Spotify;
  - MCPs oficiais da Meta: WhatsApp Business e Instagram/Facebook;
  - outras IAs e buscas: Perplexity, Replicate, Jina AI e Brave Search;
  - o roteiro "Atendente de IA no WhatsApp".
- **8 áreas novas** (24 no total): imobiliário, fitness, beleza, restaurante, arquitetura, contabilidade, RH, eventos e turismo.
- **boost-criacao (0.2.0), 25 skills.** As novas: `bot-whatsapp` (atendente pela API oficial da Meta + n8n + Claude, com passagem para humano e regras da Meta e da LGPD), `respostas-atendimento`, `proposta-comercial`, `briefing-cliente`, `analise-concorrencia`, `anuncio-imovel`, `cardapio-promocoes` e `planilha-inteligente`.
- **boost-temas (0.2.0):**
  - 3 temas com fundo animado: Aurora, Noite estrelada e Spark (faíscas);
  - **fundo próprio**: do tema, cor, degradê, **foto** (vira mosaico vetorial no navegador; o app não aceita imagens) ou nenhum;
  - **estilo das mensagens**: padrão, bolhas ou cartões.
- **Assistente:** a seção "Fundo e estilo" na Aparência tem prévia ao vivo e a opção de mostrar ou não o painel na página de criar. O servidor só grava o fundo com foto em `~/Spark/fundo.svg` se for um SVG feito de retângulos.

## 0.9.0 — 2026-11-27

- **boost-criacao (0.1.0, novo): Spark: criação**, 17 skills em português:
  - vídeo e roteiro: `roteiro-video`, `roteiro-youtube`, `roteiro-live`;
  - redes sociais: `ideias-conteudo`, `calendario-conteudo`, `legenda-redes`, `carrossel`, `post-linkedin`;
  - texto: `revisar-texto`, `email-profissional`, `copy-vendas`, `artigo-seo`, `resumo-reuniao`;
  - aprender e usar melhor o Claude: `estudo-ativo`, `plano-de-aula`, `melhorar-prompt`, `primeiros-passos`.
- **Assistente: etapa Skills** depois da Personalização. Os cartões vêm marcados conforme a área e as tarefas, com filtros por categoria e "só as recomendadas". As escolhidas são copiadas para `~/.claude/skills`; o plano só aceita ids do índice, nunca um caminho vindo da página.
- **boost-painel (0.3.0):**
  - o painel Hoje aparece na **página de criar**, acima da caixa de mensagem, numa conversa nova: pedido, atalhos, skills de um clique e uso do limite; some quando a conversa começa;
  - a barra lateral ficou mais enxuta e só abre sozinha se a pessoa pedir.
- **Corrigido:** o assistente buscava `ambiente.json` e `respostas.json` sem o código secreto (desde a 0.8.0) e perdia a detecção do que já estava instalado e as respostas pré-preenchidas.

## 0.8.1 — 2026-11-27

- **Erros da instalação corrigidos:**
  - "o termo 'claude' não é reconhecido": o servidor do assistente montava o PATH só pelo registro, e o Claude Code fica em `~\.local\bin`. Agora entram também o `~\.local\bin`, o npm global, o bun e o cargo; e o `Spark.exe` põe o `~\.local\bin` no PATH do usuário se faltar;
  - o núcleo falhava ao registrar o kit pelo GitHub quando o `settings.json` já tem o `claude-boost` em `extraKnownMarketplaces` (o plano pula esse passo com o kit já registrado);
  - num Claude novo, o plano registra antes o catálogo oficial de plugins da Anthropic;
  - o Claude Code tenta instalar de novo se a primeira tentativa falhar.
- **Registro das execuções:** cada comando vai para `execucao.log` na pasta da sessão (`~/.claude/boost-onboarding/<data>`), para diagnosticar sem print.
- **Instaladores no pacote:** `instalador/baixar-pacotes.ps1` baixa o Git, o Node.js LTS e o uv das fontes oficiais (confere o SHA-256) para `pacotes\`; o `Spark.exe` usa esses antes do winget. O uv passou a ser instalado junto com o Git e o Node.
- **Personalização em carrossel:** três cartões, o do meio em destaque e os dos lados menores, com blur e luz baixa; gira pelas setas, pelo teclado, arrastando ou clicando no cartão do lado, e avança sozinho depois de um Spark.

## 0.8.0 — 2026-11-26

- **Nova marca: Spark.** O kit passa a se chamar Spark, com ícone novo (uma faísca âmbar). Os nomes técnicos (`boost-*`, `claude-boost`) continuam iguais, para não quebrar o que já está instalado. As pastas viram `~/Spark/Backups` e `~/Spark/Caixa de entrada`.
- **Instalador `Spark.exe`** redesenhado: cabeçalho com degradê, etapas em cartões com animação de carregamento, botão arredondado, registro em "Ver detalhes" (abre sozinho se der erro). Sai em `Spark - Instalador`.
- **boost-onboarding (0.6.0):**
  - **Aba Personalização** (no lugar do Descobrir): o catálogo inteiro em cartões lado a lado, sem rolar a página; filtros de busca, ordem, origem, tipo, custo, dificuldade e categoria; **vibed** (o quanto combina com você, aprendendo com cada escolha) e **Spark score** (a nota geral); **inventário** à direita com os extras escolhidos, peso no limite e custo.
  - **Catálogo de 52 para 84 itens:** conectores oficiais (Asana, Linear, Atlassian, monday, ClickUp, Box, Fireflies, HubSpot, Intercom, PayPal, Square, Cloudflare, Sentry, Netlify, Webflow, Hugging Face, Zapier) e MCPs (Shopify, Chrome DevTools, Memória, Fetch, Git, Hora, Pensamento em etapas, Desktop Commander, Exa, transcrição do YouTube, ElevenLabs, Apify, Pipedream, WhatsApp não oficial). Os que pedem conferência na hora vêm marcados.
  - **6 áreas novas:** e-commerce, atendimento e vendas, saúde, educação, música e áudio, IA e automação. A área aceita quantas opções a pessoa quiser.
  - **5 níveis de gasto de tokens**, de "economia máxima" ao **modo extremo** (uso total do Claude: teto de 60 mil tokens, o dobro de recomendações e regras no CLAUDE.md para usar o modelo mais capaz e subagentes). No plano grátis, o CLAUDE.md volta para "economizar".
  - **Aparência:** os temas simulam o app do Claude de verdade (barra lateral, conversa, caixa de mensagem e o cenário animado), com prévia grande no claro e no escuro; a tela do assistente assume as cores do tema escolhido.
  - **Instalação:** chat de **suporte** flutuante (dúvidas comuns na hora; perguntas livres vão para o Claude da própria pessoa, sem ferramentas nem conectores); **observações** por item (caixinha que abre o campo; vão para `observacoes.md` da sessão); botões **?** com explicações; tela final **"We got you."**
  - **Tutorial** de boas-vindas (abre na primeira visita e volta pelo ? do topo), **ícones de usuário** e animações com `motion`.
  - **Erros corrigidos:** o "Spark (núcleo)" falhava porque tentava registrar o kit pelo GitHub com o kit local já registrado (agora o plano pula esse passo); `winget` sem os aceites automáticos travava escondido; "já instalado" em português contava como erro; a regra de horas de uso passava por cima do modo extremo no plano Max; JSON com BOM (Bloco de Notas) quebrava o plano.
  - **Segurança:** o servidor local confere o `Host` (contra DNS rebinding), exige o código secreto também nas leituras de dados pessoais, manda cabeçalhos de segurança (CSP, nosniff, sem iframe), compara o código em tempo constante e valida nomes de variável; nomes com aspas curvas não quebram mais o comando do PowerShell.

## 0.7.1 — 2026-11-26

- **Instalador:** agora se chama **Boost.exe**, com ícone próprio (um raio âmbar num quadrado escuro, gerado por `instalador/gerar_icone.py`) no arquivo, na janela e no título. O `montar.ps1` tira da pasta o .exe com o nome antigo.
- **boost-onboarding:** a pergunta "Com o que você trabalha?" aceita quantas áreas a pessoa quiser.

## 0.7.0 — 2026-11-26

- **Instalador para Windows** (`instalador/`): `Instalar Claude Boost.exe`, compilado com o compilador C# que já vem no Windows (`montar.ps1` monta a pasta com o .exe e o kit). Ele:
  - confere e instala o Git, o Node.js e o Claude Code, pedindo confirmação;
  - abre o login (`claude auth login`) se precisar;
  - registra o kit da própria pasta (troca um kit antigo, com confirmação);
  - abre o assistente.
- **boost-onboarding (0.5.0):**
  - **modo instalação** (`scripts/instalar.mjs`, `assistente.mjs --instalar`): depois da confirmação, a página instala tudo com a pessoa:
    - "instalar os automáticos";
    - chaves salvas no computador por um campo protegido (nunca no chat);
    - logins com botão para a página certa;
    - aplicação do CLAUDE.md, com backup;
  - **segurança:** o servidor local só aceita pedidos com o código secreto da execução e só roda comandos do plano gerado por ele.
- **boost-painel (0.2.0):** virou o menu inicial:
  - campo "O que vamos criar hoje?", que envia o pedido;
  - métricas (conversas do dia, projetos, lembretes e uso);
  - projetos recentes;
  - **caixa de arquivos** (`~/Claude Boost/Caixa de entrada`, com "Analisar os arquivos");
  - **Personalizar o Claude** (tema com um clique, modelo, compactar, nova conversa, configurações, conectores, backup e restaurar).
- **boost-backup (0.1.0, novo):** `/backup` e `/restaurar`:
  - guarda settings, CLAUDE.md, memórias, skills, agentes, comandos, mods, marketplaces, plugins e MCPs num arquivo;
  - as chaves viram `${VARIAVEL}`, então o arquivo não expõe segredos;
  - a restauração simula antes, guarda o que sobrescrever e reinstala plugins e MCPs.

## 0.6.0 — 2026-11-25

- **boost-temas (0.1.0, novo):** 7 temas para o app do Claude, feitos como mod (`$.theme.set`):
  - Âmbar, Synthwave, Floresta, Oceano, Caderno, Grafite e Azul Royal, todos claro e escuro (o Synthwave só escuro);
  - Synthwave e Oceano com cenário animado lento (SVG);
  - todas as paletas passam no verificador de contraste do app;
  - `/tema <nome>` troca o tema e salva a escolha; o tema e o cenário também mudam em `/config`.
- **boost-painel (0.1.0, novo):** painel **Hoje** ao lado do chat, para a tela inicial virar um dashboard:
  - saudação com o nome da pessoa;
  - barras do contexto e dos limites de 5 horas e da semana;
  - atalhos de um clique;
  - lembretes salvos entre sessões (`/lembrete`) e dica do dia;
  - `/painel` abre o painel.
- **boost-onboarding (0.4.0):**
  - **Modo claro e escuro** no assistente, com 7 cores de destaque e 4 fundos.
  - **Etapa Aparência:** escolha do tema do Claude com miniaturas reais, do painel Hoje com prévia e atalhos sugeridos pela área, e do visual do assistente.
  - **Etapa Descobrir:** os opcionais em cartas para deslizar, com um algoritmo que aprende com cada escolha.
  - **Plano:** já configura o tema e o painel (`claude plugin configure --values-stdin`).

## 0.5.0 — 2026-11-25

- **boost-onboarding (0.3.0):**
  - **Interface nova** em React + shadcn/ui (Vite, Tailwind v4, ícones lucide), servida já compilada pelo servidor Node.
  - **6 etapas**, com ícone grande e o "por que perguntamos" em cada uma.
  - **Ícones** em todas as opções e chips.
  - **Recomendação:** retrato do perfil, grade "o que o seu Claude vai ganhar", abas, busca, painel de detalhes com os passos de instalação e resumo fixo com barras de orçamento e de tokens.
  - **Revisão** em linha do tempo.
  - **Respostas salvas** no navegador.
  - **Etapa nova "Seu Claude hoje"** (onde usa, plano, experiência com o Claude Code, horas por dia, equipe, idioma, autonomia e objetivo para os próximos 30 dias): o plano e as horas ajustam a economia de tokens, e idioma, autonomia, equipe e objetivo entram no CLAUDE.md pessoal.
  - **Área "Streaming e lives":** OBS, Twitch CLI, cortes da live, overlays, VTuber e Blender.
  - **Perfis prontos** (`--respostas`).

## 0.4.0 — 2026-11-25

- **boost-onboarding (0.1.0, novo):** onboarding guiado para vender como serviço. A skill `/onboarding` detecta o PC e abre um assistente local no navegador (tema escuro, 3 etapas de perguntas). Um algoritmo explicável recomenda, entre 43 itens do catálogo, os conectores, plugins, MCPs e instaladores certos para a pessoa, com custo por mês, peso em tokens e o "por quê" de cada um. A pessoa ajusta a seleção, e o Claude gera o plano de instalação e o CLAUDE.md pessoal e instala item por item, com OK e sem segredos no chat. A marca é trocável em `dados/marca.json`.

## 0.3.0 — 2026-11-25

Material novo, escrito com as nossas palavras a partir de referências que o João juntou.

- **boost-ads (0.1.0, novo):** módulo de tráfego pago na Meta com 7 skills: `diagnostico-campanha` (acha o primeiro gargalo do funil e decide escalar, manter, ajustar ou pausar), `metas-trafego` (CPA máximo, ROAS de equilíbrio, CPL, custo por conversa e 3 cenários), `estrutura-campanha` (modelos, protocolo de teste, checklist pré-lançamento, padrão de nomes), `criativos-ads` (matriz de 5 dimensões, 8 a 12 conceitos), `copy-anuncio` (5 variações por ângulo), `auditor-politicas` (semáforo de risco pela Meta e pelo Provimento 205/2021 da OAB) e `relatorio-cliente` (com versão para WhatsApp). O README do módulo ensina a ligar o MCP oficial da Meta.
- **boost-base (0.3.0):** skill `checagem-lancamento`, com 20 verificações de segurança antes de publicar um app, e indicação do plugin oficial `claude-security` e do `/security-review`. O `/diagnostico` e a skill `conectores` passam a citar o boost-ads e o conector da Meta.
- **boost-web (0.2.0):** skill `referencias-ui` (Bencho, MicroKit, Godly, regras de microinteração) e o pstack como opcional de terceiros.
- **boost-design (0.3.0):** skill `game-juice` (as 8 etapas de um golpe com impacto) usando o `vfx_workbench` do PixelLab.
- **Docs:** guia de instalação com o boost-ads.

## 0.2.0 — 2026-11-25

Ferramentas testadas na máquina do João. Cada pessoa instala as suas: elas não vêm embutidas no kit.

- **boost-base (0.2.0):** a skill `economia-tokens` e o guia passam a recomendar o **ccusage** (medir antes e depois), o **rtk** (saída de comandos 52% menor no `git log`/`git diff`; reiniciar o app depois de instalar) e o **Graphify** (`/graphify .` em projetos grandes). Nova seção sobre mods (a skill `plugin-authoring`; nome de plugin não pode começar com `claude-`).
- **boost-video (0.2.0):** auto-editor (cortar silêncio, conferir o SHA-256), plugin oficial **HyperFrames** (cerca de 2,7 mil tokens fixos por sessão, como desligar, telemetria, fontes que passam no lint), o kit grátis auto-editor + Whisper + HyperFrames + pasta de marca, e voz clonada local (Chatterbox Multilingual).
- **boost-design (0.2.0):** fluxo 3D opcional com Tripo + Three.js + HyperFrames (a API é paga; no plano grátis os modelos são públicos e sem uso comercial).
- **Docs:** o roteiro e a ficha de cliente registram o consumo pelo `ccusage daily`, antes e depois.

## 0.1.0 — 2026-11-25

Primeira versão.

- **boost-base:** skills `economia-tokens`, `setup-windows`, `conectores`; comandos `/diagnostico` (onboarding + CLAUDE.md pessoal) e `/boost-setup` (checagem + status line); status line sem dependências (`scripts/statusline.sh`); MCP context7.
- **boost-design:** Photopea e PixelLab (chave opcional via `claude plugin configure`), skill `fluxo-design`.
- **boost-video:** skill `receitas-video` (FFmpeg + Whisper local).
- **boost-web:** Playwright e Chrome DevTools, skills `testar-site` e `deploy-vercel`.
- **boost-dados:** TradingView, skills `planilhas-relatorios` e `analise-mercado`.
- Docs: guia de instalação, roteiro de consultoria, modelo de ficha de cliente.
