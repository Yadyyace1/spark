#!/bin/bash
# Spark para Mac: baixa e abre o instalador por um comando, sem o aviso "A Apple não pôde verificar...".
#
# Uso (Terminal):  curl -fsSL https://spark-claude.vercel.app/mac.sh | bash
#
# Por que um comando: o Mac bloqueia na primeira vez todo programa baixado pelo navegador que não tem a
# assinatura paga da Apple. O que o curl baixa não recebe essa marca, então o instalador abre direto.
#
# O que faz: baixa o mesmo zip do botão "Baixar para Mac" do site, coloca em Downloads/Spark Instalador vX.Y.Z
# (por cima da pasta, se ela já existir: nada é apagado) e abre o "Spark para Mac.command" numa janela nova
# do Terminal. Nada é instalado sem uma confirmação: quem pergunta e instala é o próprio Spark.
set -euo pipefail

SITE="https://spark-claude.vercel.app"
AMBAR=$'\033[38;2;224;163;59m'; VERDE=$'\033[38;2;76;195;138m'; VERM=$'\033[38;2;239;107;107m'; FIM=$'\033[0m'
falhar() { printf '\n  %s✗ %s%s\n\n' "$VERM" "$1" "$FIM"; exit 1; }

[ "$(uname -s)" = Darwin ] || falhar "este comando é para Mac. No Windows, baixe o Spark em $SITE"

printf '\n  %s✦ Spark: baixando a versão mais nova...%s\n' "$AMBAR" "$FIM"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
curl -fsSL "$SITE/baixar/Spark-Mac.zip" -o "$TMP/spark.zip" \
  || falhar "não consegui baixar o Spark. Confira a internet e rode o comando de novo."
# Confere se o arquivo chegou igual ao publicado (versao.json traz a impressão digital do zip).
CERTO="$(curl -fsSL "$SITE/baixar/versao.json" 2>/dev/null | sed -n 's/.*"mac_sha256": *"\([0-9a-f]\{64\}\)".*/\1/p' || true)"
if [ -n "$CERTO" ] && [ "$(shasum -a 256 "$TMP/spark.zip" | cut -d ' ' -f 1)" != "$CERTO" ]; then
  falhar "o download veio diferente do publicado. Rode o comando de novo."
fi
ditto -x -k "$TMP/spark.zip" "$TMP/x" || falhar "o arquivo veio corrompido. Rode o comando de novo."

ORIGEM="$(find "$TMP/x" -mindepth 1 -maxdepth 1 -type d -name 'Spark Instalador v*' | head -1)"
[ -n "$ORIGEM" ] && [ -f "$ORIGEM/Spark para Mac.command" ] || falhar "o download veio incompleto. Rode o comando de novo."

PASTA="$HOME/Downloads/$(basename "$ORIGEM")"
mkdir -p "$PASTA"
ditto "$ORIGEM" "$PASTA"                                   # o ditto mantém a permissão de execução
# Se a mesma versão já tinha sido baixada pelo navegador, tira dela a marca que faz o Mac bloquear.
xattr -dr com.apple.quarantine "$PASTA" 2>/dev/null || true

printf '  %s✓ Pronto: %s%s\n' "$VERDE" "$PASTA" "$FIM"
printf '  Abrindo o instalador numa janela nova do Terminal...\n\n'
open "$PASTA/Spark para Mac.command"
