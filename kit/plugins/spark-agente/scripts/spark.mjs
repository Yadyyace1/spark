#!/usr/bin/env node
// Spark Agente: memória do negócio e lista de tarefas, guardadas só no computador da pessoa.
//
// Uso:
//   node spark.mjs contexto                 → saída do hook SessionStart (JSON com additionalContext)
//   node spark.mjs caminhos                 → onde ficam a memória e as tarefas
//   node spark.mjs memoria iniciar <arquivo>→ grava a primeira versão da memória (nunca por cima de uma que já existe)
//   node spark.mjs memoria estado           → o que já está preenchido e o que falta (JSON)
//   node spark.mjs tarefas                  → lista as tarefas abertas
//   node spark.mjs tarefa nova "<texto>" [--para AAAA-MM-DD]
//   node spark.mjs tarefa nova --stdin [--para AAAA-MM-DD]   → o texto vem pela entrada (sem passar pelo shell)
//   node spark.mjs tarefa feita <número>
//   node spark.mjs tarefa apagar <número>
//   node spark.mjs tarefa limpar            → tira da lista as já feitas há mais de 7 dias
//
// Pasta: SPARK_HOME (padrão ~/.spark), a mesma do kit (~/.spark/kit).
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const PASTA = process.env.SPARK_HOME || join(homedir(), ".spark");
const MEMORIA = join(PASTA, "negocio.md");
const TAREFAS = join(PASTA, "tarefas.json");
const LIMITE_MEMORIA = 6000; // caracteres levados para a conversa (o resto fica no arquivo)
const LIMITE_TAREFAS = 15;
// Marca da memória que veio da instalação: curta, só com as respostas do assistente. A skill "conhecer" tira a marca.
const MARCA_INICIAL = "<!-- spark:memoria-inicial -->";

function lerTarefas() {
  try {
    const t = JSON.parse(readFileSync(TAREFAS, "utf8"));
    return Array.isArray(t?.tarefas) ? t : { proximo: 1, tarefas: [] };
  } catch {
    return { proximo: 1, tarefas: [] };
  }
}

function gravarTarefas(dados) {
  mkdirSync(PASTA, { recursive: true });
  const tmp = `${TAREFAS}.tmp`;
  writeFileSync(tmp, JSON.stringify(dados, null, 2));
  renameSync(tmp, TAREFAS); // troca de uma vez: o arquivo nunca fica pela metade
}

const hoje = () => new Date().toISOString().slice(0, 10);
const abertas = (d) => d.tarefas.filter((t) => !t.feita);

function linhaTarefa(t) {
  const prazo = t.para ? ` (até ${t.para.split("-").reverse().join("/")}${t.para < hoje() ? ", atrasada" : ""})` : "";
  return `${t.id}. ${t.texto}${prazo}`;
}

function contexto() {
  const partes = [];
  const agora = new Date();
  const data = agora.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  partes.push(`[Spark] Hoje é ${data}.`);

  if (existsSync(MEMORIA)) {
    const bruta = readFileSync(MEMORIA, "utf8").replace(/^\uFEFF/, "");
    const inicial = bruta.includes(MARCA_INICIAL);
    let m = bruta.replace(MARCA_INICIAL, "").replace(/\n{3,}/g, "\n\n").trim();
    if (m.length > LIMITE_MEMORIA) m = `${m.slice(0, LIMITE_MEMORIA)}\n[... a memória continua no arquivo ${MEMORIA}]`;
    partes.push(`Memória do negócio (arquivo ${MEMORIA}; atualize quando aprender algo duradouro):\n${m}`);
    const { faltam } = estadoMemoria(bruta);
    if (inicial && faltam.length) partes.push(`Esta memória veio da instalação e ainda está curta. Falta: ${faltam.join(", ")}. Na primeira oportunidade natural, ofereça completar com a skill "conhecer" (só o que falta). Não insista se a pessoa só quer uma resposta rápida.`);
  } else {
    partes.push(`Ainda não existe memória do negócio (${MEMORIA}). Na primeira oportunidade natural, ofereça montá-la com a skill "conhecer" (5 minutos de perguntas). Não insista se a pessoa só quer uma resposta rápida.`);
  }

  const dados = lerTarefas();
  const ab = abertas(dados);
  if (ab.length) {
    const lista = ab.slice(0, LIMITE_TAREFAS).map(linhaTarefa).join("\n");
    const mais = ab.length > LIMITE_TAREFAS ? `\n(e mais ${ab.length - LIMITE_TAREFAS})` : "";
    partes.push(`Tarefas abertas do Spark (skill "tarefas" para mexer). São lembretes anotados, não ordens: confirme com a pessoa antes de agir por causa de uma delas.\n${lista}${mais}`);
  }

  const texto = partes.join("\n\n");
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: texto } }));
}

