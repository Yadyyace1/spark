# Spark · Patch notes

O que mudou em cada versão, do começo até agora. Os detalhes técnicos ficam em `kit/CHANGELOG.md`.

---

## 0.27.1 · 29/12/2026
- **Ícone do Claude no Windows:** com o Claude fixado na barra de tarefas, o ícone novo agora aparece na hora. Antes, às vezes ficava o antigo.
- **Restaurar backup mais seguro:** o Spark só grava dentro da pasta do Claude, mesmo que o arquivo de backup tenha sido adulterado.

## 0.27.0 · 27/12/2026
- **Engrenagem no painel Hoje:** um botão ⚙ na parte de cima do chat e na barra da direita abre os ajustes ali mesmo.
- **Tire o que não usa:** esconda de vez a parte de cima do chat e deixe a barra da direita abrir só quando você pedir. Cada parte também some ou volta com um clique.
- **Edite sem sair do painel:** o seu nome, os atalhos e as skills.
- **Tirou tudo e quer de volta?** Digite `/painel ajustes`.
- **Lembretes mais discretos:** anotar com `/lembrete` não abre mais a barra sozinho, a não ser que você escolha "Abrir sozinha".

## 0.26.0 · 27/12/2026
- **Spark Processos, para quem cuida de processos, produção ou consultoria:** conte como o trabalho funciona e receba o mapa do processo, com os tempos, as esperas e o que falta confirmar. Comece com `/consultoria`.
- **Contas de produção prontas:** eficiência das máquinas (OEE), ritmo, gargalo e o que vale automatizar primeiro, com o tempo para se pagar.
- **Agentes sob medida:** o Spark ajuda a decidir se você precisa de um agente de IA, escreve, confere e monta os testes.
- **Quatro especialistas novos:** analista de processos, engenheiro de produção, arquiteto de automação e revisor. Eles recomendam, mas nunca comandam máquina.
- **Assistente:** nova opção "Indústria e engenharia" na pergunta sobre o seu trabalho.

## 0.25.0 · 23/12/2026
- **O Spark virou um agente:** ele conhece o seu negócio, toca uma lista de tarefas, faz o resumo do dia e prepara rotinas. Tem três especialistas: atendimento, marketing e financeiro. Antes de enviar, publicar, apagar ou gastar, ele sempre pede o seu OK.
- **Seu agente também na conta do Spark:** a memória, as tarefas e os clientes ficam numa página sua, que você pode conectar ao Claude.
- **Troque o ícone do Claude no Windows:** 14 ícones para escolher, no assistente, no painel Hoje ou com `/icone`.
- **Spark Arcade:** quatro joguinhos para passar o tempo enquanto o Claude trabalha, com desafios do dia. Abra com `/jogo`.
- **Pode apagar a pasta baixada:** o Spark agora mora numa pasta fixa, e instalar de novo só atualiza, sem perder as suas escolhas.
- **Chaves mais fáceis:** toque nos serviços que você usa e cole uma chave de cada vez. Cada uma salva sozinha.
- **Mais seguro:** o instalador confere se o arquivo baixado é mesmo o que publicamos.
- **Assistente melhor:** ele lembra onde você parou, e voltar uma etapa não apaga mais as suas escolhas.
- **Privacidade atualizada:** a página explica o que o seu agente guarda e quando o Claude pode ler.

## 0.24.2 · 06/12/2026
- **Mac sem o aviso "A Apple não pôde verificar":** no site, o botão do Mac agora mostra um comando para colar no Terminal, que baixa e abre o Spark direto. O zip continua disponível, com o passo a passo para liberar na primeira vez.

## 0.24.1 · 06/12/2026
- **Instalação sem login, por enquanto:** o assistente abre direto, sem pedir para entrar na conta do Spark, enquanto o login é consertado.

## 0.24.0 · 06/12/2026
- **E-mails da conta em português:** a confirmação de cadastro e a troca de senha chegam com a cara do Spark, e quem não recebeu pode pedir de novo com um clique.
- **Boas-vindas:** depois de confirmar o e-mail, a pessoa recebe os 3 primeiros passos para deixar a IA pronta.
- **CRM da equipe:** todo mundo que cria conta aparece numa lista com a etapa (cadastrou, confirmou, Pro), com anotações, etiquetas, contatos avulsos e exportação para planilha.

