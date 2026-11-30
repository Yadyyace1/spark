# ✦ Spark — Leia-me

O Spark deixa o seu **Claude** pronto para trabalhar: instala o Claude Code, faz o login e abre um assistente no navegador. O assistente pergunta como você trabalha, recomenda conectores, plugins e skills, e instala tudo. Você só confirma e entra nas suas contas.

```
LEIA-ME.md      ← este arquivo
Spark.exe       ← instalador para Windows
Spark.command   ← instalador para Mac
kit/            ← todo o resto (plugins, skills, temas, painel, documentação)
```

> Mantenha o instalador e a pasta `kit` **sempre juntos**: o instalador usa a pasta que está ao lado dele.

---

## 1. Baixar

1. Nesta página do GitHub, clique no botão verde **Code** → **Download ZIP**.
2. **Descompacte** o zip (clique com o botão direito → *Extrair tudo* no Windows; dois cliques no Mac).
   Não rode o instalador de dentro do zip.

## 2. Instalar no Windows

1. Abra a pasta descompactada e dê dois cliques em **Spark.exe** (o ícone da faísca).
2. Se aparecer *"O Windows protegeu o computador"*: clique em **Mais informações** → **Executar assim mesmo**.
   (O programa ainda não tem assinatura digital; isso só aparece na primeira vez.)
3. Clique em **Começar**. O Spark:
   - confere o Git e o Node.js e instala o que faltar (pergunta antes);
   - instala o Claude Code, se ainda não tiver;
   - abre o login da sua conta do Claude;
   - registra o kit no seu Claude;
   - abre o assistente no navegador.

## 3. Instalar no Mac

1. Abra a pasta descompactada.
2. Na primeira vez: clique com o **botão direito** em **Spark.command** → **Abrir** → **Abrir**.
   Das próximas vezes, dois cliques bastam.
3. Se aparecer *"não tem permissão"*, abra o Terminal, digite `chmod +x ` (com o espaço), arraste o `Spark.command` para dentro da janela e aperte Enter. Depois repita o passo 2.
4. O Terminal abre e o Spark instala o que faltar (Homebrew, Git, Node.js, uv e Claude Code), faz o login, registra o kit e abre o assistente. O Homebrew pede a senha do Mac.

## 4. No assistente (navegador)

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
| **boost-base** | todo mundo | economia de tokens, setup no Windows, `/diagnostico` (monta o seu perfil), `/boost-setup`, guia de conectores, checagem de segurança antes de lançar um app, barra de status |
| **boost-painel** | todo mundo | o painel **Hoje** ao lado do chat: pedido rápido, métricas, projetos, arquivos, visual e lembretes |
| **boost-temas** | todo mundo | temas para o app do Claude, claros e escuros, alguns com fundo animado |
| **boost-backup** | todo mundo | as suas configurações num arquivo só, para trocar de conta ou de computador |
| **boost-criacao** | todo mundo | 29 skills em português: vídeo, roteiros, redes sociais, textos, atendimento e WhatsApp, vendas, estudo, rotina |
| **boost-design** | arte, posts, pixel art, jogos | Photopea (grátis), PixelLab (chave própria), 3D opcional, *game juice* |
| **boost-video** | quem edita vídeo | cortar, legendar, comprimir, transcrever (Whisper), cortar silêncio |
| **boost-web** | quem tem site | testar e depurar sites, publicar na Vercel, referências de interface |
| **boost-dados** | planilhas e mercado | planilhas, relatórios, dados de mercado (não é recomendação de investimento) |
| **boost-ads** | tráfego pago | Meta Ads: diagnóstico, metas, estrutura, criativos, textos, políticas (Meta e OAB) e relatório |

## Comandos para usar no Claude

| Comando | O que faz |
|---|---|
| `/guia` | mostra todos os comandos e as suas skills |
| `/painel` | abre o painel Hoje |
| `/tema` | troca o visual do app (`/tema` sozinho lista os temas) |
| `/lembrete` | cria um lembrete |
| `/backup` e `/restaurar` | salvam e trazem de volta as suas configurações |
| `/onboarding` | abre o assistente de novo, para instalar ou trocar alguma coisa |

---

## Atualizar

Baixe o zip novo, descompacte e rode o instalador outra vez: ele troca o kit antigo pelo novo (pergunta antes) e mantém as suas escolhas.

## Instalar pelo terminal (opcional)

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
| O Windows bloqueou o Spark.exe | **Mais informações** → **Executar assim mesmo** |
| O Mac não abre o Spark.command | botão direito → **Abrir**; se não der, o `chmod +x` do passo 3 do Mac |
| O tema ou o painel não apareceram | feche e abra de novo o app do Claude |
| A instalação parou no meio | abra o instalador de novo: ele continua de onde parou |

---

<sub>Para quem mantém o Spark: o `Spark.exe` é gerado por `kit/instalador/montar.ps1` (que também atualiza o catálogo `.claude-plugin/` da raiz, usado pela instalação pelo terminal), e o zip do Mac por `kit/instalador/montar_mac.py`. O histórico de versões está em [kit/CHANGELOG.md](kit/CHANGELOG.md).</sub>
