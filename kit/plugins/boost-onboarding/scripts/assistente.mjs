// Abre o assistente de onboarding no navegador e espera a confirmação.
// Uso: node scripts/assistente.mjs --saida <pasta> [--ambiente <ambiente.json>] [--respostas <perfil.json>] [--porta 47391 (0 = qualquer livre)] [--sem-abrir] [--instalar]
//
// Sem --instalar: grava <pasta>/selecao.json quando a pessoa confirma e encerra (o Claude instala depois, pela skill).
// Com --instalar: depois da confirmação, gera o plano e a própria página instala tudo, item por item,
// com a pessoa confirmando. Só roda os comandos do plano gerado aqui, nunca um comando vindo da página.
//
// Escuta só em 127.0.0.1. Todo pedido que muda algo precisa do código secreto desta execução
// (vai na URL aberta, ?t=...), para outra página aberta no navegador não conseguir disparar nada.
import { createServer } from "node:http";
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, appendFileSync, chmodSync } from "node:fs";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { dirname, join, normalize, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir, platform } from "node:os";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const saida = opt("--saida");
if (!saida) { console.error("uso: node scripts/assistente.mjs --saida <pasta>"); process.exit(1); }
const ambienteArq = opt("--ambiente");
const respostasArq = opt("--respostas"); // respostas pré-preenchidas pelo consultor (perfil pronto)
// Porta fixa por padrão: o progresso, o idioma e o tutorial ficam guardados no navegador por endereço (com a porta),
// então uma porta nova a cada execução fazia a pessoa perder tudo ao abrir de novo. Se estiver ocupada, usa uma livre.
const PORTA_PADRAO = 47391;
const portaPedida = opt("--porta");
const porta = portaPedida === undefined ? PORTA_PADRAO : Number(portaPedida);
const modoInstalar = args.includes("--instalar");
const LIMITE_MIN = modoInstalar ? 180 : 45;
const TOKEN = randomBytes(18).toString("base64url");
const win = platform() === "win32";
// Sistema real desta máquina. É ele que decide o escape dos comandos do plano, nunca o que a página manda.
const SISTEMA = win ? "win" : platform() === "darwin" ? "mac" : "linux";

const TIPOS = { ".html": "text/html; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png" };
const PERMITIDOS = ["assistente", "dados"];
// Interface nova (React + shadcn, compilada em app/dist). Se não existir, usa a página simples de assistente/.
const DIST = join(raiz, "app", "dist");
const temApp = existsSync(join(DIST, "index.html"));

// Contas do Spark (login): projeto do Supabase em dados/marca.json ("supabase": { "url", "chave" }, "site"),
// ou SPARK_SUPABASE_URL / SPARK_SUPABASE_CHAVE / SPARK_SITE. A chave é a publicável (a RLS do banco protege os dados).
// Só https (ou localhost, para teste).
// Login desligado ("login": false na marca, ou SPARK_SEM_LOGIN=1): o assistente abre direto, sem a tela de
// entrar, como na consultoria (sem plano conferido, tudo liberado). A configuração das contas fica guardada.
const CONTAS = (() => {
  let marca = {};
  try { marca = JSON.parse(readFileSync(join(raiz, "dados", "marca.json"), "utf8")); } catch { /* sem marca */ }
  const semLogin = marca.login === false || process.env.SPARK_SEM_LOGIN === "1";
  const url = semLogin ? "" : process.env.SPARK_SUPABASE_URL ?? marca.supabase?.url ?? "";
  const chave = process.env.SPARK_SUPABASE_CHAVE ?? marca.supabase?.chave ?? "";
  const site = process.env.SPARK_SITE ?? marca.site ?? "";
  const seguro = (s) => { try { const u = new URL(s); return u.protocol === "https:" || /^(127\.0\.0\.1|localhost)$/.test(u.hostname) ? u.origin : ""; } catch { return ""; } };
  const origem = seguro(url);
  return { origem, config: origem && chave ? { supabase: { url: origem, chave }, site: seguro(site) || undefined } : { site: seguro(site) || undefined } };
})();
const API_CONTAS = CONTAS.origem;

