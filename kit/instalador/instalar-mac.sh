#!/bin/bash
# Endereço antigo do instalador do Mac, mantido para quem ainda usa:
#   curl -fsSL https://raw.githubusercontent.com/Yadyyace1/spark/main/kit/instalador/instalar-mac.sh | bash
#
# O instalador de verdade fica no site (kit/site/mac.sh), e o comando curto é:
#   curl -fsSL https://spark-claude.vercel.app/mac.sh | bash
set -euo pipefail
curl -fsSL https://spark-claude.vercel.app/mac.sh | bash
