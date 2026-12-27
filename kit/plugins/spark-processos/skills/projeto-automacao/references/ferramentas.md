# Ferramentas de automação: quando usar cada uma

Conferido em 27/12/2026 onde há link. Preços, planos e licenças mudam: confira no site oficial antes de propor.

| Situação | Caminho | Cuidado |
|---|---|---|
| O sistema do cliente já faz, mas ninguém ligou | configurar o próprio ERP | é a opção mais barata; olhe primeiro |
| Empresa pequena, com Google Planilhas e WhatsApp, sem TI | Google Formulários + Planilhas e, se precisar, um script curto do Google (Apps Script) | veja a seção abaixo |
| Empresa usa Microsoft 365 | Power Automate | veja o que o plano já inclui; alguns conectores podem ser cobrados à parte |
| Fluxo simples entre aplicativos na nuvem | Zapier ou Make | o preço acompanha o uso: calcule o volume do mês |
| Fluxo com muitas regras, volume alto ou dados que devem ficar na empresa | n8n | instalado pelo cliente, precisa de servidor, backup e alguém para cuidar |
| Ler máquinas, sensores e CLPs | Node-RED, o SCADA ou o coletor que a fábrica já tem | só leitura; a rede industrial fica separada da rede do escritório |
| Tarefa de escritório com julgamento (ler, resumir, redigir, comparar) | Claude com habilidades, rotinas e agentes | aprovação humana no que tem consequência |
| Sistema antigo, sem exportação nem integração | robô de tela (RPA) | quebra quando a tela muda; preveja manutenção |

## Empresa pequena, sem equipe de TI

- **Comece sem código:** um formulário no celular (ou por QR na parede) que cai numa planilha já acaba com o papel e registra o horário de cada pedido.
- **Script curto (Apps Script)** para numerar, avisar por e-mail e cobrar aprovação parada. Há limite de e-mails por dia, menor na conta gmail comum: https://developers.google.com/apps-script/guides/services/quotas. Só vale se alguém souber ver quando ele parou; senão, fique na planilha.
- **WhatsApp sem robô:** um link `wa.me` abre a conversa com o texto pronto e a pessoa toca em enviar. Não precisa de API. Para o WhatsApp responder sozinho, só pela plataforma oficial da Meta, que é cobrada: confira o preço no dia. Nunca use programa que imita o WhatsApp Web: a conta pode ser bloqueada.
- **Aprovação** numa coluna que só o gerente edita. Contas no nome da empresa, nunca de um funcionário.

## n8n

- **Pode** prestar consultoria, montar fluxos e dar suporte pago a clientes que usam a edição comunitária, sem licença à parte. **Não pode** oferecer uma instalação sua para os clientes conectarem contas e criarem fluxos sem um acordo comercial. O jeito limpo: cada cliente com a própria instalação ou conta. Página: https://docs.n8n.io/n8n-community-license/community-license.md. Em caso de dúvida, license@n8n.io.
- **O Claude monta fluxos direto no n8n** pelo conector oficial (ainda chamado de prévia pública). No n8n, o dono ou administrador liga em *Settings → Instance-level MCP*. No app do Claude: *Configurações → Conectores → Adicionar conector personalizado*, com o endereço que o n8n mostra (`https://<endereço-do-n8n>/mcp-server/http`). Prefira entrar pela conta (OAuth) a colar chave.
- Cada fluxo precisa ser liberado um a um para o Claude ("Available in MCP"). Deixe desligada a liberação automática de fluxos novos e libere só os de teste. Guia: https://docs.n8n.io/advanced-ai/mcp/accessing-n8n-mcp-server/

## Conversa com máquinas

- **OPC UA** e **MQTT** são portas comuns para ler dados de chão de fábrica; Modbus aparece muito em equipamento antigo.
- O conector de IA não substitui essas portas: ele lê de um banco ou coletor que já recebeu os dados.
- Desenho seguro: máquina → coletor da fábrica → banco de dados → relatório ou agente. O dado **sai** da rede industrial; nada entra.
- Poucas máquinas e sem CLP? Um sensor de corrente ou um contador simples já mostra as horas paradas. A instalação é com um eletricista ou técnico habilitado.

## Antes de escolher, pergunte

Quem vai cuidar daqui a um ano? O que acontece se o fornecedor sumir ou dobrar o preço? Dá para exportar tudo? O volume do mês cabe no plano? O cliente consegue desligar sozinho?