// Plano grátis × Pro (dados/planos.json; a tela usa as mesmas regras para os cadeados). Quem garante é aqui:
// com contas ligadas, a seleção de quem não tem o Pro perde os itens, as skills e o nível de uso do Pro.
// Sem contas (Spark usado na consultoria, sem login), libera tudo.
const lerJson = (arq) => { try { return JSON.parse(readFileSync(join(raiz, "dados", arq), "utf8")); } catch { return null; } };
const REGRAS = lerJson("planos.json");
const CATALOGO = new Map((lerJson("catalogo.json")?.itens ?? []).map((i) => [i.id, i]));
function itemPro(i) {
  if (!REGRAS || i.tipo === "requisito" || REGRAS.itens.gratis.includes(i.id)) return false;
  if (REGRAS.itens.pro.includes(i.id)) return true;
  if (i.kit) return false;
  if ((i.passos ?? []).some((p) => p.tipo === "segredo" || p.tipo === "login")) return true;
  if ((i.custo?.tipo ?? "gratis") !== "gratis") return true;
  return i.tipo === "nativo";
}
/** Plano da conta, conferido no Supabase com o acesso de quem está logado (a RLS só devolve a própria assinatura). */
async function planoDaConta(acesso) {
  if (!CONTAS.config.supabase || !REGRAS) return "livre";
  if (typeof acesso !== "string" || !acesso || acesso.length > 8192) return "gratis";
  try {
    const r = await fetch(`${CONTAS.config.supabase.url}/rest/v1/assinaturas?select=plano,ativo_ate`, {
      headers: { apikey: CONTAS.config.supabase.chave, Authorization: `Bearer ${acesso}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return "gratis";
    const [a] = await r.json();
    const vale = a?.ativo_ate && new Date(a.ativo_ate) > new Date();
    return a?.plano === "vitalicio" || ((a?.plano === "anual" || a?.plano === "mensal") && vale) ? a.plano : "gratis";
  } catch { return "gratis"; }
}
/** Tira da seleção o que é do Pro (plano grátis). */
function soGratis(corpo) {
  const tirados = [];
  const fica = (lista, livre) => (Array.isArray(lista) ? lista : []).filter((id) => (livre(String(id)) ? true : (tirados.push(String(id)), false)));
  corpo.selecao = fica(corpo.selecao, (id) => { const i = CATALOGO.get(id); return !i || !itemPro(i); });
  corpo.skills = fica(corpo.skills, (id) => REGRAS.skills_gratis.includes(id));
  corpo.desligados = (Array.isArray(corpo.desligados) ? corpo.desligados : []).filter((id) => corpo.selecao.includes(id));
  if (corpo.respostas?.economia && !REGRAS.economia_gratis.includes(corpo.respostas.economia)) corpo.respostas.economia = "media";
  corpo.tirados_do_pro = tirados;
}
const SEGURANCA = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'${API_CONTAS ? " " + API_CONTAS : ""}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
};
// Fundo com foto: só aceita o mosaico que o próprio assistente monta (app/src/lib/mosaico.ts). O <svg> e cada <rect>
// têm exatamente estes atributos, nesta ordem; qualquer outro (onload, href, style...) é recusado.
const NUM = String.raw`\d{1,5}(?:\.\d{1,20})?`;
const SVG_TOPO = /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="[\d. ]{1,40}"(?: preserveAspectRatio="[A-Za-z ]{1,30}")?>/;
const SVG_RET = new RegExp(String.raw`\s*<rect x="${NUM}" y="${NUM}" width="${NUM}" height="${NUM}" fill="#[0-9a-fA-F]{6}"\/>`, "y");
function mosaicoValido(svg) {
  if (typeof svg !== "string" || svg.length > 131000) return false;
  const topo = SVG_TOPO.exec(svg);
  if (!topo) return false;
  let i = topo[0].length, n = 0;
  for (;;) { SVG_RET.lastIndex = i; if (!SVG_RET.exec(svg)) break; i = SVG_RET.lastIndex; n++; }
  return n > 0 && /^\s*<\/svg>\s*$/.test(svg.slice(i));
}

function servir(res, arquivo) {
  res.writeHead(200, { "Content-Type": TIPOS[extname(arquivo)] || "application/octet-stream", "Cache-Control": "no-store", ...SEGURANCA });
  res.end(readFileSync(arquivo));
}
function json(res, status, obj) {
  res.writeHead(status, { "Content-Type": TIPOS[".json"], "Cache-Control": "no-store", ...SEGURANCA });
  res.end(JSON.stringify(obj));
}
function lerCorpo(req) {
  return new Promise((ok, falha) => {
    let corpo = "";
    req.on("data", (c) => { corpo += c; if (corpo.length > 1e6) req.destroy(); });
    req.on("end", () => { try { ok(JSON.parse(corpo || "{}")); } catch (e) { falha(e); } });
  });
}

// ---------- modo instalação ----------
let plano = null; // { sistema, itens: [...] } gerado por plano.mjs a partir da seleção confirmada
let claudeMd = "";
const ocupado = new Set();

function gerarPlano() {
  execFileSync(process.execPath, [join(raiz, "scripts", "plano.mjs"), saida], { stdio: "ignore" });
  plano = JSON.parse(readFileSync(join(saida, "plano.json"), "utf8"));
  claudeMd = readFileSync(join(saida, "claude-md-sugerido.md"), "utf8");
}

const variaveisDoPlano = () => new Set((plano?.itens ?? []).flatMap((i) => i.passos.filter((p) => p.tipo === "segredo").map((p) => p.variavel)));
// As chaves que a pessoa pode colar logo no começo (antes do plano existir): só as dos passos "segredo" do catálogo.
const VARIAVEIS_CATALOGO = new Set([...CATALOGO.values()].flatMap((i) => (i.passos ?? []).filter((p) => p.tipo === "segredo" && p.var).map((p) => p.var)));
const variavelPermitida = (nome) => VARIAVEIS_CATALOGO.has(nome) || variaveisDoPlano().has(nome);

const NOME_VALIDO = /^[A-Z][A-Z0-9_]{1,63}$/;
// No Mac e no Linux as chaves ficam em ~/.config/spark/segredos.sh (permissão 600, só o usuário lê),
// carregado pelo ~/.zshrc (e pelo ~/.bash_profile, se a pessoa tiver um).
const ARQ_SEGREDOS = join(homedir(), ".config", "spark", "segredos.sh");
function segredoSalvo(nome) {
  if (!NOME_VALIDO.test(nome)) return false;
  if (process.env[nome]) return true;
  if (!win) {
    try { return readFileSync(ARQ_SEGREDOS, "utf8").includes(`export ${nome}=`); } catch { return false; }
  }
  try {
    const v = execFileSync("powershell.exe", ["-NoProfile", "-Command", `[Environment]::GetEnvironmentVariable('${nome}','User')`], { encoding: "utf8" });
    return v.trim().length > 0;
  } catch { return false; }
}
/** Quais destas chaves já estão salvas (só sim ou não, nunca o valor). No Windows, um PowerShell só para todas. */
function segredosSalvos(nomes) {
  const validos = [...nomes].filter((n) => NOME_VALIDO.test(n));
  const salvos = new Set(validos.filter((n) => process.env[n]));
  const falta = validos.filter((n) => !salvos.has(n));
  if (falta.length && !win) {
    let txt = "";
    try { txt = readFileSync(ARQ_SEGREDOS, "utf8"); } catch { /* ainda sem arquivo */ }
    for (const n of falta) if (txt.includes(`export ${n}=`)) salvos.add(n);
  } else if (falta.length) {
    try {
      const lista = falta.map((n) => `'${n}'`).join(",");
      const v = execFileSync("powershell.exe", ["-NoProfile", "-Command", `foreach ($n in @(${lista})) { if ([Environment]::GetEnvironmentVariable($n,'User')) { $n } }`], { encoding: "utf8", windowsHide: true });
      for (const n of v.split(/\r?\n/).map((l) => l.trim())) if (falta.includes(n)) salvos.add(n);
    } catch { /* sem PowerShell: fica como não salva */ }
  }
  return Object.fromEntries(validos.map((n) => [n, salvos.has(n)]));
}

// Pastas onde os programas do plano se instalam e que nem sempre estão no PATH do registro:
// o Claude Code (~\.local\bin), o npm global, o uv/uvx e o bun. Sem elas, o PowerShell responde
// "o termo 'claude' não é reconhecido" logo depois de uma instalação nova.
const EXTRAS_PATH = win
  ? [join(homedir(), ".local", "bin"), join(process.env.APPDATA ?? "", "npm"), join(homedir(), ".bun", "bin"), join(homedir(), ".cargo", "bin")]
  : ["/opt/homebrew/bin", "/usr/local/bin", join(homedir(), ".local", "bin"), join(homedir(), ".bun", "bin"), join(homedir(), ".cargo", "bin")];
const extrasPs = EXTRAS_PATH.map((p) => `'${p.replace(/'/g, "''")}'`).join(", ");

// Roda um comando do plano no PowerShell (Windows) ou no shell (mac/linux), com o PATH recarregado
// (programas que acabaram de ser instalados já aparecem). Devolve a saída e o código.
// No Mac, o -l roda o path_helper, que põe /usr/bin antes do Homebrew: as pastas extras vão na frente,
// como no Spark para Mac.command. E as chaves já salvas são carregadas, para um "$CHAVE" do plano nunca
// virar vazio quando o instalador é aberto de novo num Terminal que ainda não leu o ~/.zshrc.
const carregarSegredos = '[ -f "$HOME/.config/spark/segredos.sh" ] && . "$HOME/.config/spark/segredos.sh"; ';
function rodar(comando) {
  return new Promise((ok) => {
    const prefixo = `$env:Path = (@([Environment]::GetEnvironmentVariable('Path','Machine'), [Environment]::GetEnvironmentVariable('Path','User'), $env:Path) + @(${extrasPs})) -join ';'; [Console]::OutputEncoding = [Text.Encoding]::UTF8; `;
    const [exe, a] = win
      ? ["powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", prefixo + comando]]
      : ["/bin/sh", ["-lc", `export PATH="${EXTRAS_PATH.join(":")}:$PATH"; ${carregarSegredos}${comando}`]];
    const p = spawn(exe, a, { env: process.env, windowsHide: true });
    let texto = "";
    const juntar = (d) => { texto = (texto + d.toString()).slice(-6000); };
    p.stdout.on("data", juntar);
    p.stderr.on("data", juntar);
    p.on("close", (codigo) => ok({ codigo, saida: texto.trim() }));
    p.on("error", (e) => ok({ codigo: -1, saida: String(e) }));
  });
}

async function executarItem(id) {
  const item = plano?.itens.find((i) => i.id === id);
  if (!item) return { ok: false, erro: "item fora do plano" };
  const faltando = item.passos.filter((p) => p.tipo === "segredo" && !segredoSalvo(p.variavel)).map((p) => p.variavel);
  if (faltando.length) return { ok: false, erro: `falta salvar: ${faltando.join(", ")}` };
  const resultados = [];
  for (const p of item.passos) {
    if (p.tipo !== "cmd" || !p.comando) continue;
    const r = await rodar(p.comando);
    resultados.push({ comando: p.comando, ...r });
    const comChave = item.passos.some((q) => q.tipo === "segredo");
    try { appendFileSync(join(saida, "execucao.log"), `[${new Date().toISOString()}] ${id} · código ${r.codigo}\n$ ${p.comando}\n${comChave ? "(saída omitida: este item usa uma chave)" : r.saida}\n\n`); } catch { /* log é só ajuda */ }
    // "já instalado / já existe" não é erro para a pessoa
    if (r.codigo !== 0 && !/already|exists|já (está|existe)|já instalad|pacote existente|nenhuma atualiza|no (available|applicable) upgrade/i.test(r.saida)) return { ok: false, resultados };
  }
  if (item.desligar_depois) resultados.push({ comando: item.desligar_depois, ...(await rodar(item.desligar_depois)) });
  return { ok: true, resultados };
}

function salvarSegredo(nome, valor) {
  return new Promise((ok) => {
    if (!NOME_VALIDO.test(nome) || /[\r\n\0]/.test(valor)) return ok({ ok: false });
    if (!win) {
      try {
        mkdirSync(join(homedir(), ".config", "spark"), { recursive: true });
        const atual = existsSync(ARQ_SEGREDOS) ? readFileSync(ARQ_SEGREDOS, "utf8").split("\n").filter((l) => l && !l.startsWith(`export ${nome}=`)) : ["# Chaves salvas pelo Spark. Só você lê este arquivo (permissão 600)."];
        atual.push(`export ${nome}='${valor.replace(/'/g, "'\\''")}'`);
        writeFileSync(ARQ_SEGREDOS, atual.join("\n") + "\n", { mode: 0o600 });
        chmodSync(ARQ_SEGREDOS, 0o600);
        process.env[nome] = valor; // só depois de gravar: a instalação desta sessão e a próxima abertura veem o mesmo
        const linha = '[ -f "$HOME/.config/spark/segredos.sh" ] && . "$HOME/.config/spark/segredos.sh"';
        for (const rc of [".zshrc", ".bash_profile"]) {
          const arq = join(homedir(), rc);
          // O ~/.bash_profile só se já existir: criar um novo faz o bash deixar de ler o ~/.profile da pessoa.
          if (rc === ".bash_profile" && !existsSync(arq)) continue;
          const txt = existsSync(arq) ? readFileSync(arq, "utf8") : "";
          if (!txt.includes(".config/spark/segredos.sh")) appendFileSync(arq, `${txt && !txt.endsWith("\n") ? "\n" : ""}\n# Spark: chaves dos conectores\n${linha}\n`);
        }
        return ok({ ok: true });
      } catch (e) {
        return ok({ ok: false, aviso: String(e.message) });
      }
    }
    // O valor vai por variável de ambiente do processo filho: nunca aparece na linha de comando nem em log.
    const p = spawn("powershell.exe", ["-NoProfile", "-Command", "[Environment]::SetEnvironmentVariable($env:BOOST_NOME, $env:BOOST_VALOR, 'User')"], {
      env: { ...process.env, BOOST_NOME: nome, BOOST_VALOR: valor }, windowsHide: true,
    });
    p.on("close", (c) => { if (c === 0) process.env[nome] = valor; ok({ ok: c === 0 }); });
    p.on("error", () => ok({ ok: false }));
  });
}

function aplicarClaudeMd() {
  const dir = join(homedir(), ".claude");
  const arq = join(dir, "CLAUDE.md");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const atual = existsSync(arq) ? readFileSync(arq, "utf8") : "";
  if (atual.includes("<!-- claude-boost:onboarding -->")) return { ok: true, jaTinha: true };
  if (atual) copyFileSync(arq, `${arq}.bak-boost-${new Date().toISOString().slice(0, 10)}`);
  appendFileSync(arq, `${atual && !atual.endsWith("\n") ? "\n" : ""}\n<!-- claude-boost:onboarding -->\n${claudeMd}`);
  return { ok: true, arquivo: arq };
}

// ---------- chat de suporte ----------
// Usa o Claude Code da própria pessoa (já logado), sem nenhuma ferramenta, conector, plugin ou hook:
// ele só conversa. Uma pergunta por vez, resposta curta, em português.
let ajudando = false;
const SUPORTE = `Você é o suporte do Spark, um assistente que instala e configura o Claude Code no computador de pessoas leigas.
Responda em português do Brasil, curto (até 6 frases ou uma lista curta), simples e sem jargão; explique termos técnicos em meia frase.
Você NÃO roda comandos nem mexe no computador: explique o que a pessoa deve clicar ou fazer nesta página.
Regras:
- Nunca peça senha, chave, token ou código no chat. Chaves vão no campo protegido do cartão do item ("Cole a chave aqui" → Salvar); ficam só no computador da pessoa.
- Logins e conectores: o botão "Abrir" do cartão leva à página certa; depois a pessoa clica em "Já fiz".
- "Instalar os automáticos" instala de uma vez o que não precisa da pessoa. Item com erro: "Ver o que aconteceu" mostra a saída; "Tentar de novo" repete.
- Nada aqui apaga as configurações da pessoa: plugins e conectores são acrescentados, e o CLAUDE.md recebe um texto no fim, com cópia de segurança antes.
- Depois de terminar, a pessoa fecha e abre o app do Claude para os plugins, temas e o painel carregarem.
- Se não souber, diga que não sabe e sugira falar com o consultor. Não invente comandos.`;

function contextoDoPlano(extra) {
  const linhas = (plano?.itens ?? []).map((i) => {
    const passos = i.passos.map((p) => p.tipo === "cmd" ? `cmd: ${p.comando}` : `${p.tipo}: ${p.texto ?? p.variavel ?? ""}`).join(" | ");
    return `- ${i.nome} (${i.tipo}): ${i.resumo}${i.aviso ? ` Aviso: ${i.aviso}` : ""} Passos: ${passos}`;
  });
  return `${linhas.length ? `

Itens do plano desta pessoa:
${linhas.join("\n")}` : ""}${extra ? `

O que a página mostra agora:
${extra}` : ""}`;
}

function perguntarAoClaude(pergunta, historico, extra) {
  return new Promise((ok) => {
    const sistema = join(saida, "suporte-sistema.md");
    if (!existsSync(saida)) mkdirSync(saida, { recursive: true, mode: 0o700 });
    writeFileSync(sistema, SUPORTE + contextoDoPlano(extra));
    const conversa = historico.map((m) => `${m.quem === "eu" ? "Pessoa" : "Suporte"}: ${m.texto}`).join("\n");
    const entrada = `${conversa ? `Conversa até aqui:
${conversa}

` : ""}Pergunta da pessoa: ${pergunta}`;
    const a = ["-p", "--model", "haiku", "--tools", "", "--strict-mcp-config", "--setting-sources", "project", "--no-session-persistence",
      "--output-format", "text", "--system-prompt-file", sistema];
    const p = spawn(win ? "claude.exe" : "claude", a, { cwd: saida, windowsHide: true, env: process.env });
    let texto = "", erro = "";
    const limite = setTimeout(() => { p.kill(); }, 120000);
    p.stdout.on("data", (d) => { texto += d; });
    p.stderr.on("data", (d) => { erro = (erro + d).slice(-500); });
    p.on("close", (c) => { clearTimeout(limite); ok(c === 0 && texto.trim() ? { ok: true, resposta: texto.trim() } : { ok: false, erro: erro.trim() || "o Claude não respondeu" }); });
    p.on("error", (e) => { clearTimeout(limite); ok({ ok: false, erro: String(e.message) }); });
    p.stdin.end(entrada);
  });
}

// Observações que a pessoa escreve nos cartões: ficam num arquivo da sessão (para o consultor ler depois).
function salvarObservacoes(obs) {
  if (!existsSync(saida)) mkdirSync(saida, { recursive: true, mode: 0o700 });
  const nomes = Object.fromEntries((plano?.itens ?? []).map((i) => [i.id, i.nome]));
  const linhas = Object.entries(obs).filter(([, t]) => String(t).trim()).map(([id, t]) => `## ${nomes[id] ?? id}

${String(t).trim().slice(0, 4000)}
`);
  writeFileSync(join(saida, "observacoes.md"), `# Observações da instalação

${linhas.join("\n") || "(nenhuma)\n"}`);
  return { ok: true, arquivo: join(saida, "observacoes.md") };
}

function autorizado(req) {
  const t = Buffer.from(String(req.headers["x-boost-token"] ?? ""));
  const certo = Buffer.from(TOKEN);
  return t.length === certo.length && timingSafeEqual(t, certo);
}
// Só aceita pedidos endereçados a este computador: bloqueia sites que tentam se passar por "localhost" (DNS rebinding).
// Um POST de outro site traz o Origin dele; e só JSON (um formulário ou um text/plain de outra página não passa).
function origemValida(req) {
  const o = req.headers.origin;
  if (o === undefined) return true; // curl e o próprio Node não mandam Origin
  const p = servidor.address()?.port;
  return o === `http://127.0.0.1:${p}` || o === `http://localhost:${p}`;
}
const ehJson = (req) => String(req.headers["content-type"] ?? "").toLowerCase().startsWith("application/json");
function hostValido(req) {
  const h = String(req.headers.host ?? "").toLowerCase();
  const p = servidor.address()?.port;
  return h === `127.0.0.1:${p}` || h === `localhost:${p}`;
}

// Um pedido malformado (%E0 no caminho, corpo que não é objeto) responde erro em vez de derrubar o assistente.
const servidor = createServer((req, res) => {
  atender(req, res).catch(() => {
    try { if (!res.headersSent) json(res, 400, { erro: "pedido inválido" }); else res.end(); } catch { /* conexão já fechou */ }
  });
});

async function atender(req, res) {
  if (!hostValido(req)) { res.writeHead(421); return res.end(); }
  const url = new URL(req.url, "http://127.0.0.1");
  // Dados pessoais (respostas, ambiente, plano) só com o código secreto desta execução.
  const PROTEGIDOS = ["/ambiente.json", "/respostas.json", "/plano", "/segredos"];
  if (req.method === "GET" && PROTEGIDOS.includes(url.pathname) && !autorizado(req)) return json(res, 403, { erro: "código inválido" });

  if (req.method === "POST") {
    // Todo POST exige o código desta execução, vem da própria página e é JSON (as duas páginas mandam o código).
    if (!autorizado(req) || !origemValida(req)) return json(res, 403, { erro: "código inválido" });
    if (!ehJson(req)) return json(res, 415, { erro: "só JSON" });
    let corpo;
    try { corpo = await lerCorpo(req); } catch { return json(res, 400, { erro: "json inválido" }); }
    if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) return json(res, 400, { erro: "json inválido" });

    if (url.pathname === "/confirmar") {
      if (!existsSync(saida)) mkdirSync(saida, { recursive: true, mode: 0o700 });
      // O acesso da conta só serve para conferir o plano: não vai para o arquivo.
      const acesso = corpo.acesso;
      delete corpo.acesso;
      corpo.sistema = SISTEMA;
      if (!Array.isArray(corpo.selecao)) corpo.selecao = [];
      if (!corpo.respostas || typeof corpo.respostas !== "object" || Array.isArray(corpo.respostas)) corpo.respostas = {};
      corpo.plano = await planoDaConta(acesso);
      if (corpo.plano === "gratis") soGratis(corpo);
      // Fundo com foto: o navegador manda o mosaico; só aceita SVG feito de retângulos, e grava fora da seleção.
      const apr = corpo?.respostas?.aparencia;
      if (apr && typeof apr.fotoSvg === "string") {
        const svg = apr.fotoSvg;
        delete apr.fotoSvg;
        if (mosaicoValido(svg)) {
          const pastaSpark = join(homedir(), "Spark");
          if (!existsSync(pastaSpark)) mkdirSync(pastaSpark, { recursive: true });
          writeFileSync(join(pastaSpark, "fundo.svg"), svg);
          apr.fotoArquivo = join(pastaSpark, "fundo.svg");
        } else if (apr.fundo === "foto") apr.fundo = "tema";
      }
      // Só os nomes das chaves já salvas (as coladas no começo, por exemplo), para o Claude não pedir de novo. Nunca o valor.
      corpo.chaves_salvas = Object.entries(segredosSalvos(VARIAVEIS_CATALOGO)).filter(([, s]) => s).map(([n]) => n);
      const arq = join(saida, "selecao.json");
      writeFileSync(arq, JSON.stringify({ confirmado_em: new Date().toISOString(), ...corpo }, null, 2) + "\n");
      console.log(`CONFIRMADO ${arq}`);
      if (!modoInstalar) { json(res, 200, { ok: true }); setTimeout(() => process.exit(0), 600); return; }
      try { gerarPlano(); } catch (e) { return json(res, 500, { erro: `não consegui montar o plano: ${e.message}` }); }
      return json(res, 200, { ok: true, instalar: true });
    }
    if (url.pathname === "/ajuda") {
      const pergunta = String(corpo.pergunta ?? "").trim().slice(0, 2000);
      if (!pergunta) return json(res, 400, { erro: "pergunta vazia" });
      if (ajudando) return json(res, 409, { erro: "ainda respondendo a pergunta anterior" });
      const historico = (Array.isArray(corpo.historico) ? corpo.historico : []).slice(-6)
        .map((m) => ({ quem: m?.quem === "eu" ? "eu" : "suporte", texto: String(m?.texto ?? "").slice(0, 1500) }));
      ajudando = true;
      try { return json(res, 200, await perguntarAoClaude(pergunta, historico, String(corpo.contexto ?? "").slice(0, 3000))); } finally { ajudando = false; }
    }
    // Chave colada no começo do assistente ou no cartão da instalação: só nomes de passos "segredo" do catálogo
    // (ou do plano), com o código secreto (a regra lá em cima já exige). O valor nunca vai para log nem arquivo da sessão.
    if (url.pathname === "/segredo") {
      const nome = String(corpo.nome ?? ""), valor = String(corpo.valor ?? "");
      if (!variavelPermitida(nome)) return json(res, 400, { erro: "variável fora do catálogo" });
      if (!valor.trim() || valor.length > 4096) return json(res, 400, { erro: "valor vazio" });
      if (/[\r\n\0]/.test(valor.trim())) return json(res, 400, { erro: "a chave tem uma quebra de linha: copie só ela" });
      return json(res, 200, await salvarSegredo(nome, valor.trim()));
    }
    if (!modoInstalar || !plano) return json(res, 404, {});
    if (url.pathname === "/observacoes") return json(res, 200, salvarObservacoes(corpo.observacoes && typeof corpo.observacoes === "object" ? corpo.observacoes : {}));

    if (url.pathname === "/executar") {
      const id = String(corpo.id ?? "");
      if (ocupado.has(id)) return json(res, 409, { erro: "já está rodando" });
      ocupado.add(id);
      try { return json(res, 200, await executarItem(id)); } finally { ocupado.delete(id); }
    }
    if (url.pathname === "/claude-md") return json(res, 200, aplicarClaudeMd());
    if (url.pathname === "/fim") {
      json(res, 200, { ok: true });
      console.log("INSTALACAO CONCLUIDA");
      setTimeout(() => process.exit(0), 500);
      return;
    }
    return json(res, 404, {});
  }

  if (req.method !== "GET") { res.writeHead(405); return res.end(); }
  if (url.pathname === "/" || url.pathname === "/index.html") return servir(res, temApp ? join(DIST, "index.html") : join(raiz, "assistente", "index.html"));
  if (temApp && (url.pathname.startsWith("/assets/") || url.pathname === "/favicon.svg")) {
    const arq = join(DIST, normalize(decodeURIComponent(url.pathname)).replace(/^[\\/]+/, ""));
    if (arq.startsWith(DIST) && existsSync(arq)) return servir(res, arq);
    res.writeHead(404); return res.end();
  }
  if (url.pathname === "/ambiente.json") {
    res.writeHead(200, { "Content-Type": TIPOS[".json"], "Cache-Control": "no-store", ...SEGURANCA });
    return res.end(ambienteArq && existsSync(ambienteArq) ? readFileSync(ambienteArq) : "{}");
  }
  if (url.pathname === "/respostas.json") {
    res.writeHead(200, { "Content-Type": TIPOS[".json"], "Cache-Control": "no-store", ...SEGURANCA });
    return res.end(respostasArq && existsSync(respostasArq) ? readFileSync(respostasArq) : "{}");
  }
  if (url.pathname === "/modo") return json(res, 200, { instalar: modoInstalar });
  if (url.pathname === "/segredos") return json(res, 200, segredosSalvos(VARIAVEIS_CATALOGO));
  if (url.pathname === "/config.json") return json(res, 200, CONTAS.config);
  if (url.pathname === "/plano") {
    if (!plano) return json(res, 200, { itens: null }); // ainda não confirmou (a página pergunta ao abrir: sem erro no console)
    const segredos = Object.fromEntries([...variaveisDoPlano()].map((v) => [v, segredoSalvo(v)]));
    return json(res, 200, { ...plano, claudeMd, segredos });
  }
  const rel = normalize(decodeURIComponent(url.pathname)).replace(/^[\\/]+/, "");
  const pasta = rel.split(/[\\/]/)[0];
  const arq = join(raiz, rel);
  if (!PERMITIDOS.includes(pasta) || !arq.startsWith(raiz) || !existsSync(arq)) { res.writeHead(404); return res.end(); }
  servir(res, arq);
}

// Porta padrão ocupada (outro assistente aberto, outro programa): usa uma livre.
servidor.on("error", (e) => {
  if (e.code === "EADDRINUSE" && portaPedida === undefined && servidor.tentouPadrao !== true) {
    servidor.tentouPadrao = true;
    return servidor.listen(0, "127.0.0.1");
  }
  console.error(`ERRO ${e.message}`);
  process.exit(1);
});
servidor.listen(porta, "127.0.0.1");
servidor.on("listening", () => {
  const endereco = `http://127.0.0.1:${servidor.address().port}/?t=${TOKEN}`;
  console.log(`ASSISTENTE ${endereco}`);
  if (!args.includes("--sem-abrir")) {
    const [cmd, a] = win ? ["cmd", ["/c", "start", "", endereco]] : platform() === "darwin" ? ["open", [endereco]] : ["xdg-open", [endereco]];
    spawn(cmd, a, { stdio: "ignore", detached: true }).unref();
  }
});

setTimeout(() => { console.log(`TEMPO ESGOTADO: nada foi concluído em ${LIMITE_MIN} minutos`); process.exit(2); }, LIMITE_MIN * 60 * 1000);