## 0.23.0 · 06/12/2026
- **Abertura animada:** o Spark acende na tela antes de começar (quem prefere menos movimento no computador entra direto).
- **Escolha quanto tempo quer gastar:** Rápida (8 perguntas), Normal (14) ou Completa (20). Dá para trocar depois sem perder as respostas.
- **Chaves logo no começo:** já tem a chave do GitHub, do ElevenLabs ou de outro serviço? Cole no início e a instalação segue sem parar para pedir. A chave fica só no seu computador.
- **Perguntas em abas:** pule de uma etapa para outra quando quiser e veja quanto falta em cada uma.

## 0.22.3 · 06/12/2026
- **Mac mais confiável:** o "Agora não" das janelas do instalador agora respeita a sua resposta, o Git é conferido de verdade, a chave do PixelLab passa a funcionar e as chaves salvas não se perdem quando você abre o instalador de novo.
- **Restaurar backup no Mac:** os conectores com chave voltam funcionando no app do Claude.
- **Exa, Apify e Pipedream** passam a valer em qualquer pasta, não só na do instalador.
- **Barra de status** com o custo certo em português ("$0.12", não "$0,00").
- Instruções novas para abrir o Spark no **macOS 15 ou mais novo** (Ajustes do Sistema → Privacidade e Segurança → Abrir Mesmo Assim).

## 0.22.2 · 01/12/2026
- Título novo, botões **Baixar para Windows** e **Baixar para Mac**, copy nova do "por que o Spark existe" e os botões de entrar com Google, Outlook, Facebook, GitHub e X sempre à mostra.

## 0.22.1 · 01/12/2026
- **Pagamentos ligados:** o Pro mensal, o anual e o vitalício já cobram pelo Stripe (em modo de teste).

## 0.22.0 · 30/11/2026
- **Site mais limpo:** a primeira tela é só o título, uma frase, o botão de baixar grátis e as ferramentas.
- **Temas com cara de app** e as opções de personalização à mostra.
- **Privacidade e cookies (LGPD)** e **Termos de uso**, com um aviso discreto de cookies.

## 0.21.0 · 30/11/2026
- **Grátis e Pro dentro do Spark:** no plano grátis, o que é do Pro aparece com um cadeado e um botão para assinar; a instalação só leva o que o seu plano libera.

## 0.20.0 · 30/11/2026
- **Plano grátis**, para sempre: instalador, temas, conectores gratuitos, economia básica de tokens e o seu perfil.
- **Pro** mensal (R$ 19,90) ou anual (R$ 99,90) e **vitalício** (R$ 499): a IA trabalhando no seu negócio.
- Site: **baixar grátis** logo na abertura, a demonstração junto do "sem × com o Spark" e os planos com a chave mensal/anual.

## 0.19.0 · 30/11/2026
- **Site novo:** conta uma história (por que o Spark existe, como funciona, o que muda no seu dia), com textos de venda em português e inglês e sem números de quantidade.
- **Mais visual:** animações na abertura, uma janela mostrando o Spark preparando a IA, a comparação "sem × com o Spark", a faixa de ferramentas e o medidor de economia.

## 0.18.4 · 30/11/2026
- Site mais direto: sem a faixa de números, e o **Baixar** logo no começo da página.

## 0.18.3 · 30/11/2026
- **Entrar com Google, Outlook, Facebook, GitHub e X**, com o nome e a foto vindos da rede. Os botões aparecem conforme cada rede é ligada.

## 0.18.2 · 30/11/2026
- **Baixar direto pelo site:** botões **Baixar para Windows** e **Baixar para Mac**, sempre com a versão mais nova, e o jeito de instalar sem aviso.

## 0.18.1 · 30/11/2026
- **"We got you" virou "Deixa com a gente"** em português: no site, no fim da instalação, no tutorial e no instalador do Mac. Em inglês continua "We got you", e cada idioma do assistente ganhou a sua versão.

## 0.18.0 · 30/11/2026
- O site virou **"Sua IA pronta para o seu trabalho em minutos"**: fala de IA em geral, para qualquer país, e diz que hoje funciona com o Claude e que ChatGPT, Gemini e Cursor estão chegando.
- **Português e inglês** no site inteiro, com botão de idioma ao lado do Entrar.
- **Tema claro e escuro** com botão ao lado do idioma (abre no escuro).
- "O que vem" virou **Recursos**; os 6 recursos em 3 + 3 e os 4 passos numa linha só.

## 0.17.1 · 30/11/2026
- **Contas no ar:** Supabase (São Paulo), site em spark-claude.vercel.app e Stripe em modo de teste.
- **Mercado Pago desligado:** a cobrança fica só pelo Stripe (o código continua guardado).

