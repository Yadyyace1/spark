# ✦ Spark — Leia-me

O Spark deixa o seu **Claude** pronto para trabalhar: instala o Claude Code, faz o login e abre um assistente no navegador. O assistente pergunta como você trabalha, recomenda conectores, plugins e skills, e instala tudo. Você só confirma e entra nas suas contas.

```
LEIA-ME.md               ← este arquivo
Spark para Windows.exe   ← instalador para Windows
Spark para Mac.command   ← instalador para Mac (macOS; não roda no iPhone/iPad)
kit/                     ← todo o resto (plugins, skills, temas, painel, documentação)
```

> Durante a instalação, mantenha o instalador e a pasta `kit` **juntos**: o instalador usa a pasta que está ao lado dele. No fim, o kit fica guardado numa pasta fixa (`~/.spark/kit`, que no Windows é `%USERPROFILE%\.spark\kit`) e a pasta baixada pode ser apagada.

---

## 1. Instalar no Windows (recomendado: sem nenhum aviso)

1. Aperte a tecla **Windows**, digite **PowerShell** e abra.
2. Cole este comando e aperte **Enter**:

   ```powershell
   irm https://raw.githubusercontent.com/Yadyyace1/spark/main/kit/instalador/instalar-windows.ps1 | iex
   ```

3. Ele baixa a versão mais nova para **Downloads\Spark Instalador vX.Y.Z** e abre o instalador sozinho. Clique em **Começar**. O Spark:
   - confere o Git e o Node.js e instala o que faltar (pergunta antes);
   - instala o Claude Code, se ainda não tiver;
   - abre o login da sua conta do Claude;
   - guarda o kit na pasta fixa do Spark (`~/.spark/kit`) e registra o kit no seu Claude;
   - abre o assistente no navegador.

