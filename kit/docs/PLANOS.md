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
| Conectores e ferramentas gratuitos, sem chave nem login (e-mail, agenda, Drive, Notion, Photopea, Playwright, memória…) | ✓ | ✓ |
| Economia de tokens | economia máxima, economizar e equilibrado | também generoso e modo extremo |
| Perfil (CLAUDE.md com como a pessoa trabalha) | básico | completo: clientes, tom de voz, regras e objetivos |
| Habilidades | 3 para começar (primeiros passos, melhorar prompt, revisar texto) | todas as do ofício: roteiro, proposta, anúncio, legenda, atendimento no WhatsApp, precificação… |
| Conectores com chave, login, pagos ou com limites (Canva, HubSpot, Meta Ads, WhatsApp Business, IAs de imagem e vídeo…), com instalação guiada | — | ✓ |
| Fluxos prontos (atendente no WhatsApp, cortes de live, overlays, VTuber, modo extremo) e os módulos de anúncios e vídeo | — | ✓ |
| Painel Hoje | ✓ | ✓ |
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

## Como o software separa

- As regras ficam em `plugins/boost-onboarding/dados/planos.json` (itens listados como grátis ou Pro, as 3 skills grátis e os níveis de economia grátis). O resto segue a regra: pede chave ou login, é pago ou com limites, ou é um fluxo pronto → Pro.
- **Na tela:** o assistente lê o plano da conta no Supabase. No grátis, o topo mostra "Grátis · Assinar o Pro", o que é do Pro aparece com o selo **🔒 Pro**, não vem marcado e, ao clicar, mostra o aviso com o botão "Ver o Pro".
- **No servidor (quem garante):** ao confirmar, o assistente manda o acesso da conta; o servidor confere o plano direto no Supabase e tira da seleção os itens, as skills e o nível de uso do Pro. O acesso não é gravado em arquivo.
- Sem contas configuradas (Spark usado pelo consultor, sem login), libera tudo.
- Limite honesto: o kit é aberto no GitHub, então quem souber mexer nos arquivos consegue instalar à mão. O que o Pro vende é o Spark fazendo por você, as novidades e o suporte.

## O que já está pronto e o que falta

- **Pronto (0.20.0):** site com os três planos e a chave mensal/anual; página de conta com o Pro mensal; funções de pagamento e webhook do Stripe com o mensal (assinatura mês a mês); `supabase/migracao-0.20-pro-mensal.sql`.
- **Falta publicar no Supabase:** rodar a migração no SQL Editor e publicar de novo as funções `pagamento` e `stripe-webhook` (junto com as chaves do Stripe).
- **Pronto (0.21.0):** o assistente separa grátis e Pro (cadeados na tela e filtro no servidor).
