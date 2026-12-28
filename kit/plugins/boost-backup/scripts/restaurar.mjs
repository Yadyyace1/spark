// Restaura um backup feito pelo backup.mjs. Uso: node restaurar.mjs <arquivo.json> [--aplicar]
// Sem --aplicar só mostra o que mudaria (nada é alterado). Com --aplicar:
//   1. guarda uma cópia do que vai ser sobrescrito em ~/Spark/Backups/antes-de-restaurar-<data>/;
//   2. grava os arquivos (settings, CLAUDE.md, skills, memórias...);
//   3. adiciona os marketplaces que faltam e instala os plugins (desligando os que estavam desligados);
//   4. adiciona os MCPs que faltam (os de projeto só se a pasta do projeto existir neste computador);
//   5. lista as variáveis de segredo que a pessoa precisa preencher.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";

const args = process.argv.slice(2);
const arquivo = args.find((a) => !a.startsWith("--"));
const aplicar = args.includes("--aplicar");
if (!arquivo || !existsSync(arquivo)) { console.error("uso: node restaurar.mjs <claude-backup-....json> [--aplicar]"); process.exit(1); }

const b = JSON.parse(readFileSync(arquivo, "utf8"));
if (b.formato !== "claude-boost-backup") { console.error("Este arquivo não é um backup do Spark."); process.exit(1); }

const casa = homedir();
const dirClaude = join(casa, ".claude");
const win = platform() === "win32";
const exe = win ? "claude.exe" : "claude";
function claude(a, opcoes = {}) {
  try { return { ok: true, saida: execFileSync(exe, a, { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 180000, ...opcoes }) }; }
  catch (e) { return { ok: false, saida: String(e.stderr || e.stdout || e.message) }; }
}
const json = (t, padrao) => { try { return JSON.parse(t); } catch { return padrao; } };

// Mac e Linux: o app do Claude não lê as variáveis do Terminal, então um ${CHAVE} na configuração de um MCP
// não seria trocado pelo valor. Aqui ele vira o valor na hora, lido do ambiente ou do ~/.config/spark/segredos.sh
// (onde o Spark guarda as chaves). MCP com chave do backup ainda sem valor fica esperando: rodar de novo adiciona só ele.
const ARQ_SEGREDOS = join(casa, ".config", "spark", "segredos.sh");
function valorSegredo(nome) {
  if (process.env[nome]) return process.env[nome];
  if (win || !existsSync(ARQ_SEGREDOS)) return "";
  try { return execFileSync("/bin/sh", ["-c", '. "$1" >/dev/null 2>&1; printenv "$2"', "sh", ARQ_SEGREDOS, nome], { encoding: "utf8" }).replace(/\n$/, ""); }
  catch { return ""; }
}
const chavesDoBackup = new Set((b.segredos_para_preencher ?? []).map((s) => s.variavel));
const esperandoChave = new Set();
/** Devolve a configuração pronta para gravar, ou null se falta alguma chave do backup (só no Mac/Linux). */
function prepararMcp(cfg) {
  if (win) return cfg;
  let txt = JSON.stringify(cfg);
  const usadas = [...new Set([...txt.matchAll(/\$\{([A-Z][A-Z0-9_]*)\}/g)].map((m) => m[1]))];
  const faltando = usadas.filter((v) => chavesDoBackup.has(v) && !valorSegredo(v));
  if (faltando.length) { faltando.forEach((v) => esperandoChave.add(v)); return null; }
  for (const v of usadas) {
    const valor = valorSegredo(v);
    if (valor) txt = txt.split(`\${${v}}`).join(JSON.stringify(valor).slice(1, -1));
  }
  return JSON.parse(txt);
}

// Segurança: o backup pode vir de outra máquina ou conta. Nunca grave fora de ~/.claude, mesmo que o arquivo
// tenha sido adulterado com um caminho como "../../.../Inicializar/x.bat".
function dentroDaPasta(rel) {
  if (typeof rel !== "string" || !rel || isAbsolute(rel)) return false;
  const dentro = relative(dirClaude, resolve(dirClaude, rel));
  return dentro !== "" && !dentro.startsWith("..") && !isAbsolute(dentro);
}
const arquivos = Object.entries(b.arquivos ?? {}).filter(([rel]) => {
  if (dentroDaPasta(rel)) return true;
  console.log(`⚠ ignorei um arquivo do backup com caminho suspeito (fora de .claude): ${rel}`);
  return false;
});
const marketsJa = new Set(json(claude(["plugin", "marketplace", "list", "--json"]).saida, []).map((m) => m.name));
const pluginsJa = new Map(json(claude(["plugin", "list", "--json"]).saida, []).map((p) => [p.id, p]));
const mcpsJa = new Set();
for (const arq of [join(casa, ".claude.json"), join(dirClaude, ".claude.json")]) {
  const cfg = json(existsSync(arq) ? readFileSync(arq, "utf8") : "{}", {});
  for (const n of Object.keys(cfg.mcpServers ?? {})) mcpsJa.add(`usuario:${n}`);
  for (const [pasta, p] of Object.entries(cfg.projects ?? {})) for (const n of Object.keys(p.mcpServers ?? {})) mcpsJa.add(`${pasta}:${n}`);
}

const novos = arquivos.filter(([rel]) => !existsSync(join(dirClaude, rel)));
const mudados = arquivos.filter(([rel, txt]) => existsSync(join(dirClaude, rel)) && readFileSync(join(dirClaude, rel), "utf8") !== txt);
const marketsFaltam = (b.marketplaces ?? []).filter((m) => !marketsJa.has(m.nome));
const pluginsFaltam = (b.plugins ?? []).filter((p) => !pluginsJa.has(p.id));
const mcpsUsuario = Object.entries(b.mcps?.usuario ?? {}).filter(([n]) => !mcpsJa.has(`usuario:${n}`));
const mcpsProjeto = Object.entries(b.mcps?.projetos ?? {}).flatMap(([pasta, s]) => Object.entries(s).filter(([n]) => !mcpsJa.has(`${pasta}:${n}`)).map(([n, c]) => [pasta, n, c]));