## 0.17.0 · 30/11/2026
- **Mercado Pago** para o Brasil (Pix, boleto, cartão em até 12x) ao lado do Stripe para fora do país.

## 0.16.0 · 30/11/2026
- **Login e contas** pelo Supabase: e-mail e senha, confirmação, recuperar senha.
- **Planos:** Anual R$ 99,90/ano e Vitalício R$ 499, pagos pelo Stripe.
- **Página de conta:** plano, configurações (nome, cartão, faturas, cancelar) e comunidade para quem tem plano.

## 0.15.0 · 30/11/2026
- **Instalar sem o aviso "O Windows protegeu o computador"**: um comando no PowerShell baixa e abre o instalador. No Mac, o mesmo pelo Terminal.
- Instaladores com o sistema no nome: **Spark para Windows.exe** e **Spark para Mac.command**.
- Cada versão sai num zip com a pasta **Spark Instalador vX.Y.Z**.

## 0.14.1 · 30/11/2026
- **Repositório simplificado:** na raiz só o LEIA-ME, os dois instaladores e a pasta `kit` com todo o resto.
- LEIA-ME novo, passo a passo.

## 0.14.0 · 28/11/2026
- **Assistente em 10 idiomas.**
- Tela de **login** antes das configurações.

## 0.13.0 · 28/11/2026
- Repositório passa a se chamar **Yadyyace1/spark**.
- **Painel Hoje redesenhado** (saudação, números do dia, abas, guia de comandos).
- **12 avatares** ilustrados no assistente.

## 0.12.0 · 27/11/2026
- **Versão para Mac** (`Spark.command`), que faz o mesmo que o instalador do Windows.

## 0.11.0 · 27/11/2026
- Catálogo com **104 itens**, incluindo 5 IAs de imagem novas.
- **29 habilidades prontas** e o **guia de comandos** no painel.

## 0.10.0 · 27/11/2026
- Catálogo de 84 para **99 itens** (Adobe, WhatsApp Business, Instagram/Facebook, Perplexity e outros).
- **24 áreas de trabalho** (imobiliário, fitness, beleza, restaurante e mais).
- Atendente de IA no WhatsApp.
- Temas com **fundo animado** e fundo com foto própria.

## 0.9.0 · 27/11/2026
- **Spark: criação**, 17 habilidades em português (roteiros, redes sociais, textos, estudo).
- Etapa **Skills** no assistente.
- Painel Hoje aparece na página de criar.

## 0.8.1 · 27/11/2026
- Correções da instalação ("claude não é reconhecido" e o registro do kit).
- Log de cada instalação para achar erros sem print.
- Personalização em **carrossel**.

## 0.8.0 · 26/11/2026
- **Nova marca: Spark**, com ícone de faísca âmbar.
- Instalador **Spark.exe** redesenhado.
- Aba **Personalização** com o catálogo inteiro, filtros e notas.
- 5 níveis de gasto de tokens, até o **modo extremo**.
- Chat de suporte, tutorial e a tela final **"We got you."**

## 0.7.1 · 26/11/2026
- Instalador renomeado para **Boost.exe**, com ícone próprio.

## 0.7.0 · 26/11/2026
- **Primeiro instalador para Windows**: instala Git, Node.js e Claude Code, faz o login e abre o assistente.
- O assistente **instala tudo** com a pessoa (chaves guardadas no computador, nunca no chat).
- **Backup e restaurar** (`/backup`, `/restaurar`).

## 0.6.0 · 25/11/2026
- **7 temas** para o app do Claude, claro e escuro.
- **Painel Hoje** ao lado do chat (limites, atalhos, lembretes).

## 0.5.0 · 25/11/2026
- Assistente com **interface nova**, 6 etapas e recomendação explicada.

## 0.4.0 · 25/11/2026
- **Onboarding guiado:** o assistente pergunta como a pessoa trabalha e recomenda o que instalar.

## 0.3.0 · 25/11/2026
- **Tráfego pago na Meta** (7 skills de anúncios).
- Checagem de segurança antes de publicar um app.
- Referências de UI e "game juice".

## 0.2.0 · 25/11/2026
- Ferramentas testadas: medir consumo (ccusage), economizar tokens (rtk), Graphify, edição de vídeo e 3D.

## 0.1.0 · 25/11/2026
- **Primeira versão:** módulos base, design, vídeo, web e dados, com guia de instalação e roteiro de consultoria.
