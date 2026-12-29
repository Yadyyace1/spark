# boost-temas

```
/plugin install boost-temas --marketplace Yadyyace1/spark
```

Temas do Spark para o app do Claude (desktop e celular): sete visuais completos, cada um com modo claro e escuro, menos o Synthwave, que é só escuro.

| Tema | Clima |
|---|---|
| `ambar` | Quente e acolhedor: madeira, cobre e luz de abajur |
| `synthwave` | Neon dos anos 80, com pôr do sol e grade em movimento (só escuro) |
| `floresta` | Verdes calmos de mata e musgo |
| `oceano` | Azuis profundos, com ondas lentas ao fundo |
| `caderno` | Papel de dia e papel à luz de abajur à noite |
| `grafite` | Neutro e minimalista |
| `royal` | Azul royal com pêssego |

Para trocar, digite `/tema oceano`; só `/tema` lista os temas. A escolha fica salva para as próximas sessões. Pelo `/config` dá para escolher o tema e ligar ou desligar o cenário animado. O terminal não desenha temas: eles aparecem no app.

Todas as paletas passam no verificador de contraste do app, e os cenários são vetoriais, lentos e param para quem pede menos movimento.

## Ícone do Claude (Windows)

São 14 ícones para o app do Claude: os dez temas (`spark`, `ambar`, `synthwave`, `floresta`, `oceano`, `caderno`, `grafite`, `royal`, `aurora`, `noite`) e mais `pixel`, `neon`, `rubro-negro` e `brasil`.

- `/icone` lista os ícones e mostra o que está aplicado.
- `/icone neon` troca na hora; `/icone original` volta ao de fábrica.
- `/icone C:\caminho\meu.ico` usa um ícone seu.
- Também dá para escolher pelo `/config` (opção "Ícone do Claude"), pela aba Visual do painel Hoje e pela etapa Aparência do assistente.

O que muda:

- o ícone das janelas do Claude na barra de tarefas;
- um atalho "Claude" na Área de Trabalho, já com o ícone escolhido.

O app em si não é modificado. Por ser um app da Microsoft Store, o bloco do Iniciar e o ícone do Claude já fixado na barra não mudam. Com outro ícone, o Claude aberto aparece como um botão separado. Para fixar o novo, clique nele com o botão direito e escolha **Fixar na barra de tarefas**, e desafixe o antigo. Uma segunda instância aberta com `--user-data-dir` fica com o ícone dela.

Como funciona: `icones/icone.ps1 <id | original | arquivo.ico>` copia o ícone para `~/.spark/icone` (ou `$SPARK_HOME/icone`) e compila, só na primeira vez, o `icones/LancadorClaude.cs` com o `csc` do .NET Framework 4 que vem no Windows. Depois chama o lançador, que:

- marca as janelas do Claude com o ícone;
- cria o atalho na Área de Trabalho;
- se o Claude do Spark estiver fixado na barra, troca o ícone do fixado e repete o aviso ao Windows por 10 segundos, porque a barra parada há alguns minutos perde o primeiro;
- continua vigiando enquanto o Claude estiver aberto, para marcar as janelas novas.

Cada conversa nova chama `Claude.exe --vigiar`, que não faz nada se já houver um vigia rodando. A última linha do script é um JSON: `{"ok":true,...}` ou `{"ok":false,"erro":"..."}`.

Os desenhos são vetoriais e saem de `icones/fonte/gerar_icones.py` (`uv run gerar_icones.py`, dentro de `icones/fonte`). Ele grava os `.ico`, as listas do boost-temas e do painel, e os SVGs do assistente. Ícone novo também entra à mão nas opções de `icone` do `plugin.json`; o gerador confere. No Mac, ainda não existe.
