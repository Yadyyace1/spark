#!/bin/bash
# Spark: o instalador do Spark para macOS. Faz no Mac o mesmo que o Spark para Windows.exe no Windows:
# prepara o Mac (Homebrew, Git, Node.js, uv), instala o Claude Code, faz o login, copia o kit desta pasta para
# a pasta fixa do Spark (~/.spark/kit), registra o kit de lá e abre o assistente no navegador, que instala o resto.
# Depois disso, a pasta baixada pode ser apagada. Abre com dois cliques (no Terminal).
# Nada é instalado sem uma confirmação; senhas e chaves nunca passam pelo chat.

cd "$(dirname "$0")" || exit 1
BASE="$(pwd)"
KIT="$BASE/kit"
LOCAL_BIN="$HOME/.local/bin"
export PATH="/opt/homebrew/bin:/usr/local/bin:$LOCAL_BIN:$PATH"

AMBAR=$'\033[38;2;224;163;59m'; VERDE=$'\033[38;2;76;195;138m'; VERM=$'\033[38;2;239;107;107m'
SUAVE=$'\033[38;2;168;158;142m'; NEG=$'\033[1m'; FIM=$'\033[0m'

clear
printf '\n  %s✦ Spark%s\n  %sVamos deixar o seu Claude pronto. Você só confirma e entra nas suas contas.%s\n\n' "$AMBAR$NEG" "$FIM" "$SUAVE" "$FIM"

# Janelas do próprio macOS para confirmar e avisar. O texto vai como argumento, e não dentro do comando:
# assim, aspas num nome de pasta não quebram a janela nem viram comando. O \n do texto vira quebra de linha.
# Sem o "cancel button", o "Agora não" devolvia sucesso igual ao "Continuar" e a recusa era ignorada.
NL=$'\n'
com_quebras() { local t=$1; t=${t//\\n/$NL}; printf '%s' "$t"; }
confirmar() {
  local resposta
  resposta="$(osascript -e 'on run argv' -e 'display dialog (item 1 of argv) with title "Spark" buttons {"Agora não", "Continuar"} default button "Continuar" cancel button "Agora não" with icon note' -e 'end run' "$(com_quebras "$1")" 2>/dev/null)" || return 1
  case "$resposta" in *Continuar*) return 0 ;; *) return 1 ;; esac
}
avisar() {
  osascript -e 'on run argv' -e 'display dialog (item 1 of argv) with title "Spark" buttons {"OK"} default button "OK" with icon note' -e 'end run' "$(com_quebras "$1")" >/dev/null 2>&1
}
etapa() { printf '\n%s●%s %s%s%s\n' "$AMBAR" "$FIM" "$NEG" "$1" "$FIM"; }
ok() { printf '  %s✓%s %s\n' "$VERDE" "$FIM" "$1"; }
parar() {
  printf '\n  %s✗ %s%s\n' "$VERM" "$1" "$FIM"
  avisar "A instalação parou: $1\n\nVocê pode abrir o Spark de novo: ele continua de onde parou."
  exit 1
}
tem() { command -v "$1" >/dev/null 2>&1; }
# O /usr/bin/git existe em todo Mac, mas é só um atalho para as Ferramentas de Linha de Comando da Apple:
# sem elas (ou depois de atualizar o macOS) ele abre uma janela pedindo para instalar e não funciona.
git_ok() {
  local g
  g="$(command -v git 2>/dev/null)" || return 1
  [ "$g" != /usr/bin/git ] || [ -x "$(xcode-select -p 2>/dev/null)/usr/bin/git" ]
}
no_perfil() {
  # Acrescenta uma linha ao ~/.zprofile (lido pelo Terminal), se ainda não estiver lá.
  grep -qsF "$1" "$HOME/.zprofile" || printf '\n%s\n' "$1" >> "$HOME/.zprofile"
}

[ -d "$KIT" ] || parar "não achei a pasta kit ao lado do Spark para Mac.command. Mantenha os arquivos juntos, na pasta que você recebeu."

# 1. Homebrew (o instalador de programas do Mac)
etapa "Preparar o Mac (Homebrew, Git, Node.js e uv)"
if ! tem brew; then
  confirmar "Falta o Homebrew, o instalador de programas do Mac. Instalar agora pelo instalador oficial (brew.sh)? Ele pede a senha do seu Mac no Terminal." || parar "sem o Homebrew não dá para continuar."
  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)" || parar "o Homebrew não terminou de instalar."
  for b in /opt/homebrew/bin/brew /usr/local/bin/brew; do
    if [ -x "$b" ]; then eval "$("$b" shellenv)"; no_perfil "eval \"\$($b shellenv)\""; break; fi
  done
  tem brew || parar "o Homebrew não apareceu depois da instalação."
fi
ok "Homebrew"

