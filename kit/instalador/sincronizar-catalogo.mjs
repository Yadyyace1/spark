// Gera o catálogo da raiz do repositório (.claude-plugin/marketplace.json) a partir de kit/.claude-plugin/marketplace.json.
// O de dentro do kit é o original (é o que o Spark para Windows.exe e o Spark para Mac.command registram). O da raiz só existe para
// "claude plugin marketplace add Yadyyace1/spark" funcionar direto do GitHub, com os plugins em ./kit/plugins.
// Uso: node kit/instalador/sincronizar-catalogo.mjs   (o montar.ps1 já roda)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const kit = join(dirname(fileURLToPath(import.meta.url)), "..")
const raiz = join(kit, "..")
const catalogo = JSON.parse(readFileSync(join(kit, ".claude-plugin", "marketplace.json"), "utf8"))

for (const p of catalogo.plugins) {
  if (typeof p.source === "string" && p.source.startsWith("./")) p.source = "./kit/" + p.source.slice(2)
}

mkdirSync(join(raiz, ".claude-plugin"), { recursive: true })
writeFileSync(join(raiz, ".claude-plugin", "marketplace.json"), JSON.stringify(catalogo, null, 2) + "\n")
console.log(`Catálogo da raiz atualizado (${catalogo.plugins.length} plugins).`)
