#!/bin/bash
# Instala o Spark no Mac por um comando, sem o bloqueio "não foi possível verificar o desenvolvedor".
#
# Uso (Terminal):  curl -fsSL https://raw.githubusercontent.com/Yadyyace1/spark/main/kit/instalador/instalar-mac.sh | bash
#
# O que faz: baixa a versão mais nova da página de Releases do GitHub, descompacta em
# Downloads/Spark Instalador vX.Y.Z e abre o "Spark para Mac.command". Nada é instalado sem uma
# confirmação: quem pergunta e instala é o próprio Spark.
set -euo pipefail

printf '\n  \033[38;2;224;163;59mSpark: baixando a versão mais nova...\033[0m\n'

URL="$(curl -fsSL -H 'User-Agent: spark-instalador' https://api.github.com/repos/Yadyyace1/spark/releases/latest \
  | grep -o '"browser_download_url": *"[^"]*Spark-Instalador-v[^"]*\.zip"' | head -1 | sed 's/.*"\(https[^"]*\)"/\1/')"
[ -n "$URL" ] || { echo "Não achei o zip do Spark na versão mais nova."; exit 1; }

NOME="$(basename "$URL" .zip)"                       # Spark-Instalador-v0.15.0
PASTA="$HOME/Downloads/${NOME/Spark-Instalador-v/Spark Instalador v}"
TMP="$(mktemp -d)"
curl -fsSL "$URL" -o "$TMP/spark.zip"
rm -rf "$PASTA"
ditto -x -k "$TMP/spark.zip" "$HOME/Downloads"       # o ditto mantém a permissão de execução
rm -rf "$TMP"

[ -f "$PASTA/Spark para Mac.command" ] || { echo "O download veio incompleto."; exit 1; }
printf '  \033[38;2;76;195;138mPronto: %s\033[0m\n\n' "$PASTA"
open "$PASTA/Spark para Mac.command"