**Prefere baixar pelo navegador?** Em [Releases](https://github.com/Yadyyace1/spark/releases/latest), baixe **Spark-Instalador-vX.Y.Z.zip**, descompacte (botão direito → *Extrair tudo*) e dê dois cliques em **Spark para Windows.exe**. Nesse caso o Windows mostra *"O Windows protegeu o computador"* na primeira vez: clique em **Mais informações** → **Executar assim mesmo**. O aviso aparece porque o programa ainda não tem assinatura digital paga; o comando acima não passa por ele.

## 2. Instalar no Mac (recomendado: sem nenhum aviso)

1. Abra o **Terminal** (Cmd + Espaço, digite *Terminal*).
2. Cole este comando e aperte **Enter**:

   ```bash
   curl -fsSL https://spark-claude.vercel.app/mac.sh | bash
   ```

3. Ele baixa a versão mais nova para **Downloads/Spark Instalador vX.Y.Z** e abre o instalador numa janela nova do Terminal. Se o Mac já tinha bloqueado o zip baixado pelo navegador, rode o comando mesmo assim: ele baixa de novo, sem o bloqueio. O Spark instala o que faltar (Homebrew, Git, Node.js, uv e Claude Code), faz o login, registra o kit e abre o assistente. O Homebrew pede a senha do Mac.

**Prefere baixar pelo navegador?** No site ou em [Releases](https://github.com/Yadyyace1/spark/releases/latest), baixe o zip e abra a pasta. Na primeira vez o Mac bloqueia o **Spark para Mac.command** (*"A Apple não pôde verificar..."*), porque ele ainda não tem a assinatura paga da Apple:

- **macOS 15 (Sequoia) ou mais novo:** dê dois cliques nele e clique em **OK** (ou **Concluído**), nunca em *Mover para o Lixo*. Abra **Ajustes do Sistema → Privacidade e Segurança**, role até o fim e clique em **Abrir Mesmo Assim** (o Mac pede a sua senha).
- **macOS 14 ou mais antigo:** clique com o **botão direito** nele → **Abrir** → **Abrir**.

## 3. No assistente (navegador)

1. Responda as perguntas sobre o seu trabalho.
2. Escolha o visual, os conectores e as skills.
3. Clique em **Confirmar e instalar**:
   - **Instalar os automáticos** instala de uma vez o que não precisa de você;
   - chaves de serviços (PixelLab, GitHub...) você cola num campo protegido e elas ficam **só no seu computador**;
   - logins e conectores têm um botão **Abrir** que leva à página certa.
4. No fim, **feche e abra de novo o app do Claude**.

Dica: um arquivo `perfil.json` ao lado do instalador deixa as respostas já preenchidas.

---

## O que vem no kit

Você instala só o que usa: cada módulo ligado ocupa espaço na memória do Claude (gasta tokens). O assistente já recomenda os certos para você.

| Módulo | Para quem | O que traz |
|---|---|---|
| **boost-onboarding** | quem está começando | o assistente no navegador (`/onboarding`), que recomenda e instala tudo |
| **spark-agente** | donos de negócio e autônomos | o Claude vira o **Spark**: conhece o seu negócio, toca a lista de tarefas, faz o resumo do dia e tem especialistas de atendimento, marketing e financeiro |
| **boost-base** | todo mundo | economia de tokens, setup no Windows, `/diagnostico` (monta o seu perfil), `/boost-setup`, guia de conectores, checagem de segurança antes de lançar um app, barra de status |
| **boost-painel** | todo mundo | o painel **Hoje** ao lado do chat: pedido rápido, métricas, projetos, arquivos, visual e lembretes. A engrenagem mostra, esconde e edita cada parte |
| **boost-temas** | todo mundo | temas para o app do Claude, claros e escuros, alguns com fundo animado, e 14 ícones para o app no Windows |
| **boost-backup** | todo mundo | as suas configurações num arquivo só, para trocar de conta ou de computador |
| **boost-criacao** | todo mundo | 29 skills em português: vídeo, roteiros, redes sociais, textos, atendimento e WhatsApp, vendas, estudo, rotina |
| **boost-design** | arte, posts, pixel art, jogos | Photopea (grátis), PixelLab (chave própria), 3D opcional, *game juice* |
| **boost-video** | quem edita vídeo | cortar, legendar, comprimir, transcrever (Whisper), cortar silêncio |
| **boost-web** | quem tem site | testar e depurar sites, publicar na Vercel, referências de interface |
| **boost-dados** | planilhas e mercado | planilhas, relatórios, dados de mercado (não é recomendação de investimento) |
| **boost-ads** | tráfego pago | Meta Ads: diagnóstico, metas, estrutura, criativos, textos, políticas (Meta e OAB) e relatório |
| **spark-processos** | consultores, indústria, engenharia de produção | mapa do processo, OEE, takt e gargalo, o que automatizar primeiro e o retorno, agentes e subagentes, projeto e proposta, com 4 especialistas |
| **spark-game** | quem quer passar o tempo | o **Spark Arcade**: quatro minijogos ao lado do chat, enquanto o Claude trabalha |

## Comandos para usar no Claude

| Comando | O que faz |
|---|---|
| `/guia` | mostra todos os comandos e as suas skills |
| `/painel` | abre o painel Hoje (`/painel ajustes` mostra, esconde e edita as partes dele) |
| `/tema` | troca o visual do app (`/tema` sozinho lista os temas) |
| `/icone` | troca o ícone do app do Claude (só no Windows) |
| `/lembrete` | cria um lembrete |
| `/conhecer` | ensina o seu negócio para o Spark, em 5 minutos |
| `/tarefas` e `/bom-dia` | a lista de tarefas do Spark e o resumo do dia |
| `/rotinas` | agenda o Spark para preparar coisas sozinho |
| `/consultoria` | conduz um caso de processos e automação, da primeira conversa à proposta (precisa do spark-processos) |
| `/jogo` | abre o Spark Arcade |
| `/backup` e `/restaurar` | salvam e trazem de volta as suas configurações |
| `/onboarding` | abre o assistente de novo, para instalar ou trocar alguma coisa |

---

## Atualizar

Rode de novo o mesmo comando do passo 1 (Windows) ou 2 (Mac): ele baixa a versão nova, atualiza o kit na pasta fixa do Spark e os plugins que você já tem, e mantém as suas escolhas. Uma versão mais velha rodada por cima de uma mais nova não rebaixa o kit.

## Instalar só os plugins pelo Claude Code (opcional)

Para quem já usa o Claude Code e prefere comandos:

```powershell
claude plugin marketplace add Yadyyace1/spark
```

```powershell
claude plugin install boost-onboarding@claude-boost
```

Depois, dentro do Claude Code, digite `/onboarding`. O passo a passo completo está no [guia de instalação](kit/docs/GUIA-INSTALACAO.md).

## Segurança

- **Nenhuma chave ou senha fica neste repositório.** Cada pessoa usa as próprias contas, e as chaves ficam guardadas só no computador dela.
- O Claude **pergunta antes** de instalar programas, enviar mensagens, gastar crédito ou mudar configurações.

## Problemas comuns

| O que aconteceu | O que fazer |
|---|---|
| "Não achei a pasta kit" | o instalador saiu de perto da pasta `kit`: deixe os dois na mesma pasta |
| O Windows mostrou "O Windows protegeu o computador" | use o comando do passo 1, ou **Mais informações** → **Executar assim mesmo** |
| O Mac não abre o Spark para Mac.command | use o comando do passo 2, ou **Ajustes do Sistema → Privacidade e Segurança → Abrir Mesmo Assim** (no macOS 14 ou anterior: botão direito → **Abrir**) |
| O tema ou o painel não apareceram | feche e abra de novo o app do Claude |
| A instalação parou no meio | abra o instalador de novo: ele continua de onde parou |

---

<sub>Para quem mantém o Spark: o `Spark para Windows.exe` é gerado por `kit/instalador/montar.ps1` (que também atualiza o catálogo `.claude-plugin/` da raiz, usado pela instalação pelo terminal), e o zip do Mac por `kit/instalador/montar_mac.py`. O histórico de versões está em [kit/CHANGELOG.md](kit/CHANGELOG.md).</sub>