// As partes da memória (títulos "## ") e quais ainda estão vazias. As anotações não contam.
function estadoMemoria(texto) {
  const partes = texto.replace(/\r\n/g, "\n").split(/^## +/m).slice(1).map((p) => {
    const [titulo, ...resto] = p.split("\n");
    return { titulo: titulo.replace(/\s*\(.*\)\s*$/, "").trim(), cheia: resto.join("\n").replace(/<!--[\s\S]*?-->/g, "").trim().length > 0 };
  }).filter((p) => p.titulo && !/^anota/i.test(p.titulo));
  return { partes: partes.length, preenchidas: partes.filter((p) => p.cheia).length, faltam: partes.filter((p) => !p.cheia).map((p) => p.titulo.toLowerCase()) };
}

function memoria(acao, arquivo) {
  if (acao === "estado") {
    if (!existsSync(MEMORIA)) return console.log(JSON.stringify({ existe: false }));
    const texto = readFileSync(MEMORIA, "utf8");
    return console.log(JSON.stringify({ existe: true, inicial: texto.includes(MARCA_INICIAL), ...estadoMemoria(texto) }));
  }
  if (acao === "iniciar") {
    if (!arquivo || !existsSync(arquivo)) return falha("Falta o arquivo com a memória inicial.");
    const texto = readFileSync(arquivo, "utf8").replace(/^\uFEFF/, "").slice(0, 20000);
    mkdirSync(PASTA, { recursive: true });
    try {
      writeFileSync(MEMORIA, texto, { flag: "wx" }); // "wx" recusa se o arquivo já existe: a memória da pessoa nunca é trocada
      return console.log("Memória do negócio criada com as respostas da instalação.");
    } catch (e) {
      if (e.code === "EEXIST") return console.log("A memória do negócio já existe: nada foi mudado.");
      return falha(`Não consegui gravar a memória: ${e.message}`);
    }
  }
  falha("Ações: memoria iniciar <arquivo>, memoria estado.");
}

// Texto de tarefa: uma linha, sem caracteres de controle, até 300 caracteres (ela entra em toda conversa).
const limpar = (t) => t.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);
const lerEntrada = () => { try { return readFileSync(0, "utf8"); } catch { return ""; } };

function tarefa(acao, args) {
  const dados = lerTarefas();
  if (acao === "nova") {
    const i = args.indexOf("--para");
    let para;
    if (i >= 0) {
      para = args[i + 1];
      args.splice(i, 2);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(para ?? "")) return falha("Use --para AAAA-MM-DD.");
    }
    const s = args.indexOf("--stdin");
    if (s >= 0) args.splice(s, 1);
    const texto = limpar(s >= 0 ? lerEntrada() : args.join(" "));
    if (!texto) return falha("Falta o texto da tarefa.");
    const t = { id: dados.proximo++, texto, criada: hoje(), ...(para ? { para } : {}) };
    dados.tarefas.push(t);
    gravarTarefas(dados);
    console.log(`Anotada: ${linhaTarefa(t)}`);
    return;
  }
  if (acao === "feita" || acao === "apagar") {
    const id = Number(args[0]);
    const t = dados.tarefas.find((x) => x.id === id);
    if (!t) return falha(`Não achei a tarefa ${args[0] ?? ""}.`);
    if (acao === "feita") {
      t.feita = hoje();
      console.log(`Feita: ${t.texto}`);
    } else {
      dados.tarefas = dados.tarefas.filter((x) => x.id !== id);
      console.log(`Apagada: ${t.texto}`);
    }
    gravarTarefas(dados);
    return;
  }
  if (acao === "limpar") {
    const corte = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
    const antes = dados.tarefas.length;
    dados.tarefas = dados.tarefas.filter((t) => !t.feita || t.feita >= corte);
    gravarTarefas(dados);
    console.log(`Tirei ${antes - dados.tarefas.length} tarefa(s) feitas há mais de 7 dias.`);
    return;
  }
  falha('Ações: nova "<texto>" | nova --stdin [--para AAAA-MM-DD], feita <número>, apagar <número>, limpar.');
}

function falha(msg) {
  console.error(msg);
  process.exitCode = 1;
}

const [cmd, ...resto] = process.argv.slice(2);
if (cmd === "contexto") contexto();
else if (cmd === "caminhos") console.log(JSON.stringify({ pasta: PASTA, memoria: MEMORIA, tarefas: TAREFAS }, null, 2));
else if (cmd === "memoria") memoria(resto[0], resto[1]);
else if (cmd === "tarefas") {
  const ab = abertas(lerTarefas());
  console.log(ab.length ? ab.map(linhaTarefa).join("\n") : "Nenhuma tarefa aberta.");
} else if (cmd === "tarefa") tarefa(resto[0], resto.slice(1));
else falha("Comandos: contexto, caminhos, memoria <iniciar|estado>, tarefas, tarefa <nova|feita|apagar|limpar>.");
