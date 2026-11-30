# Planos do Spark: grátis, Pro e vitalício

## A ideia

Boa parte dos conectores já é grátis na internet. O que a pessoa paga no Spark não é o conector: é **a IA trabalhando no negócio dela** sem ela precisar aprender a parte técnica. Por isso a linha entre os planos é esta:

- **Grátis = a sua IA pronta e com a sua cara.** Instala, conecta o básico, personaliza e já economiza tokens. Dá para usar de verdade, e é o que faz a pessoa baixar hoje.
- **Pro = a sua IA trabalhando por você.** O que economiza horas e gera dinheiro: as habilidades do ofício, os conectores que pedem chave e login, a memória do negócio e a economia de tokens completa.

O grátis não é uma versão "capada": tudo o que ele faz funciona por inteiro. O Pro acrescenta o que só faz sentido para quem usa a IA para ganhar dinheiro.

## O que entra em cada plano

| | Grátis | Pro |
|---|---|---|
| Instalador Windows e Mac (prepara o computador, instala a IA, faz o login) | ✓ | ✓ |
| Todos os temas, fundo animado ou com foto, estilo das mensagens | ✓ | ✓ |
| Conectores gratuitos de um clique (e-mail, agenda, arquivos, Notion, Canva…) | ✓ | ✓ |
| Economia de tokens | modo básico ("economizar") | os 5 níveis, modelo certo por tarefa, modo extremo |
| Perfil (CLAUDE.md com como a pessoa trabalha) | básico | completo: clientes, tom de voz, regras e objetivos |
| Habilidades do ofício (roteiro, proposta, anúncio, legenda, atendimento no WhatsApp, precificação…) | — | ✓ |
| Conectores com chave, login ou servidor (Meta Ads, WhatsApp Business, Stripe, IAs de imagem e vídeo…), com instalação guiada | — | ✓ |
| Painel Hoje | atalhos e uso do limite | completo: lembretes, projetos, guia de comandos |
| Backup e restauração | — | ✓ |
| Comunidade, suporte e novidades | — | ✓ |
| Cada IA nova (ChatGPT, Gemini, Cursor) | — | Pro enquanto assinar; vitalício para sempre |

## Preços

| Plano | Preço | Observação |
|---|---|---|
| Grátis | R$ 0 | para sempre, sem cartão |
| Pro mensal | R$ 19,90/mês | cancela quando quiser |
| Pro anual | R$ 99,90/ano | R$ 8,33 por mês, 58% a menos que o mensal |
| Vitalício | R$ 499 uma vez | Pro para sempre, com as IAs novas |

Por que R$ 19,90 e não R$ 29,90: o mensal é a porta de entrada de quem vem do grátis. A R$ 29,90 ele ficaria caro perto do anual (o anual sairia por menos de 4 meses do mensal) e quase ninguém o escolheria. A R$ 19,90 ele ainda é barato para testar o Pro, e o anual continua sendo claramente o melhor negócio.

## O que já está pronto e o que falta

- **Pronto (0.20.0):** site com os três planos e a chave mensal/anual; página de conta com o Pro mensal; funções de pagamento e webhook do Stripe com o mensal (assinatura mês a mês); `supabase/migracao-0.20-pro-mensal.sql`.
- **Falta publicar no Supabase:** rodar a migração no SQL Editor e publicar de novo as funções `pagamento` e `stripe-webhook` (junto com as chaves do Stripe).
- **Falta separar no software:** o assistente ainda libera tudo para todos. O próximo passo é ele ler o plano da conta (já faz login no Supabase) e marcar os itens do Pro com um cadeado, oferecendo o upgrade.
