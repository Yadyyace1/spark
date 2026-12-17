#!/usr/bin/env node
// Spark: deixa o kit numa pasta fixa (~/.spark/kit) e registrado no Claude Code. Usado pelo "Spark para Windows.exe"
// e pelo "Spark para Mac.command", com a mesma lógica nos dois sistemas.
//
// Por que existe: o Claude Code lê os plugins de um marketplace de pasta direto dessa pasta (readFromFolder).
// Antes, a pasta registrada era a do download (Downloads\Spark Instalador vX.Y.Z\kit): apagar o download quebrava
// o Spark, e cada versão nova ficava registrada numa pasta nova. Agora o kit é copiado para ~/.spark/kit e é essa
// pasta que fica registrada. Uma versão nova sobrescreve os arquivos ali e atualiza os plugins no lugar.
//
// Uso:
//   node registrar-kit.mjs <kit baixado> --verificar [--claude <claude>]
//       imprime {"situacao":"nenhum"|"fixo"|"outro", "atual", "fixo", "versaoNova", "versaoFixa"} e não muda nada
//   node registrar-kit.mjs <kit baixado> --aplicar [--forcar] [--claude <claude>]
//       copia o kit para a pasta fixa e registra ou atualiza. Se o kit estava registrado em outra pasta, troca:
//       remove o registro, registra a pasta fixa e reinstala os mesmos plugins, com as opções e o liga/desliga
//       de antes. Quem chama pergunta antes, quando o --verificar diz "outro".
//       Não troca um kit mais novo por um mais velho, a não ser com --forcar.
//       A última linha da saída é "KIT=<pasta fixa>".
// Variáveis: SPARK_HOME (pasta do Spark; padrão ~/.spark) e CLAUDE_CONFIG_DIR (a do próprio Claude Code).
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, resolve } from "node:path";

const MARKETPLACE = "claude-boost";
// Fora da cópia: o que só serve para montar e distribuir o Spark (na raiz do kit) e o que é de cada máquina.
const FORA_NA_RAIZ = new Set(["instalador", "site", "supabase", ".cache-traducao"]);
const FORA_SEMPRE = new Set([".git", "node_modules", "__pycache__", ".DS_Store"]);
const WIN = process.platform === "win32";

const args = process.argv.slice(2);
const origem = args[0] && !args[0].startsWith("--") ? resolve(args[0]) : null;
const modo = args.includes("--aplicar") ? "aplicar" : args.includes("--verificar") ? "verificar" : null;
const forcar = args.includes("--forcar");
const iClaude = args.indexOf("--claude");
const CLAUDE = iClaude >= 0 && args[iClaude + 1] ? args[iClaude + 1] : "claude";
if (!origem || !modo) {
  console.error("Uso: node registrar-kit.mjs <pasta do kit> --verificar | --aplicar [--forcar] [--claude <claude>]");
  process.exit(64);
}

const FIXO = resolve(join(process.env.SPARK_HOME || join(homedir(), ".spark"), "kit"));
const CONFIG = process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
const igual = (a, b) => (WIN ? a.toLowerCase() === b.toLowerCase() : a === b);
const semBarra = (p) => p.replace(/[\\/]+$/, "");