console.log(`Backup de ${b.criado_em} (${b.computador}, Claude Code ${b.claude_code || "?"})`);
console.log(`Arquivos: ${novos.length} novos, ${mudados.length} diferentes, ${arquivos.length - novos.length - mudados.length} iguais`);
console.log(`Marketplaces a adicionar: ${marketsFaltam.map((m) => m.nome).join(", ") || "nenhum"}`);
console.log(`Plugins a instalar: ${pluginsFaltam.map((p) => p.id).join(", ") || "nenhum"}`);
console.log(`MCPs a adicionar: ${[...mcpsUsuario.map(([n]) => n), ...mcpsProjeto.map(([p, n]) => `${n} (${p})`)].join(", ") || "nenhum"}`);
if (!aplicar) { console.log("\nNada foi alterado. Para restaurar de verdade, rode de novo com --aplicar."); process.exit(0); }

// 1 e 2: arquivos, com cópia do que vai ser sobrescrito
const carimbo = new Date().toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
const guarda = join(casa, "Spark", "Backups", `antes-de-restaurar-${carimbo}`);
for (const [rel] of mudados) { const dest = join(guarda, rel); mkdirSync(dirname(dest), { recursive: true }); copyFileSync(join(dirClaude, rel), dest); }
for (const [rel, txt] of [...novos, ...mudados]) { const dest = join(dirClaude, rel); mkdirSync(dirname(dest), { recursive: true }); writeFileSync(dest, txt); }
console.log(`\n✓ ${novos.length + mudados.length} arquivos gravados${mudados.length ? ` (cópia do que existia em ${guarda})` : ""}`);

// 3: marketplaces e plugins
for (const m of marketsFaltam) {
  const fonte = m.repo ?? (m.pasta && existsSync(m.pasta) ? m.pasta : m.url);
  if (!fonte) { console.log(`⚠ marketplace ${m.nome}: sem origem acessível, pulei`); continue; }
  const r = claude(["plugin", "marketplace", "add", fonte]);
  console.log(`${r.ok ? "✓" : "⚠"} marketplace ${m.nome}${r.ok ? "" : `: ${r.saida.trim().split("\n").pop()}`}`);
}
for (const p of b.plugins ?? []) {
  if (!pluginsJa.has(p.id)) {
    const r = claude(["plugin", "install", p.id]);
    console.log(`${r.ok ? "✓" : "⚠"} plugin ${p.id}${r.ok ? "" : `: ${r.saida.trim().split("\n").pop()}`}`);
  }
  if (!p.ligado) claude(["plugin", "disable", p.id]);
}

// 4: MCPs (o JSON vai pela entrada padrão, nunca na linha de comando)
for (const [n, cfgBackup] of mcpsUsuario) {
  const cfg = prepararMcp(cfgBackup);
  if (!cfg) { console.log(`· MCP ${n}: esperando a chave (veja abaixo)`); continue; }
  const r = claude(["mcp", "add-json", n, "-", "-s", "user"], { input: JSON.stringify(cfg) });
  console.log(`${r.ok ? "✓" : "⚠"} MCP ${n}${r.ok ? "" : `: ${r.saida.trim().split("\n").pop()}`}`);
}
for (const [pasta, n, cfgBackup] of mcpsProjeto) {
  if (!existsSync(pasta)) { console.log(`· MCP ${n}: a pasta ${pasta} não existe aqui, pulei`); continue; }
  const cfg = prepararMcp(cfgBackup);
  if (!cfg) { console.log(`· MCP ${n} (${pasta}): esperando a chave (veja abaixo)`); continue; }
  const r = claude(["mcp", "add-json", n, "-", "-s", "local"], { input: JSON.stringify(cfg), cwd: pasta });
  console.log(`${r.ok ? "✓" : "⚠"} MCP ${n} (${pasta})`);
}

// 5: segredos
// No Mac/Linux, só as chaves dos MCPs que ficaram esperando (os que já existem já têm o valor gravado).
const faltam = (b.segredos_para_preencher ?? []).filter((s) => (win ? !process.env[s.variavel] : esperandoChave.has(s.variavel)));
if (faltam.length && win) {
  console.log("\nPreencha estas variáveis (as chaves de cada serviço), cada uma no seu terminal, sem colar no chat:");
  for (const s of faltam) console.log(`  [Environment]::SetEnvironmentVariable("${s.variavel}", "COLE_AQUI", "User")   # ${s.servidor} (${s.chave})`);
} else if (faltam.length) {
  console.log("\nPreencha estas chaves no Terminal, uma linha por chave, trocando COLE_AQUI pela chave (nunca no chat).");
  console.log("Elas ficam em ~/.config/spark/segredos.sh, que só o seu usuário lê:");
  console.log("  mkdir -p ~/.config/spark && touch ~/.config/spark/segredos.sh && chmod 600 ~/.config/spark/segredos.sh");
  for (const s of faltam) console.log(`  echo "export ${s.variavel}='COLE_AQUI'" >> ~/.config/spark/segredos.sh   # ${s.servidor} (${s.chave})`);
  if (esperandoChave.size) console.log("Depois rode a restauração de novo com --aplicar: ela adiciona só os MCPs que ficaram esperando a chave.");
}
console.log("\nPronto. Reinicie o Claude para valer tudo.");
