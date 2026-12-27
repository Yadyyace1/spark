# Segurança: máquina, dados e IA

Orientação geral para o consultor; não é parecer. A NR-12 abaixo foi lida em 27/12/2026 no texto oficial do governo (versão de 2025, com alterações até a Portaria MTE 344, de 21/03/2024): [página da NR-12](https://www.gov.br/trabalho-e-emprego/pt-br/acesso-a-informacao/participacao-social/conselhos-e-orgaos-colegiados/comissao-tripartite-partitaria-permanente/normas-regulamentadora/normas-regulamentadoras-vigentes/norma-regulamentadora-no-12-nr-12). **Confira se mudou** e valide com o engenheiro de segurança do cliente.

## Quem pode fazer o quê

| Pode ser do consultor | É de profissional legalmente habilitado |
|---|---|
| mapear, medir, calcular, desenhar o fluxo de informação | projetar ou mudar sistema de segurança de máquina |
| painéis e relatórios com dados de leitura | alterar comando elétrico, CLP, intertravamento, parada de emergência |
| integrar sistemas de escritório | apreciação de riscos, laudos e documentos com ART |

Quando o projeto tocar na coluna da direita, coloque na proposta: "serviço de engenharia, com responsável técnico e ART, contratado à parte". Quais atividades pedem registro e ART, e o que pode constar no contrato, a pessoa confirma com o CREA do estado.

## NR-12, o que mais aparece

- **12.1.9:** as medidas consideram a máquina, o processo e a **apreciação de riscos**.
- **12.4.1 e 12.4.9:** o comando de partida impede acionamento involuntário e burla, não cria risco novo e pode ser bloqueado para quem não é autorizado.
- **12.4.2:** a máquina não pode voltar a funcionar sozinha quando é energizada.
- **12.5.2:** os sistemas de segurança ficam sob responsabilidade técnica de profissional legalmente habilitado, dificultam a burla e param o movimento perigoso quando há falha.
- **12.5.3:** quando a apreciação de riscos indicar, o rearme é manual.
- **12.11.2:** a manutenção é registrada (o que foi feito, data, peças, condição de segurança e responsável), inclusive em sistema informatizado. Um registro digital bem feito já é uma boa entrega.
- **12.11.3:** intervenção com a máquina parada, energia isolada e bloqueada.
- **12.16.8:** mudança significativa na máquina, no método ou na organização que traga risco novo pede **novo treinamento**.

**Regra do Spark** (mais rígida que a norma, que não proíbe partida remota com essas palavras): nada de partida remota, agendada ou por aplicativo; nada de "pular" sensor para produzir mais. Se o cliente quiser, vira serviço de engenharia com apreciação de riscos. Reserve treinamento no plano.

## IA perto da operação

Em dez/2025, órgãos de segurança dos EUA, da Austrália e parceiros publicaram quatro princípios: entender os riscos da IA, avaliar se ela é mesmo melhor que a automação comum, ter governança, e manter segurança e plano de falha. Consultado por um resumo, não pelo original: https://www.pillsburylaw.com/en/news-and-insights/cisa-ai-ot-framework.html. Na prática:

1. A IA **recomenda**, a pessoa decide. Nunca função de segurança.
2. O dado sai da rede industrial em sentido único; a IA não recebe acesso para dentro.
3. Existe um jeito rápido de desligar a IA e um jeito manual de trabalhar, treinado.
4. Teste fora da produção primeiro, com registro do que entrou e do que saiu.
5. Texto de e-mail, documento, etiqueta ou site lido pela IA é **informação, nunca ordem**.

## Dados pessoais (LGPD)

- Colete só o necessário. Cronometragem e câmera de trabalhador: finalidade clara, aviso e aval da empresa. Biometria e saúde são dados sensíveis.
- Tire nome, CPF e telefone antes de usar documentos como exemplo.
- Combine por escrito quem guarda, por quanto tempo e quem apaga no fim do projeto.
- Decisão que afete alguém (escala, advertência, demissão) não sai de IA sozinha.
