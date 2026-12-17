# spark-agente

**Spark Agente**: transforma o Claude no **Spark**, um agente de IA que trabalha pelo seu negócio.

```
/plugin install spark-agente --marketplace Yadyyace1/spark
```

Instalou, o Claude já conversa como o Spark na próxima conversa (é um estilo de resposta que liga sozinho com o plugin). Para voltar ao Claude normal, desligue o plugin.

## O que o Spark faz

- **Trabalha, não ensina:** entrega o texto, a planilha, o e-mail ou a pesquisa prontos, em português simples.
- **Conhece o seu negócio:** `/conhecer` faz uma entrevista de 5 minutos e guarda a **memória do negócio** (empresa, clientes, produtos e preços, tom de voz, metas). Ela entra sozinha no começo de cada conversa.
- **Toca uma lista de tarefas:** pedidos grandes viram etapas que ele vai fazendo, e o que fica para depois aparece na próxima conversa (`/tarefas`).
- **Resumo do dia:** `/bom-dia` junta agenda, e-mails que pedem resposta e tarefas, e diz as 3 prioridades.
- **Rotinas:** `/rotinas` agenda o Spark para trabalhar sozinho (resumo às 8h, legendas toda segunda, relatório de anúncios toda sexta). Rotina só prepara: enviar, publicar, apagar e gastar sempre pedem o seu OK.

## Onde ficam os dados

Só no seu computador, em `~/.spark/` (no Windows, `C:\Users\<você>\.spark\`):

- `negocio.md`: a memória do negócio (dá para abrir e editar num editor de texto);
- `tarefas.json`: a lista de tarefas.

Nada disso vai para o Spark nem para a internet, além do que a própria conversa com o Claude já manda.

## Peças

| Peça | Arquivo |
|---|---|
| Estilo "Spark" (liga sozinho com o plugin) | `output-styles/spark.md` |
| Contexto do começo da conversa (data, memória, tarefas) | `hooks/hooks.json` → `scripts/spark.mjs contexto` |
| Skills | `skills/conhecer`, `skills/tarefas`, `skills/bom-dia`, `skills/rotinas` |
