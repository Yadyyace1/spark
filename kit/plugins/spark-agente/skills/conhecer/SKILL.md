---
name: conhecer
description: Monta ou atualiza a memória do negócio do Spark (empresa, clientes, produtos e preços, tom de voz, metas, ferramentas) com uma entrevista curta. Use quando a pessoa disser "conheça meu negócio", "configure o Spark", "lembre disso sobre a empresa", ou quando a memória ainda não existir.
---

# Conhecer o negócio

A memória do negócio é o que faz o Spark trabalhar como alguém da equipe, e não como um chat genérico. Ela fica só no computador da pessoa, em `~/.spark/negocio.md` (o caminho exato aparece com `node "${CLAUDE_PLUGIN_ROOT}/scripts/spark.mjs" caminhos`).

## Se a memória veio da instalação

O assistente do Spark já grava uma primeira versão com as respostas da instalação. Ela tem a linha `<!-- spark:memoria-inicial -->` logo abaixo do título. Nesse caso:

1. Leia o arquivo e veja as partes vazias (`node "${CLAUDE_PLUGIN_ROOT}/scripts/spark.mjs" memoria estado` lista o que falta).
2. Pergunte **só o que falta**, em no máximo 2 rodadas de 4 perguntas. Não repita o que já está lá.
3. Preencha as partes, tire a linha `<!-- spark:memoria-inicial -->` e feche como está no fim desta página.

## Se a memória ainda não existe: entrevista

Faça as perguntas **em 3 rodadas**, no máximo 4 perguntas por rodada, numa mensagem só. Aceite respostas curtas, "não sei" e "pula". Se a pessoa colar um site, um Instagram ou um documento, leia e tire de lá o que der antes de perguntar.

1. **O negócio:** nome, o que vende ou faz, cidade ou se atende online, há quanto tempo existe.
2. **Clientes e ofertas:** quem é o cliente típico, os 3 produtos ou serviços principais com preço, como o cliente chega hoje (Instagram, indicação, Google, anúncio).
3. **Jeito de trabalhar:** tom de voz (formal, próximo, divertido; um exemplo de mensagem real ajuda muito), ferramentas que usa (Gmail, Google Agenda, WhatsApp Business, Canva, planilhas), a meta dos próximos 3 meses e o que mais toma tempo da pessoa hoje.

## Escreva o arquivo

Use este modelo e preencha só com o que a pessoa disse (nada inventado; o que faltar fica de fora):

```markdown
# Memória do negócio: <nome>

## O negócio
## Clientes
## Produtos, serviços e preços
## Tom de voz
## Ferramentas
## Metas
## O que tomar da pessoa (o que o Spark deve assumir)
## Anotações (o Spark acrescenta aqui, com a data)
```

Crie a pasta se ela não existir. Se já houver um arquivo, **não apague nada**: acrescente ou corrija a parte certa e coloque a data nas anotações.

## Feche assim

Em até 4 linhas: o que guardou, e **3 coisas concretas** que o Spark pode assumir a partir de agora, tiradas do item "o que toma tempo" (por exemplo: "responder orçamentos no e-mail", "legendas da semana toda segunda", "resumo do dia às 8h"). Ofereça anotar essas 3 na lista de tarefas.

## Atualizações no dia a dia

Quando a pessoa contar algo duradouro (cliente novo, preço novo, mudança de horário), atualize a parte certa e diga numa linha: "Guardei na memória: ...". Não guarde senhas, chaves, números de cartão ou documentos pessoais.