function claude(...a) {
  let r = spawnSync(CLAUDE, a, { encoding: "utf8", windowsHide: true });
  // O "claude" instalado pelo npm no Windows é um claude.cmd, que só roda por um shell.
  if (r.error && WIN) {
    const citar = (x) => (/[\s"&|<>^]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x);
    r = spawnSync(citar(CLAUDE), a.map(citar), { encoding: "utf8", windowsHide: true, shell: true });
  }
  if (r.error) throw new Error(`não consegui rodar o Claude Code (${CLAUDE}): ${r.error.message}`);
  return { codigo: r.status ?? 1, saida: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim() };
}

function json(...a) {
  const r = claude(...a);
  const inicio = r.saida.search(/[[{]/);
  try { return JSON.parse(r.saida.slice(inicio)); } catch { throw new Error(`resposta inesperada de "claude ${a.join(" ")}": ${r.saida.slice(0, 300)}`); }
}

// A versão do kit é o primeiro "## X.Y.Z" do CHANGELOG ("## Não lançado" não conta).
function versao(kit) {
  try { return readFileSync(join(kit, "CHANGELOG.md"), "utf8").match(/^##\s+v?(\d+\.\d+\.\d+)/m)?.[1] ?? null; } catch { return null; }
}
function maisNova(a, b) {
  const pa = a.split(".").map(Number), pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] > pb[i];
  return false;
}

function situacao() {
  const lista = json("plugin", "marketplace", "list", "--json");
  const m = lista.find((x) => x.name === MARKETPLACE);
  const atual = m ? semBarra(m.path || m.installLocation || "") : null;
  return {
    situacao: !m ? "nenhum" : atual && igual(resolve(atual), FIXO) ? "fixo" : "outro",
    atual, fixo: FIXO, versaoNova: versao(origem), versaoFixa: existsSync(FIXO) ? versao(FIXO) : null,
  };
}

function fora(caminhoRelativo) {
  const partes = caminhoRelativo.split(/[\\/]/).filter(Boolean);
  if (!partes.length) return false;
  if (FORA_NA_RAIZ.has(partes[0])) return true;
  const nome = partes[partes.length - 1];
  return FORA_SEMPRE.has(nome) || /\.log$/i.test(nome);
}

// Espelha a origem na pasta fixa: sobrescreve o que mudou e apaga o que saiu do kit.
// O que fica de fora (node_modules, por exemplo) não é copiado nem apagado.
function copiarKit() {
  if (igual(origem, FIXO)) { console.log("O kit já está na pasta fixa."); return; }
  if (!existsSync(join(origem, ".claude-plugin", "marketplace.json"))) throw new Error(`não achei o kit em ${origem}`);
  mkdirSync(FIXO, { recursive: true });
  const falhas = [];
  try {
    cpSync(origem, FIXO, { recursive: true, force: true, filter: (p) => !fora(relative(origem, p)) });
  } catch (e) { falhas.push(e.message); }
  (function limpar(dir) {
    for (const nome of readdirSync(dir)) {
      const aqui = join(dir, nome);
      const rel = relative(FIXO, aqui);
      if (fora(rel)) continue;
      if (!existsSync(join(origem, rel))) {
        try { rmSync(aqui, { recursive: true, force: true }); } catch (e) { falhas.push(e.message); }
      } else if (statSync(aqui).isDirectory()) limpar(aqui);
    }
  })(FIXO);
  if (falhas.length) throw new Error(`alguns arquivos do kit estão em uso. Feche o app do Claude e rode o instalador de novo.\n${falhas.slice(0, 3).join("\n")}`);
  console.log(`Kit copiado para ${FIXO}`);
}

function pluginsDoKit() {
  return json("plugin", "list", "--json")
    .filter((p) => p.id?.endsWith(`@${MARKETPLACE}`) && (p.scope ?? "user") === "user")
    .map((p) => ({ id: p.id, ligado: p.enabled !== false }));
}

// As opções que a pessoa escolheu em cada plugin ficam no settings.json do Claude Code; o "remove" do marketplace apaga.
function opcoesSalvas() {
  try { return JSON.parse(readFileSync(join(CONFIG, "settings.json"), "utf8")).pluginConfigs ?? {}; } catch { return {}; }
}

function instalar(id, opcoes = {}) {
  const extra = Object.entries(opcoes ?? {}).flatMap(([k, v]) => ["--config", `${k}=${typeof v === "string" ? v : JSON.stringify(v)}`]);
  const r = claude("plugin", "install", id, ...extra);
  console.log(`  ${id}: ${r.codigo === 0 ? "instalado" : `não instalou (${r.saida.split("\n").pop()})`}`);
  return r.codigo === 0;
}

function aplicar() {
  const antes = situacao();
  const { versaoNova: nova, versaoFixa: fixa } = antes;
  if (!forcar && nova && fixa && maisNova(fixa, nova)) {
    console.log(`A pasta fixa já tem o kit ${fixa}, mais novo que este (${nova}). Mantive o ${fixa}.`);
  } else copiarKit();

  if (antes.situacao === "fixo") {
    console.log("Kit já registrado na pasta fixa. Atualizando os plugins no lugar…");
    claude("plugin", "marketplace", "update", MARKETPLACE);
    for (const p of pluginsDoKit()) {
      const r = claude("plugin", "update", p.id);
      console.log(`  ${p.id}: ${r.codigo === 0 ? r.saida.split("\n").pop() : "não atualizou"}`);
    }
  } else {
    let guardados = [];
    let opcoes = {};
    if (antes.situacao === "outro") {
      guardados = pluginsDoKit();
      opcoes = opcoesSalvas();
      console.log(`O kit estava registrado em ${antes.atual}. Passando para ${FIXO} (${guardados.length} plugins).`);
      const r = claude("plugin", "marketplace", "remove", MARKETPLACE);
      if (r.codigo !== 0) throw new Error(`não consegui tirar o registro antigo: ${r.saida}`);
    }
    const r = claude("plugin", "marketplace", "add", FIXO);
    if (r.codigo !== 0) {
      // Desfaz: volta o registro antigo, para o Claude não ficar sem o kit.
      if (antes.atual && existsSync(antes.atual)) {
        claude("plugin", "marketplace", "add", antes.atual);
        for (const p of guardados) if (instalar(p.id, opcoes[p.id]?.options) && !p.ligado) claude("plugin", "disable", p.id);
      }
      throw new Error(`não consegui registrar o kit: ${r.saida}`);
    }
    console.log(`Kit registrado: ${FIXO}`);
    for (const p of guardados) {
      if (instalar(p.id, opcoes[p.id]?.options) && !p.ligado) claude("plugin", "disable", p.id);
    }
  }

  // O assistente (boost-onboarding) é o mínimo para o resto da instalação.
  if (!pluginsDoKit().some((p) => p.id === `boost-onboarding@${MARKETPLACE}`)) instalar(`boost-onboarding@${MARKETPLACE}`);
  console.log(`KIT=${FIXO}`);
}

try {
  if (modo === "verificar") console.log(JSON.stringify(situacao()));
  else aplicar();
} catch (e) {
  console.error(`ERRO: ${e.message}`);
  process.exit(1);
}