faltam=()
git_ok || faltam+=(git)
tem node || faltam+=(node)
tem uv || faltam+=(uv)
if [ ${#faltam[@]} -gt 0 ]; then
  confirmar "Faltam: ${faltam[*]}. O Claude Code e os conectores precisam deles. Instalar agora pelo Homebrew?" || parar "sem ${faltam[*]} não dá para continuar."
  brew install "${faltam[@]}" || parar "não consegui instalar ${faltam[*]}."
fi
ok "Git, Node.js e uv"

# 2. Claude Code
etapa "Claude Code"
if ! tem claude; then
  confirmar "Instalar o Claude Code pelo instalador oficial da Anthropic (claude.ai/install.sh)?" || parar "sem o Claude Code não dá para continuar."
  for tentativa in 1 2; do
    curl -fsSL https://claude.ai/install.sh | bash && [ -x "$LOCAL_BIN/claude" ] && break
    [ "$tentativa" = 1 ] && { printf '  %stentando de novo em 5 segundos…%s\n' "$SUAVE" "$FIM"; sleep 5; }
  done
  no_perfil 'export PATH="$HOME/.local/bin:$PATH"'
  tem claude || parar "o Claude Code não apareceu depois da instalação."
fi
ok "Claude Code $(claude --version 2>/dev/null | head -1)"

# 3. Login
etapa "Entrar na sua conta do Claude"
if claude auth status 2>/dev/null | tr -d ' ' | grep -q '"loggedIn":true'; then
  ok "você já está logado"
else
  avisar "Agora você entra na sua conta do Claude. O navegador vai abrir: entre com a conta da sua assinatura e volte para o Terminal quando ele disser que deu certo."
  claude auth login --claudeai
  claude auth status 2>/dev/null | tr -d ' ' | grep -q '"loggedIn":true' || parar "o login não foi concluído."
  ok "login feito"
fi

# 4. Kit do Spark: não fica registrado na pasta baixada (que a pessoa apaga). O registrar-kit.mjs copia o kit
#    para ~/.spark/kit e registra de lá; numa versão nova, sobrescreve e atualiza os plugins no lugar.
etapa "Registrar o kit Spark"
REGISTRAR="$KIT/plugins/boost-onboarding/scripts/registrar-kit.mjs"
[ -f "$REGISTRAR" ] || parar "faltou um arquivo do kit (registrar-kit.mjs). Baixe o Spark de novo."
VERIFICAR="$(node "$REGISTRAR" "$KIT" --verificar 2>&1)" || parar "não consegui ver os kits já registrados no seu Claude. $VERIFICAR"
SITUACAO="$(printf '%s' "$VERIFICAR" | node -e 'let t = ""; process.stdin.on("data", (d) => (t += d)).on("end", () => { try { const j = JSON.parse(t); console.log(j.situacao + "\t" + (j.atual || "")) } catch { console.log("erro\t") } })')"
ONDE="${SITUACAO#*$'\t'}"; SITUACAO="${SITUACAO%%$'\t'*}"
[ "$SITUACAO" = "erro" ] && parar "não consegui ver os kits já registrados no seu Claude."
if [ "$SITUACAO" = "outro" ]; then
  confirmar "Já existe um kit Spark no seu Claude, registrado em: ${ONDE//\"/}. Passar para a pasta fixa do Spark (~/.spark/kit) com a versão desta instalação? Os plugins que você já tem continuam instalados, com as mesmas opções." || parar "mantive o kit antigo; nada foi alterado."
fi
APLICAR="$(node "$REGISTRAR" "$KIT" --aplicar 2>&1)"; codigo=$?
printf '%s\n' "$APLICAR" | grep -v '^KIT=' | sed 's/^/  /'
[ $codigo -eq 0 ] || parar "não consegui registrar o kit."
KIT_FIXO="$(printf '%s\n' "$APLICAR" | sed -n 's/^KIT=//p' | tail -n 1)"
[ -n "$KIT_FIXO" ] || KIT_FIXO="$KIT"
ok "kit registrado em $KIT_FIXO (a pasta baixada já pode ser apagada no fim)"

# 5. Assistente no navegador
etapa "Escolher e instalar (no navegador)"
EXTRA=()
[ -f "$BASE/perfil.json" ] && EXTRA=(--respostas "$BASE/perfil.json")
node "$KIT_FIXO/plugins/boost-onboarding/scripts/instalar.mjs" "${EXTRA[@]}"
codigo=$?
[ $codigo -eq 2 ] && parar "o assistente ficou aberto tempo demais sem terminar."
[ $codigo -ne 0 ] && parar "o assistente fechou com erro (código $codigo)."

printf '\n  %s✦ Deixa com a gente.%s Feche e abra de novo o app do Claude para ver o tema e o painel.\n\n' "$AMBAR$NEG" "$FIM"
avisar "Tudo pronto! Feche e abra de novo o app do Claude para ver as personalizações. Comandos: /guia, /painel, /tema e /lembrete. O Spark ficou guardado em ~/.spark: a pasta que você baixou já pode ser apagada."
