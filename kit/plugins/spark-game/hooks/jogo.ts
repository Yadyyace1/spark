// Spark Arcade: o módulo do painel (um `Client`).
//
// Tudo o que se move na tela é feito de gaussianas 3D (posição + covariância + cor + opacidade) montadas por
// código. A cada quadro elas são projetadas pela câmera com a conta do Gaussian Splatting (EWA: Σ' = J Σ Jᵀ),
// ordenadas e rasterizadas de frente para trás com transmitância, como no 3DGS. Só que o "pixel" é uma
// célula de texto: a luz que chega a cada célula escolhe um caractere ASCII (mais luz, caractere mais
// cheio) e a cor dele. É o visual dos jogos ASCII (como o MMORPG do Senje), feito de splats.
//
// O painel tem um menu com quatro jogos curtos, como as Activities do Discord: Enxame (a nave-faísca
// contra formações de bugs, com chefe), Faísca (pegar ideias e desviar de bugs), Caça-bugs (clicar nos
// bugs antes que fujam) e Constelação (repetir a ordem das estrelas). Os jogos só correm com o Claude
// trabalhando. Os personagens do Enxame são artes do PixelLab: cada pixel opaco vira uma gaussiana.
//
// Números: uma gaussiana também pode carregar um algarismo (materiais DIGITO + n) ou bits 0/1 (BIT). É
// assim que são feitos os tiros (o número é o poder da nave), as explosões, a chama do motor, os rastros e
// o número da onda. Regra do jogo: número nunca machuca; o que machuca é desenhado em x X #.

import type { ClientModule, ClientSurface, JsonValue } from 'claude-code'

type Estado = 'busy' | 'waiting' | 'idle'
type JogoId = 'enxame' | 'faisca' | 'bugs' | 'constelacao'
type Tela = 'menu' | JogoId
type DesafioP = { texto: string; progresso: number; meta: number; feito: boolean; premio: number }
type Props = {
  estado: Estado
  recordes: { enxame: number; faisca: number; bugs: number; constelacao: number }
  faiscas: number
  cor: number
  cores: number
  proxima: number
  bonus: number
  desafios: DesafioP[]
}

// ---------- constantes ----------
const ASP = 2.1 // altura de uma célula de texto sobre a largura
const DT_MS = 66 // ~15 quadros por segundo
const DT = DT_MS / 1000
const PZ = 3.2 // plano da faísca
const LONGE = 36
const CHAO = -1.6

// materiais: escolhem a família de caracteres da célula
const LUZ = 0
const GRAMA = 1
const ESTRELA = 2
const BUG = 3
const LUA = 4
const IDEIA = 5
const FAISCA = 6
const SPRITE = 7
const BIT = 8 // 0 e 1 piscando
const DIGITO = 16 // DIGITO + n: a célula mostra o algarismo n

const RAMPAS: string[] = [
  ' .:-=+*#%@', // luz
  '', // grama (à parte)
  ' ..++**', // estrela
  ' .:;xX#', // bug
  ' .:oO0@', // lua
  ' .:o*O@', // ideia
  ' .:+*#@', // faísca
  ' .:-=+*%#@', // sprite (os personagens do PixelLab)
]
const GRAMA_N = [".,'`", ",;:'\"", '|/\\;!', '|/\\Il']

// Fonte 3x5 dos números grandes (cada linha são 3 bits)
const FONTE = [
  [7, 5, 5, 5, 7],
  [2, 6, 2, 2, 7],
  [7, 1, 7, 4, 7],
  [7, 1, 3, 1, 7],
  [5, 5, 7, 1, 1],
  [7, 4, 7, 1, 7],
  [7, 4, 7, 5, 7],
  [7, 1, 2, 2, 2],
  [7, 5, 7, 5, 7],
  [7, 5, 7, 1, 7],
]

// paleta da marca Spark + o cenário
const AMBAR = 0xe0a33b
const DOURADO = 0xf6c66a
const BRANCO_Q = 0xfff4d6
const BRASA = 0xff7a1a
const VERMELHO = 0xd9534a
const BUG_ESC = 0x8a2f26
const BRANCO = 0xffffff
const BRASA_APAG = 0x7a4a1c
const OLIVA = 0x7d8a38
const OLIVA_ESC = 0x4f5a26
const TERRA = 0x8a6d2c
const LUA_COR = 0xf2ead8
const CRATERA = 0x9a917c
const ESTRELA_COR = 0xd8cfb8
const NEVOA = 0x6a4420
const TXT = 0xf5ecdf
const DIM = 0xab9c86
const BORDA = 0x6b5a3e
const VERDE = 0x7fc48a
const ROXO_NEB = 0x4a2f7a
const AZUL_NEB = 0x1f4f66

// cores da faísca (destravadas com faíscas)
const CORES = [
  { nome: 'Âmbar', a: 0xe0a33b, b: 0xf6c66a, c: 0xfff4d6 },
  { nome: 'Violeta', a: 0x9b6cd6, b: 0xc9a6f2, c: 0xf6eeff },
  { nome: 'Gelo', a: 0x4fb3d9, b: 0x9fe0f5, c: 0xf0fcff },
  { nome: 'Esmeralda', a: 0x3fae6a, b: 0x8fe0a8, c: 0xecfff2 },
  { nome: 'Rubi', a: 0xd9534a, b: 0xf59a8f, c: 0xfff0ee },
]

const JOGOS: { id: JogoId; nome: string; linhas: [string, string]; dica: string; novo?: true }[] = [
  {
    id: 'enxame',
    nome: 'Enxame',
    linhas: ['atire no enxame', 'de bugs que desce'],
    dica: 'mouse ou setas movem a nave · o tiro é automático · pegue a energia',
    novo: true,
  },
  { id: 'faisca', nome: 'Faísca', linhas: ['pegue as ideias e', 'desvie dos bugs'], dica: 'mouse ou setas · pegue as ideias, desvie dos bugs' },
  { id: 'bugs', nome: 'Caça-bugs', linhas: ['clique nos bugs', 'antes que fujam'], dica: 'clique nos bugs · não clique nas ideias' },
  {
    id: 'constelacao',
    nome: 'Constelação',
    linhas: ['repita a ordem', 'das estrelas'],
    dica: 'veja a ordem e repita: clique nas estrelas ou use 1 a 7',
  },
]

// ---------- tipos da simulação ----------
type Cov = [number, number, number, number, number, number]
type Splat = { x: number; y: number; z: number; cov: Cov; cor: number; a: number; mat: number }
type G2 = { z: number; u: number; v: number; c00: number; c01: number; c11: number; cor: number; a: number; mat: number }
type Vista = { cols: number; rows: number; W: number; H: number; F: number }

type Tufo = { X: number; Z: number; s: number; cor: number; a: number }
type Estrela = { fx: number; fy: number; s: number; a: number; fase: number }
type Brasa = { X: number; Y: number; Z: number; s: number; cor: number; a: number; sobe: number }
type Mundo = { tufos: Tufo[]; estrelas: Estrela[]; brasas: Brasa[]; rolagem: number }
type Brilho = { X: number; Y: number; Z: number; vx: number; vy: number; vz: number; vida: number; cor: number; mat: number }

// um número que sobe e some: dano, pontos, segundos perdidos
type Numero = { X: number; Y: number; Z: number; s: string; cor: number; vida: number }

type Coisa = { tipo: 'ideia' | 'bug'; X: number; Y: number; Z: number; raio: number; fase: number }
type Faisca = {
  t: number
  px: number
  py: number
  ax: number
  ay: number
  vx: number
  pontos: number
  ideias: number
  combo: number
  comboMax: number
  vidas: number
  fim: boolean
  proxima: number
  coisas: Coisa[]
  brilhos: Brilho[]
  rastro: { x: number; y: number }[]
  flash: number
}

type Alvo = { tipo: 'ideia' | 'bug'; X: number; Z: number; h: number; fase: 0 | 1 | 2; tempo: number; janela: number; vx: number; giro: number }
type Mancha = { X: number; Z: number; vida: number }
type Bugs = {
  t: number
  duracao: number
  pontos: number
  bugs: number
  errosIdeia: number
  combo: number
  comboMax: number
  alvos: Alvo[]
  manchas: Mancha[]
  proxima: number
  fim: boolean
  brilhos: Brilho[]
  flash: number
  mx: number
  my: number
}

type Const = {
  t: number
  seq: number[]
  pos: number
  fase: 'mostra' | 'vez' | 'acertou' | 'errou'
  relogio: number
  aceso: number
  acesoAte: number
  erroEm: number
  nivel: number
  acertos: number
  fim: boolean
  brilhos: Brilho[]
}

// Enxame: a nave embaixo, o enxame em formação em cima (num plano vertical, a ZJ da câmera)
type Inimigo = {
  tipo: 0 | 1 | 2 // besouro, mariposa, aranha
  col: number
  lin: number
  X: number
  Y: number
  vida: number
  fase: number
  modo: 'entra' | 'forma' | 'mergulho' | 'volta'
  t: number // tempo no modo atual
  x0: number
  y0: number
  lado: number
  alvo: number // para onde mergulha (onde a nave estava)
  solto: boolean // escolta do chefe: não tem lugar na formação e some quando sai da tela
  atirou: boolean
  flash: number
}
type Tiro = { X: number; Y: number; vx: number }
type Gota = { X: number; Y: number; vx: number; vy: number; fase: number }
type Item = { tipo: 'ideia' | 'energia'; X: number; Y: number; fase: number }
type Chefe = { X: number; Y: number; vida: number; max: number; fase: number; flash: number; tiro: number; escolta: number; entra: number; dano: number; danoEm: number }
type Poeira = { X: number; Y: number; Z: number; s: number; a: number; cor: number }
type Enxame = {
  t: number
  px: number
  ax: number
  pontos: number
  abates: number
  onda: number
  vidas: number
  poder: number
  invul: number
  recarga: number
  fim: boolean
  inimigos: Inimigo[]
  nc: number
  nl: number
  tiros: Tiro[]
  gotas: Gota[]
  itens: Item[]
  chefe: Chefe | null
  brilhos: Brilho[]
  flash: number
  pausaOnda: number // contagem entre uma onda e outra (mostra o letreiro)
  mergulho: number
  ox: number
  poeira: Poeira[]
}

type Botao = { x: number; y: number; w: number; h: number; acao: string }
type App = {
  tela: Tela
  props: Props
  t: number
  semente: number
  mundo: Mundo
  numeros: Numero[]
  e: Enxame | null
  f: Faisca | null
  b: Bugs | null
  c: Const | null
  vista: Vista
  botoes: Botao[]
  hover: string | null
  aviso: { texto: string; ate: number } | null
  feitos: number | null
  cor: number
  enviado: boolean
}
type Local = { app: App; n: number }

// ---------- acaso reproduzível ----------
function acaso(app: App): number {
  app.semente = (Math.imul(app.semente, 1664525) + 1013904223) >>> 0

  return app.semente / 4294967296
}
const entre = (app: App, lo: number, hi: number) => lo + (hi - lo) * acaso(app)

function hash(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)

  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// ---------- covariâncias ----------
function cov(sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0): Cov {
  const cx = Math.cos(rx), sxr = Math.sin(rx)
  const cy = Math.cos(ry), syr = Math.sin(ry)
  const cz = Math.cos(rz), szr = Math.sin(rz)
  // R = Rz * Ry * Rx
  const R = [
    [cz * cy, cz * syr * sxr - szr * cx, cz * syr * cx + szr * sxr],
    [szr * cy, szr * syr * sxr + cz * cx, szr * syr * cx - cz * sxr],
    [-syr, cy * sxr, cy * cx],
  ]
  const s = [sx * sx, sy * sy, sz * sz]
  const m = (i: number, j: number) =>
    R[i]![0]! * s[0]! * R[j]![0]! + R[i]![1]! * s[1]! * R[j]![1]! + R[i]![2]! * s[2]! * R[j]![2]!

  return [m(0, 0), m(0, 1), m(0, 2), m(1, 1), m(1, 2), m(2, 2)]
}
const iso = (s: number): Cov => [s * s, 0, 0, s * s, 0, s * s]

// gira uma covariância em torno do eixo z
function giraZ(c: Cov, ang: number): Cov {
  if (ang === 0) return c
  const co = Math.cos(ang), si = Math.sin(ang)
  const [a, b, cc, d, e, f] = c

  return [
    co * co * a - 2 * co * si * b + si * si * d,
    co * si * a + (co * co - si * si) * b - co * si * d,
    co * cc - si * e,
    si * si * a + 2 * co * si * b + co * co * d,
    si * cc + co * e,
    f,
  ]
}
const escalaCov = (c: Cov, k: number): Cov => c.map(v => v * k * k) as Cov

// ---------- câmera ----------
function vistaDe(cols: number, rows: number): Vista {
  const W = cols
  const H = rows * ASP

  return { cols, rows, W, H, F: H * 0.82 }
}
// quanto se vê de X e Y na profundidade z
const metadeX = (v: Vista, z: number) => ((v.W / 2) * z) / v.F
const metadeY = (v: Vista, z: number) => ((v.H / 2) * z) / v.F
// limites de movimento da faísca
const XR = (v: Vista) => metadeX(v, PZ) * 0.86
const YR = (v: Vista) => Math.min(1.5, metadeY(v, PZ) * 0.8)
const YMIN = -1.15
// do ponto da tela (em células) para o mundo, na profundidade z
const mundoX = (v: Vista, cx: number, z: number) => ((cx - v.W / 2) * z) / v.F
const mundoY = (v: Vista, cy: number, z: number) => (-(cy * ASP - v.H / 2) * z) / v.F

// ---------- projeção EWA ----------
function projeta(out: G2[], v: Vista, X: number, Y: number, Z: number, c: Cov, cor: number, a: number, mat: number) {
  if (Z < 0.45 || a < 0.02) return
  const u = v.W / 2 + (v.F * X) / Z
  const w = v.H / 2 - (v.F * Y) / Z
  if (u < -v.W * 0.6 || u > v.W * 1.6 || w < -v.H * 0.6 || w > v.H * 1.6) return
  // J = [[F/Z, 0, -F X/Z²], [0, -F/Z, F Y/Z²]]
  const j00 = v.F / Z, j02 = (-v.F * X) / (Z * Z)
  const j11 = -v.F / Z, j12 = (v.F * Y) / (Z * Z)
  const [ca, cb, cc, cd, ce, cf] = c
  const t00 = j00 * ca + j02 * cc, t01 = j00 * cb + j02 * ce, t02 = j00 * cc + j02 * cf
  const t11 = j11 * cd + j12 * ce, t12 = j11 * ce + j12 * cf
  // Σ' = J Σ Jᵀ + filtro passa-baixa de uma célula
  const c00 = t00 * j00 + t02 * j02 + 0.3
  const c01 = t01 * j11 + t02 * j12
  const c11 = t11 * j11 + t12 * j12 + 0.3 * ASP * ASP
  const nevoa = Z > LONGE * 0.6 ? Math.max(0, (LONGE - Z) / (LONGE * 0.4)) : 1
  const alfa = Math.min(1, a * nevoa)
  if (alfa < 0.02) return
  out.push({ z: Z, u, v: w, c00, c01, c11, cor, a: alfa, mat })
}

// ---------- modelos (todos feitos de splats) ----------
const sp = (x: number, y: number, z: number, c: Cov, cor: number, a: number, mat: number): Splat => ({ x, y, z, cov: c, cor, a, mat })

// A faísca do Spark: estrela de quatro pontas com brilho, na cor escolhida.
function modeloFaisca(cor: number): Splat[] {
  const k = CORES[cor] ?? CORES[0]!

  return [
    sp(0, 0, 0.15, iso(0.34), k.a, 0.24, LUZ), // brilho
    sp(0, 0, 0, cov(0.42, 0.035, 0.03), k.b, 0.95, FAISCA), // raio horizontal
    sp(0, 0, 0, cov(0.035, 0.42, 0.03), k.b, 0.95, FAISCA), // raio vertical
    sp(0, 0, -0.01, cov(0.27, 0.028, 0.02, 0, 0, Math.PI / 4), k.a, 0.75, FAISCA),
    sp(0, 0, -0.01, cov(0.27, 0.028, 0.02, 0, 0, -Math.PI / 4), k.a, 0.75, FAISCA),
    sp(0, 0, -0.02, iso(0.12), k.b, 0.97, FAISCA), // coração
    sp(0, 0, -0.03, iso(0.06), k.c, 1, FAISCA), // núcleo
  ]
}
const MODELOS_FAISCA = CORES.map((_, i) => modeloFaisca(i))

const IDEIA_M: Splat[] = [
  sp(0, 0, 0.1, iso(0.32), DOURADO, 0.26, LUZ),
  sp(0, 0, 0, iso(0.14), DOURADO, 0.97, IDEIA),
  sp(0, 0, -0.04, iso(0.07), BRANCO_Q, 0.95, IDEIA),
  ...[0, 1, 2, 3].map(i => {
    const ang = (i / 4) * Math.PI * 2

    return sp(Math.cos(ang) * 0.25, Math.sin(ang) * 0.25, -0.02, iso(0.025), BRANCO, 0.85, ESTRELA)
  }),
]

// Bug: besouro vermelho com seis patas finas e dois olhinhos.
const BUG_M: Splat[] = [
  sp(0, -0.02, 0.04, cov(0.15, 0.19, 0.1), VERMELHO, 0.96, BUG), // casco
  sp(0, -0.02, -0.02, cov(0.014, 0.17, 0.01), BUG_ESC, 0.8, BUG), // risca do casco
  sp(0, 0.2, 0, iso(0.075), BUG_ESC, 0.97, BUG), // cabeça
  sp(-0.035, 0.23, -0.06, iso(0.02), BRANCO, 0.95, ESTRELA), // olho
  sp(0.035, 0.23, -0.06, iso(0.02), BRANCO, 0.95, ESTRELA), // olho
  sp(-0.05, 0.3, -0.02, cov(0.014, 0.07, 0.01, 0, 0, 0.5), BUG_ESC, 0.85, BUG), // antena
  sp(0.05, 0.3, -0.02, cov(0.014, 0.07, 0.01, 0, 0, -0.5), BUG_ESC, 0.85, BUG), // antena
  ...[0, 1, 2].flatMap(i => {
    const y = 0.08 - i * 0.11
    const inc = (i - 1) * 0.45

    return [
      sp(-0.2, y, 0.02, cov(0.11, 0.016, 0.012, 0, 0, inc), BUG_ESC, 0.9, BUG),
      sp(0.2, y, 0.02, cov(0.11, 0.016, 0.012, 0, 0, -inc), BUG_ESC, 0.9, BUG),
    ]
  }),
]

// desenha um modelo girado no plano da tela e escalado
function modelo(out: G2[], v: Vista, m: Splat[], X: number, Y: number, Z: number, giro: number, k: number, alfa: number, achata = 1) {
  const co = Math.cos(giro), si = Math.sin(giro)
  for (const s of m) {
    const x = s.x * k, y = s.y * k * achata
    let c = giraZ(s.cov, giro)
    if (k !== 1) c = escalaCov(c, k)
    if (achata !== 1) c = [c[0], c[1] * achata, c[2], c[3] * achata * achata, c[4] * achata, c[5]]
    projeta(out, v, X + x * co - y * si, Y + x * si + y * co, Z + s.z * k, c, s.cor, s.a * alfa, s.mat)
  }
}

// ---------- o mundo: céu, lua, grama e brasas ----------
function novoTufo(app: App, z?: number): Tufo {
  const Z = z ?? entre(app, 1.4, LONGE)
  const r = acaso(app)

  return {
    X: (acaso(app) * 2 - 1) * (Z * 1.25 + 0.6),
    Z,
    s: entre(app, 0.45, 0.95),
    cor: r < 0.5 ? OLIVA : r < 0.8 ? OLIVA_ESC : TERRA,
    a: entre(app, 0.35, 0.7),
  }
}

function novaBrasa(app: App, z?: number): Brasa {
  const r = acaso(app)

  return {
    X: entre(app, -7, 7),
    Y: entre(app, CHAO, 4),
    Z: z ?? entre(app, 3, LONGE * 0.8),
    s: entre(app, 0.025, 0.05),
    cor: r < 0.5 ? BRASA : r < 0.8 ? AMBAR : BRASA_APAG,
    a: entre(app, 0.4, 0.9),
    sobe: entre(app, 0.15, 0.55),
  }
}

function novoMundo(app: App): Mundo {
  const m: Mundo = { tufos: [], estrelas: [], brasas: [], rolagem: 0 }
  for (let i = 0; i < 64; i++) m.tufos.push(novoTufo(app))
  for (let i = 0; i < 46; i++) {
    m.estrelas.push({ fx: acaso(app), fy: acaso(app) * 0.42, s: entre(app, 0.05, 0.12), a: entre(app, 0.25, 0.8), fase: acaso(app) * 6 })
  }
  for (let i = 0; i < 14; i++) m.brasas.push(novaBrasa(app))

  return m
}

function passoMundo(app: App, vel: number) {
  const m = app.mundo
  m.rolagem += vel * DT
  for (const t of m.tufos) {
    t.Z -= vel * DT
    if (t.Z < 1.2) Object.assign(t, novoTufo(app, t.Z + LONGE - 1.2))
  }
  for (const b of m.brasas) {
    b.Z -= vel * 0.6 * DT
    b.Y += b.sobe * DT
    b.X += Math.sin(app.t * 0.9 + b.Z) * 0.08 * DT
    if (b.Z < 1 || b.Y > 4.5) Object.assign(b, novaBrasa(app, LONGE * 0.8))
  }
  for (const e of m.estrelas) e.fase += DT * 1.7
}

// lua, no alto à esquerda, com duas crateras
function desenhaLua(out: G2[], v: Vista) {
  const ZL = 30
  const LX = mundoX(v, v.cols * 0.2, ZL), LY = mundoY(v, v.rows * 0.18, ZL)
  projeta(out, v, LX, LY, ZL + 1, iso(2.6), LUA_COR, 0.1, LUZ)
  projeta(out, v, LX, LY, ZL, iso(1.05), LUA_COR, 0.95, LUA)
  projeta(out, v, LX - 0.35, LY + 0.25, ZL - 0.5, iso(0.3), CRATERA, 0.55, LUA)
  projeta(out, v, LX + 0.4, LY - 0.3, ZL - 0.5, iso(0.22), CRATERA, 0.5, LUA)
}

function desenhaMundo(out: G2[], v: Vista, app: App) {
  const m = app.mundo
  desenhaLua(out, v)
  // estrelas do fundo
  for (const e of m.estrelas) {
    const Z = 34
    projeta(out, v, mundoX(v, e.fx * v.cols, Z), mundoY(v, e.fy * v.rows, Z), Z, iso(e.s), ESTRELA_COR, e.a * (0.6 + 0.4 * Math.sin(e.fase)), ESTRELA)
  }
  // grama: tufos achatados no chão
  for (const t of m.tufos) projeta(out, v, t.X, CHAO, t.Z, cov(t.s, 0.04, t.s * 1.3), t.cor, t.a, GRAMA)
  for (const b of m.brasas) projeta(out, v, b.X, b.Y, b.Z, iso(b.s), b.cor, b.a, LUZ)
}

function desenhaBrilhos(out: G2[], v: Vista, lista: Brilho[], tam = 0.04) {
  for (const b of lista) projeta(out, v, b.X, b.Y, b.Z, iso(tam), b.cor, b.vida, b.mat)
}

function passoBrilhos(lista: Brilho[]): Brilho[] {
  const vivos: Brilho[] = []
  for (const b of lista) {
    b.X += b.vx * DT
    b.Y += b.vy * DT
    b.Z += b.vz * DT
    b.vy -= 1.2 * DT
    b.vida -= DT * 1.5
    if (b.vida > 0 && b.Z > 0.6) vivos.push(b)
  }

  return vivos
}

function estoura(app: App, lista: Brilho[], X: number, Y: number, Z: number, cor: number, n: number) {
  for (let i = 0; i < n; i++) {
    lista.push({
      X,
      Y,
      Z,
      vx: entre(app, -2.2, 2.2),
      vy: entre(app, -1, 2.6),
      vz: entre(app, -1.2, 1.6),
      vida: entre(app, 0.6, 1),
      cor: acaso(app) < 0.45 ? BRANCO : cor,
      mat: acaso(app) < 0.25 ? ESTRELA : BIT,
    })
  }
}

// solta um número que sobe a partir de um ponto do mundo
function numero(app: App, X: number, Y: number, Z: number, s: string, cor: number) {
  app.numeros.push({ X, Y, Z, s, cor, vida: 1 })
  if (app.numeros.length > 30) app.numeros.shift()
}

function passoNumeros(app: App) {
  for (const n of app.numeros) {
    n.Y += 0.16 * n.Z * DT // a mesma subida na tela em qualquer profundidade
    n.vida -= DT * 1.1
  }
  app.numeros = app.numeros.filter(n => n.vida > 0)
}

// Um número grande feito de splats, em que cada gaussiana carrega o próprio algarismo.
// cx, cy e o tamanho do pixel da fonte (pc colunas, pl linhas) são em células de texto.
function numeroGrande(out: G2[], n: number, cx: number, cy: number, pc: number, pl: number, cor: number, alfa: number) {
  if (alfa < 0.02) return
  const ds = String(n)
  const largura = (ds.length * 4 - 1) * pc
  const c00 = (pc * 0.34) ** 2, c11 = (pl * ASP * 0.36) ** 2
  for (let j = 0; j < ds.length; j++) {
    const d = Number(ds[j])
    FONTE[d]!.forEach((bits, y) => {
      for (let x = 0; x < 3; x++) {
        if (!(bits & (4 >> x))) continue
        const u = cx - largura / 2 + (j * 4 + x + 0.5) * pc
        const w = (cy + (y - 2) * pl) * ASP
        out.push({ z: 2, u, v: w, c00, c01: 0, c11, cor, a: 0.97 * alfa, mat: DIGITO + d })
      }
    })
  }
}

// ---------- jogo 1: Faísca ----------
function novaFaisca(): Faisca {
  return {
    t: 0,
    px: 0,
    py: -0.2,
    ax: 0,
    ay: -0.2,
    vx: 0,
    pontos: 0,
    ideias: 0,
    combo: 1,
    comboMax: 1,
    vidas: 3,
    fim: false,
    proxima: 0.6,
    coisas: [],
    brilhos: [],
    rastro: [],
    flash: 0,
  }
}

function passoFaisca(app: App, s: Faisca, avisa: (d: JsonValue) => void) {
  const v = app.vista
  s.t += DT
  const nivel = Math.floor(s.t / 15)
  const vel = 9 + nivel * 1.4
  passoMundo(app, vel * 0.7)

  const k = Math.min(1, DT * 10)
  const antes = s.px
  s.px += (s.ax - s.px) * k
  s.py += (s.ay - s.py) * k
  s.vx = (s.px - antes) / DT
  s.rastro.unshift({ x: s.px, y: s.py })
  if (s.rastro.length > 12) s.rastro.length = 12

  s.proxima -= DT
  if (s.proxima <= 0 && s.coisas.length < 9) {
    const chanceBug = Math.min(0.55, 0.28 + nivel * 0.05)
    const xr = XR(v), yr = YR(v)
    s.coisas.push({
      tipo: acaso(app) < chanceBug ? 'bug' : 'ideia',
      X: entre(app, -xr, xr),
      Y: entre(app, YMIN, yr),
      Z: LONGE,
      raio: 0.46,
      fase: acaso(app) * 6,
    })
    s.proxima = Math.max(0.28, 0.75 - nivel * 0.07) * entre(app, 0.7, 1.3)
  }

  const ficam: Coisa[] = []
  for (const c of s.coisas) {
    const z0 = c.Z
    c.Z -= vel * DT
    c.fase += DT * 3
    if (z0 > PZ && c.Z <= PZ) {
      const dx = c.X - s.px
      const dy = c.Y - s.py
      if (dx * dx + dy * dy < c.raio * c.raio) {
        if (c.tipo === 'ideia') {
          s.pontos += s.combo
          s.ideias += 1
          numero(app, c.X, c.Y + 0.35, PZ, `+${s.combo}`, DOURADO)
          s.combo = Math.min(9, s.combo + 1)
          s.comboMax = Math.max(s.comboMax, s.combo)
          estoura(app, s.brilhos, c.X, c.Y, PZ + 0.1, DOURADO, 10)
        } else {
          s.vidas -= 1
          s.combo = 1
          s.flash = 1
          numero(app, c.X, c.Y + 0.35, PZ, '-1 vida', VERMELHO)
          estoura(app, s.brilhos, c.X, c.Y, PZ + 0.1, VERMELHO, 12)
          if (s.vidas <= 0) {
            s.fim = true
            avisa({ tipo: 'fim', jogo: 'faisca', pontos: s.pontos, ideias: s.ideias, comboMax: s.comboMax })
          }
        }
        continue
      }
      if (c.tipo === 'ideia') s.combo = 1 // deixou passar uma ideia
    }
    if (c.Z > 0.5) ficam.push(c)
  }
  s.coisas = ficam
  s.brilhos = passoBrilhos(s.brilhos)
  s.flash = Math.max(0, s.flash - DT * 2.5)
}

function cenaFaisca(out: G2[], v: Vista, app: App, s: Faisca) {
  for (const c of s.coisas) {
    // o que já passou da faísca some aos poucos (perto da câmera viraria um borrão enorme)
    const some = c.Z < PZ ? Math.max(0, (c.Z - 1.4) / (PZ - 1.4)) : 1
    if (some <= 0) continue
    if (c.tipo === 'ideia') modelo(out, v, IDEIA_M, c.X, c.Y + Math.sin(c.fase) * 0.06, c.Z, c.fase * 0.4, 1, some)
    else modelo(out, v, BUG_M, c.X, c.Y, c.Z, Math.sin(c.fase * 2) * 0.35, 1, some)
  }
  desenhaBrilhos(out, v, s.brilhos)
  const k = CORES[app.cor] ?? CORES[0]!
  // poça de luz no chão, embaixo da faísca
  projeta(out, v, s.px, CHAO, PZ + 0.4, cov(0.9, 0.03, 0.9), k.a, 0.42, GRAMA)
  for (let i = 1; i < s.rastro.length; i++) {
    const r = s.rastro[i]!
    const q = 1 - i / s.rastro.length
    projeta(out, v, r.x, r.y, PZ + i * 0.12, iso(0.035 + 0.05 * q), i < 4 ? k.b : k.a, 0.7 * q, i < 3 ? FAISCA : BIT)
  }
  const giro = s.t * 1.2 + Math.max(-0.5, Math.min(0.5, -s.vx * 0.08))
  modelo(out, v, MODELOS_FAISCA[app.cor] ?? MODELOS_FAISCA[0]!, s.px, s.py, PZ, giro, 1.35, s.fim ? 0.4 : 1)
}

// ---------- jogo 2: Caça-bugs ----------
function novosBugs(): Bugs {
  return {
    t: 0,
    duracao: 30,
    pontos: 0,
    bugs: 0,
    errosIdeia: 0,
    combo: 1,
    comboMax: 1,
    alvos: [],
    manchas: [],
    proxima: 0.5,
    fim: false,
    brilhos: [],
    flash: 0,
    mx: -1,
    my: -1,
  }
}

const alturaAlvo = (a: Alvo) => CHAO + 0.08 + a.h * 0.46

function passoBugs(app: App, s: Bugs, avisa: (d: JsonValue) => void) {
  s.t += DT
  passoMundo(app, 0.6)
  s.proxima -= DT
  const vivos = s.alvos.filter(a => a.fase !== 2).length
  if (s.proxima <= 0 && vivos < 6) {
    const Z = entre(app, 3.2, 6.4)
    const lim = metadeX(app.vista, Z) * 0.75
    s.alvos.push({
      tipo: acaso(app) < 0.22 ? 'ideia' : 'bug',
      X: entre(app, -lim, lim),
      Z,
      h: 0,
      fase: 0,
      tempo: 0,
      janela: Math.max(0.75, 1.55 - s.t * 0.025),
      vx: entre(app, -0.5, 0.5),
      giro: acaso(app) * 6,
    })
    s.proxima = Math.max(0.32, 0.8 - s.t * 0.013) * entre(app, 0.7, 1.3)
  }
  const ficam: Alvo[] = []
  for (const a of s.alvos) {
    a.giro += DT * 4
    if (a.fase === 0) {
      a.h = Math.min(1, a.h + DT * 4.5)
      if (a.h >= 1) a.fase = 1
    } else if (a.fase === 1) {
      a.tempo += DT
      if (a.tipo === 'bug') a.X += a.vx * DT
      if (a.tempo >= a.janela) a.fase = 2
    } else {
      a.h -= DT * 3.5
      if (a.h <= 0) {
        if (a.tipo === 'bug') s.combo = 1 // um bug fugiu
        continue
      }
    }
    ficam.push(a)
  }
  s.alvos = ficam
  for (const m of s.manchas) m.vida -= DT * 0.6
  s.manchas = s.manchas.filter(m => m.vida > 0)
  s.brilhos = passoBrilhos(s.brilhos)
  s.flash = Math.max(0, s.flash - DT * 2.5)
  if (s.t >= s.duracao) {
    s.t = s.duracao
    s.fim = true
    avisa({ tipo: 'fim', jogo: 'bugs', pontos: s.pontos, bugs: s.bugs, errosIdeia: s.errosIdeia })
  }
}

// um clique no campo: o alvo mais perto do ponteiro, se estiver perto o bastante
function cliqueBugs(app: App, s: Bugs, cx: number, cy: number) {
  const v = app.vista
  let melhor: Alvo | null = null
  let dist = 1
  for (const a of s.alvos) {
    if (a.h < 0.35) continue
    const Y = alturaAlvo(a)
    const u = v.W / 2 + (v.F * a.X) / a.Z
    const w = v.H / 2 - (v.F * Y) / a.Z
    const r = Math.max(2.5, (v.F * 0.62) / a.Z)
    const dx = cx - u, dy = cy * ASP - w
    const d = (dx * dx + dy * dy) / (r * r)
    if (d < dist) {
      dist = d
      melhor = a
    }
  }
  if (!melhor) return
  s.alvos = s.alvos.filter(a => a !== melhor)
  const Y = alturaAlvo(melhor)
  if (melhor.tipo === 'bug') {
    s.pontos += s.combo
    s.bugs += 1
    numero(app, melhor.X, Y + 0.5, melhor.Z, `+${s.combo}`, DOURADO)
    s.combo = Math.min(5, s.combo + 1)
    s.comboMax = Math.max(s.comboMax, s.combo)
    s.manchas.push({ X: melhor.X, Z: melhor.Z, vida: 1 })
    estoura(app, s.brilhos, melhor.X, Y, melhor.Z, VERMELHO, 12)
  } else {
    s.errosIdeia += 1
    s.combo = 1
    numero(app, melhor.X, Y + 0.5, melhor.Z, '-2s', VERMELHO)
    s.flash = 1
    s.duracao = Math.max(s.t, s.duracao - 2)
    estoura(app, s.brilhos, melhor.X, Y, melhor.Z, DOURADO, 10)
    app.aviso = { texto: 'era uma ideia! -2 s', ate: app.t + 1.5 }
  }
}

function cenaBugs(out: G2[], v: Vista, app: App, s: Bugs) {
  for (const m of s.manchas) projeta(out, v, m.X, CHAO + 0.01, m.Z, cov(0.32, 0.02, 0.32), BUG_ESC, 0.7 * m.vida, BUG)
  for (const a of s.alvos) {
    const Y = alturaAlvo(a)
    // buraco no chão de onde o alvo sai
    projeta(out, v, a.X, CHAO, a.Z + 0.05, cov(0.46, 0.02, 0.4), 0x1a120c, 0.85 * Math.min(1, a.h * 2), LUZ)
    if (a.tipo === 'bug') modelo(out, v, BUG_M, a.X, Y, a.Z, Math.sin(a.giro) * 0.4, 1.75, Math.min(1, a.h * 1.5))
    else modelo(out, v, IDEIA_M, a.X, Y + 0.1, a.Z, a.giro * 0.3, 1.4, Math.min(1, a.h * 1.5))
  }
  desenhaBrilhos(out, v, s.brilhos)
  // a faísca segue o ponteiro, como um cursor
  if (s.mx >= 0) {
    const Z = 3.4
    modelo(out, v, MODELOS_FAISCA[app.cor] ?? MODELOS_FAISCA[0]!, mundoX(v, s.mx, Z), mundoY(v, s.my, Z), Z, app.t * 1.5, 0.55, 0.9)
  }
}

// ---------- jogo 3: Constelação ----------
const POSICOES: [number, number][] = [
  [0.36, 0.2],
  [0.5, 0.12],
  [0.64, 0.22],
  [0.8, 0.15],
  [0.86, 0.38],
  [0.66, 0.42],
  [0.44, 0.4],
]
const ZC = 10

function novaConst(app: App): Const {
  return {
    t: 0,
    seq: [Math.floor(acaso(app) * POSICOES.length)],
    pos: 0,
    fase: 'mostra',
    relogio: -0.4,
    aceso: -1,
    acesoAte: 0,
    erroEm: -1,
    nivel: 0,
    acertos: 0,
    fim: false,
    brilhos: [],
  }
}

const passoMostra = (s: Const) => Math.max(0.34, 0.72 - s.seq.length * 0.03)
const posEstrela = (v: Vista, i: number) => {
  const [fx, fy] = POSICOES[i]!

  return { X: mundoX(v, fx * v.cols, ZC), Y: mundoY(v, fy * v.rows, ZC) }
}

function passoConst(app: App, s: Const, avisa: (d: JsonValue) => void) {
  s.t += DT
  s.relogio += DT
  passoMundo(app, 0.25)
  if (s.fase === 'mostra') {
    const p = passoMostra(s)
    const i = Math.floor(s.relogio / p)
    if (s.relogio >= 0 && i < s.seq.length) {
      s.aceso = s.relogio - i * p < p * 0.7 ? s.seq[i]! : -1
    } else if (i >= s.seq.length) {
      s.aceso = -1
      s.fase = 'vez'
      s.pos = 0
    }
  } else if (s.fase === 'acertou' && s.relogio > 0.9) {
    s.seq.push(Math.floor(acaso(app) * POSICOES.length))
    s.fase = 'mostra'
    s.relogio = -0.3
  } else if (s.fase === 'errou' && s.relogio > 1.1 && !s.fim) {
    s.fim = true
    avisa({ tipo: 'fim', jogo: 'constelacao', pontos: s.nivel, nivel: s.nivel, acertos: s.acertos })
  }
  if (s.aceso >= 0 && s.fase !== 'mostra' && s.t > s.acesoAte) s.aceso = -1
  s.brilhos = passoBrilhos(s.brilhos)
}

function escolheEstrela(app: App, s: Const, i: number) {
  if (s.fase !== 'vez' || i < 0 || i >= POSICOES.length) return
  const { X, Y } = posEstrela(app.vista, i)
  if (i === s.seq[s.pos]) {
    s.acertos += 1
    s.pos += 1
    s.aceso = i
    s.acesoAte = s.t + 0.3
    estoura(app, s.brilhos, X, Y, ZC - 0.2, (CORES[app.cor] ?? CORES[0]!).b, 8)
    if (s.pos >= s.seq.length) {
      s.nivel = s.seq.length
      s.fase = 'acertou'
      s.relogio = 0
    }
  } else {
    s.erroEm = i
    s.fase = 'errou'
    s.relogio = 0
    s.aceso = -1
    estoura(app, s.brilhos, X, Y, ZC - 0.2, VERMELHO, 12)
  }
}

function cliqueConst(app: App, s: Const, cx: number, cy: number) {
  const v = app.vista
  let melhor = -1
  let dist = 1
  for (let i = 0; i < POSICOES.length; i++) {
    const [fx, fy] = POSICOES[i]!
    const dx = cx - fx * v.cols, dy = (cy - fy * v.rows) * ASP
    const r = Math.max(4, v.cols * 0.05)
    const d = (dx * dx + dy * dy) / (r * r)
    if (d < dist) {
      dist = d
      melhor = i
    }
  }
  escolheEstrela(app, s, melhor)
}

function cenaConst(out: G2[], v: Vista, app: App, s: Const) {
  const k = CORES[app.cor] ?? CORES[0]!
  // linhas da constelação: o caminho já acertado, em pontinhos
  const feito = s.fase === 'mostra' ? s.seq.length - 1 : s.fase === 'vez' ? s.pos : s.seq.length
  const ate = Math.min(feito, s.seq.length) - 1
  for (let j = Math.max(0, ate - 9); j < ate; j++) {
    const a = posEstrela(v, s.seq[j]!), b = posEstrela(v, s.seq[j + 1]!)
    for (let q = 1; q < 8; q++) {
      const f = q / 8
      projeta(out, v, a.X + (b.X - a.X) * f, a.Y + (b.Y - a.Y) * f, ZC + 0.3, iso(0.045), k.a, 0.45, ESTRELA)
    }
  }
  for (let i = 0; i < POSICOES.length; i++) {
    const { X, Y } = posEstrela(v, i)
    const aceso = s.aceso === i
    const errada = s.fase === 'errou' && (i === s.erroEm || i === s.seq[s.pos])
    const pulsa = 0.8 + 0.2 * Math.sin(app.t * 2 + i)
    if (aceso || errada) {
      const cor = errada && i === s.erroEm ? VERMELHO : k.b
      projeta(out, v, X, Y, ZC + 0.2, iso(0.55), cor, 0.3, LUZ)
      projeta(out, v, X, Y, ZC, cov(0.6, 0.045, 0.05), cor, 0.9, FAISCA)
      projeta(out, v, X, Y, ZC, cov(0.045, 0.6, 0.05), cor, 0.9, FAISCA)
      projeta(out, v, X, Y, ZC - 0.1, iso(0.24), k.c, 1, FAISCA)
    } else {
      projeta(out, v, X, Y, ZC, iso(0.17), ESTRELA_COR, 0.8 * pulsa, ESTRELA)
      projeta(out, v, X, Y, ZC - 0.05, iso(0.06), BRANCO, 0.9 * pulsa, ESTRELA)
    }
  }
  desenhaBrilhos(out, v, s.brilhos)
}

// ---------- jogo 4: Enxame (personagens do PixelLab feitos de splats) ----------
// <sprites> gerado por Claudon/scripts/spark_sprites.py a partir das artes do PixelLab: não editar à mão
const SPRITES_BRUTOS = {
  nave: {
    // spark-enxame-nave-v01.png
    pal: [0x000000, 0x89153d, 0xd51d09, 0xec5e14, 0xfcd152, 0xf28018, 0x268cbb, 0xfeb835, 0x4c122a, 0xfbfeff, 0xed5511, 0x955600, 0xdb1f09, 0x17445e, 0xffdf8f, 0xeb480f, 0xffffff, 0xee7118, 0xdc8a10, 0xc50000, 0xf9bc4c, 0xef7818, 0xff1504, 0xff5100, 0xff6700, 0xe19018, 0xfbc341, 0xeb410e, 0x762922, 0xf81002, 0xfaecc7, 0xe62709, 0xd01e09, 0xfdc600, 0x712621, 0xff7304, 0xffbe00, 0xfcd45c, 0xff6002, 0xfbc949],
    px: [
      '................000.............',
      '................0I0.............',
      '...............0I0..............',
      '...............00...............',
      '..............0I0...............',
      '..............000...............',
      '............0000000.............',
      '...........023333320............',
      '..........02377775320...........',
      '.........0235777773320..........',
      '.....00.022380000083220.000.....',
      '....0KS0022804994A082200YKS0....',
      '...0FLL01280d999E4F08210HHHC0...',
      '..02F000110A4G99U45R0110000220..',
      '.0220110110A4EEEb45V011001102W0.',
      '01101200010R5444455C010000210110',
      '0000000.0110C5QQ55C01100.0000000',
      '.......0001082AAAC8011000.......',
      '......0D001100000001100660......',
      '......0BD001111111110006B0......',
      '......B00.00011111100..00B......',
      '...........0000000000...........',
      '...........0D666666D0...........',
      '............00BPPB00............',
      '............00000000............',
      '............0JNGGNJ0............',
      '.............0OXaO0.............',
      '.............0TcZT0.............',
      '..............0MM0..............',
      '...............00...............',
    ],
  },
  besouro: {
    // spark-enxame-besouro-v01.png
    pal: [0x000005, 0xde312f, 0x91021e, 0x4a2320, 0x2f2f2e, 0xdf3531, 0x09091a, 0x3b021e, 0x070919, 0x960220, 0xa30727, 0xec766d, 0x610926, 0xffffff, 0x4e3c2f, 0x050615, 0x02030d, 0xe25347, 0xb3082a, 0xe45a4a, 0x42111d, 0x0c0516, 0x393838, 0xb9a480, 0x411c1c, 0xe14239, 0xe14d42, 0x460420, 0x40061e],
    px: [
      '.......000..000.......',
      '.....00A99669A900.....',
      '....02AQP9469QPA20....',
      '...097OBB1861BBO790...',
      '..097F5111E41111F790..',
      '.09785811166111858790.',
      '.09S38E86466468EFKK20.',
      '02255584MEEEEM48555220',
      '07225844CHBBHC44852270',
      '0772844CBHBBHBC4462770',
      '079264CJ111111JC462270',
      '0224633311111J33384220',
      '.02463DN3111J3ND36420.',
      '.00463D3D3113D3D36400.',
      '...06I333CCCC333I80...',
      '...0FI555A33A515IG0...',
      '..0.GG7A13DD35A700.0..',
      '..0.LG2AA5555AA20L.0..',
      '..000.0222222220.000..',
      '....0.0000000000.0....',
      '...0RF..........FR0...',
      '...000..........000...',
    ],
  },
  mariposa: {
    // spark-enxame-mariposa-v01.png
    pal: [0x000000, 0x62258a, 0x4c1769, 0x2c0d2a, 0x900f7f, 0x5a207c, 0x65258a, 0x2e0d2d, 0x4b1967, 0x4f186d, 0x5d2180, 0x66258d, 0x632586, 0xd61e84, 0xdc1b86, 0x010304, 0x391140, 0x572076, 0xb01682, 0xe486e7, 0x842496, 0x65dbff, 0xe98356, 0x6890ff, 0x585754, 0xc066e0, 0x4e1e69, 0x5c53f7, 0x564cf0, 0x5f55f0, 0x802a97, 0x45155b, 0x340e35, 0x380f3c, 0xbd177e, 0xeb2688, 0x960f7f, 0xe07e50, 0x6ab7ff, 0x68cfff],
    px: [
      '..000................000..',
      '.02640..............04120.',
      '026D440..5......A..044DC20',
      '09614D20.0......0.02D4112F',
      '02611E120.0OSSO0.096D11120',
      '.0BE11120c04NN40d0961BE10.',
      '.061aI133074ZZ43077BIa1C0.',
      '.028BE1330044440073BE1820.',
      '.06I111900204402009B11IC0.',
      '..0BGG61202L00L80911GG60..',
      '..J05553303R00R3073A550J..',
      '...J073FFW0V6CV0WFF730J...',
      '....0A5330000000073A50....',
      '...0XAY202200002209Y5X0...',
      '...0M55K8090880202K55M0...',
      '.....0K820CPAAPC088K0.....',
      '....0MHH0.00UU00.0HHb0....',
      '.....000..0L33L0..000.....',
      '..........7TQQT7..........',
      '...........0000...........',
    ],
  },
  aranha: {
    // spark-enxame-aranha-v01.png
    pal: [0x000004, 0x9fb155, 0x2d5934, 0x162a27, 0x76994f, 0x84a254, 0x4a7242, 0x673c15, 0x110215, 0x832e56, 0xa5a5a4, 0x666665, 0x35613a, 0x210a23, 0xfba619, 0x1b071d, 0x67894c, 0x2b112c, 0xabb95a, 0xff9839, 0x0b000e, 0xffffff, 0x5a5236, 0x456b40, 0xfffee2, 0x346537, 0x341732, 0xc27139, 0x5d8148, 0x10201e, 0x7a7b79, 0x264b31, 0x06000b, 0x2e2321, 0xf5bb4f],
    px: [
      '.............00F....',
      '............WYXK....',
      '..........000UFH....',
      '.........00ALA08....',
      '.........0AAABB0....',
      '.......0000LABB0....',
      '.....803GGN000B0....',
      '....F0N411446V0H....',
      '....0C4111114S20....',
      '.0000G71111117S0000.',
      '0046251J7117J1526500',
      '0420351O7117O1530240',
      '3622351M1111M1532263',
      '334643RI1111IRT26533',
      '0C2090223003220902C0',
      '0C20990E0PP0E09902C0',
      'D020.KDE0000E80.020.',
      '.020..D0H.QQ08..820.',
      '.D0F............80D.',
    ],
  },
  rei: {
    // spark-enxame-rei-v01.png
    pal: [0x000002, 0x2b3a7a, 0x201f62, 0xaa5205, 0x8e310c, 0x4075ac, 0xe9402a, 0xd78516, 0x5eafd3, 0xf3a51c, 0xfdc626, 0x530241, 0x7b0264, 0x170c43, 0x72d1eb, 0xd40324, 0x375c98, 0xfef4cb, 0x9cf6fb, 0xfd1e1a, 0x9e0352, 0x4d93c1, 0x6a190c, 0xfee99f, 0x3a0d5a, 0x1d88dc, 0x430b0a, 0x692289, 0xfdd259, 0x870103, 0x23070e, 0x226ac0, 0x988d8a, 0xde1c61, 0x7c7155, 0x14d3ff, 0x5c6974, 0x1bb6f2, 0xcdeeef, 0x2f022c],
    px: [
      '.................0........6..........6........0................',
      '...............600........06....6...606.......00...............',
      '...............600......0040006000600406......006..............',
      '..............6010...600C44BBC0000CCC44O006...0106.............',
      '..............0110.600CC47CFBB03M0CCFC7MDC006.0110.............',
      '.............60L1000KK047KCAF077330JACK740KK0001806............',
      '............60LL10KKKF097FCA00777700ACF790FKKK01880............',
      '............60EL0KKFF07977C600SN97006C77990FFKC0LE06...........',
      '............08I50KFF01S07700C0HH990B00770S10FFK0LI80...........',
      '...........60II0BKF60PH040CCC0HH990CCC040HP06FKB0IE06..........',
      '...........60IE0BF6601H009CJC0AA990CJC900910AJFC0EI06..........',
      '......6....08IL0706A03M0N3CCC034440CCB3N0430JJ0308I80....606...',
      '....6006..608IL090JJ03M03WQCC079930BB4W30430JJ0908IE06..60406..',
      '...60406.6008E5090JJ0V30944UC0SbP90BQ44A03V0JJ0A05EE006.60400..',
      '...6040600108E5090JFK09QM43M00PIPP004340Q90CFJ0A05E80220604B706',
      '..60444015508E8090FCFK09TT3310PZIP0133TTA0BFCF0A08E801220440A06',
      '..0704015580588190BKBC049039107PV701930A30BBKC0A08850G122030AA0',
      '.0A304155EI0588170BBCBB070333077770733070BBBBC03188508G12240AA0',
      '.0A304157EE0288500BBB00040Q330333303340400BBBB00588108832244AA0',
      '.0A3341399E025E500BB022013004033330400310200BB00585208773244770',
      '.09333159EE012881000222039P3404444043P74022000018L210887G233770',
      '.09339M15880128810022F2R00339AHHHSA93300F22200018L210885G477706',
      '.0339H311755021851022CF11100037NN730001123222018822058751997306',
      '.609HHH4157502288102F2111555500000055551223O20G852105Y514HN9M06',
      '..04HHH315550122880R11115588888HH88888552222B0882210G114AHH060.',
      '..600HA94111102258101113388889HcIIA888835122058G210411M9AA3606.',
      '...603997411101225E50133388A5G222215A8573120585222041479AA006..',
      '...0B09777441301225810113951188II881157a1205852210A47777700B0..',
      '..60B00777344AA012258500G118IIIIIEEE511300G852210374477000BB06.',
      '..0CBB0003344A3401225851008EE222222EEL001585221000444000CCCBB06',
      '..0CCCCC0003433000122G8LG10025EIIE5D002G8LG22100O000000T9N9CB06',
      '.0779N93400000002002222585511EEII881GLL55222100OB00000000007340',
      '.600000000111004D10022221158158II8515L12222100OB300155110000006',
      '..6660002158810441220012112221888812222221D00OOR30158LG0000666.',
      '....6000000LE5103G21240D211202588520D112D040OR5MM015A39H9300...',
      '...0037SSHA705103A11240000M00225522000M0004ORR7700149N1G033406.',
      '..60779NHS97302007A14Q00J9H602211220TH9J003RR47000071GE8G10406.',
      '.60377NNHAA7440000377Q0106960D0000D0J9601037A30000415EI8851040.',
      '.0437AHAAAA7344000000001G000DD1851DD000G1000000000058E112511036',
      '60337215551134400044440015550G188150155100444Q000015L9H97OO1230',
      '603133ANHN974144000043300005025115205000044400000005L955751K200',
      '04237AA97744444000000003307D502212010703300000000G808AE8A511F06',
      '04437934000144M0000DD04000A3002222003A0003DDD0005EI55OOO551120.',
      '603334001505I5000152D0040A700400004007A040DDD1005E510EE822B1206',
      '6034421055D51100185200CC09400N0XXdN00490CB0DDG505510025EEGFO206',
      '.60401EL0E51473018D0004403030N0000N0303U44000G0A01001001GG2F0..',
      '..0010DD00004AA08100000070M740477M04740700000AA000M00D0000220..',
      '..605033311207A0L1042112094A47477M74A49011220AH9303300M930206..',
      '..605D39902204701MA72552000037BCCB7400001G500499999Q009A4020...',
      '...602049A020Q490HA0G1200BB0043BB3400BB00250A003774007A40006...',
      '...66000033000000AA02D000BCBD033330DBCB000D0390000004940006....',
      '.....66600002011103330000BCKD517715DKCB000033U112202000066.....',
      '........601102155103344000CFD885588DFC000443301G52D0110........',
      '.......60G510258000D3300000JB2EE882BJ0000033D0002GD01550.......',
      '.......05LG1000M7302D000600JBF2222FBJ006000D2037400015806......',
      '......608L10003797022D0.6060BJBJJBFB060660D2209943000G880......',
      '......0585100D07HA30020..6..0JBJJBF06.6..02007N930D00188G0.....',
      '......0881120207AH90400.....600JF006.....60709N9302021G880.....',
      '......60001204400A9300.......60J006.......0039900440210006.....',
      '.....00940D0077720770..........06..........0970277700104906....',
      '....607040060000000330....................033000000060040706...',
      '....07000...66666.6000....................0006.66666...00070...',
      '....606.............66....................66.............606...',
    ],
  },
  ideia: {
    // spark-enxame-ideia-v01.png
    pal: [0xf4d10c, 0xe3af0f, 0x131631, 0x111633, 0xd45728, 0x141733, 0x121531, 0xc04f1f, 0xeab710, 0xe0ad12, 0xe9b20e, 0xe97a24, 0xfde133, 0xfadf33, 0x4d4d70, 0x101331, 0xfde332, 0x131533, 0xdd5f29, 0xc39306, 0xe5a10f, 0x404066, 0xf58f2c, 0xebb510, 0xdb6619, 0xd26823, 0x36375b, 0xc5521f, 0xf9f986, 0x111534, 0xc9aab5, 0xe36c24, 0xc34f1f, 0x7d7ca0, 0xd56724, 0xde6421, 0x10142f, 0xd75528, 0xd76018, 0xd86e25],
    px: [
      '..3HH5..',
      '.aB99Y6.',
      '6BD00APF',
      'IDS00C17',
      'bCAGGJ1W',
      '4N8VO1K7',
      '.48Zc1R.',
      '.34Md7F.',
      '..32T5..',
      '..LUXQ..',
      '..2EE5..',
      '...62...',
    ],
  },
  energia: {
    // spark-enxame-energia-v01.png
    pal: [0x182339, 0x181b23, 0x767e84, 0x8a2523, 0xb84213, 0x4d2224, 0xe87716, 0x4a5f6b, 0xfca424, 0xa7381c, 0x414b53, 0x5f2524, 0xf6ddcf, 0xf4911d, 0xd66321, 0x273145, 0x2a3d4d, 0x3c232e],
    px: [
      '...A00002...',
      '..02977922..',
      '.20E974422A.',
      'A0CC73642472',
      '0H98268724B2',
      '0B4GEC863DB0',
      '15D3688404B1',
      '15GAF6400D01',
      '158036003651',
      '.13393F5351.',
      '..13955E51..',
      '...111111...',
    ],
  },
}
// </sprites>

// o mesmo alfabeto do spark_sprites.py: cada caractere é uma cor da paleta do sprite ('.' = vazio)
const ALFA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%&*+-=?@^_~<>()[]{}|:;!'
type Pix = { dx: number; dy: number; cor: number }
type Sprite = { w: number; h: number; pix: Pix[]; meio: Pix[] }

// Cada pixel opaco vira uma gaussiana; `meio` junta blocos de 2x2 para quando o pixel fica menor que
// meia célula (menos splats, mesma figura).
function leSprite(b: { pal: number[]; px: string[] }): Sprite {
  const h = b.px.length
  const w = Math.max(1, ...b.px.map(l => l.length))
  const corEm = (x: number, y: number) => {
    const c = b.px[y]?.[x]
    if (!c || c === '.') return -1

    return b.pal[ALFA.indexOf(c)] ?? -1
  }
  const pix: Pix[] = []
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = corEm(x, y)
      if (c >= 0) pix.push({ dx: x - (w - 1) / 2, dy: (h - 1) / 2 - y, cor: c })
    }
  }
  const meio: Pix[] = []
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      let r = 0, g = 0, bb = 0, n = 0
      for (const [ax, ay] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        const c = corEm(x + ax, y + ay)
        if (c < 0) continue
        r += (c >> 16) & 255
        g += (c >> 8) & 255
        bb += c & 255
        n++
      }
      if (n >= 2) {
        meio.push({
          dx: (x + 0.5 - (w - 1) / 2) / 2,
          dy: ((h - 1) / 2 - y - 0.5) / 2,
          cor: (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(bb / n),
        })
      }
    }
  }

  return { w, h, pix, meio }
}

const SPR = {
  nave: leSprite(SPRITES_BRUTOS.nave),
  besouro: leSprite(SPRITES_BRUTOS.besouro),
  mariposa: leSprite(SPRITES_BRUTOS.mariposa),
  aranha: leSprite(SPRITES_BRUTOS.aranha),
  rei: leSprite(SPRITES_BRUTOS.rei),
  ideia: leSprite(SPRITES_BRUTOS.ideia),
  energia: leSprite(SPRITES_BRUTOS.energia),
}
const SPR_BUG = [SPR.besouro, SPR.mariposa, SPR.aranha]
const COR_BUG = [VERMELHO, 0x9b6cd6, 0x7fc48a]
const PONTOS_BUG = [10, 20, 30]

function mistura(a: number, b: number, t: number): number {
  const m = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t)

  return (m(16) << 16) | (m(8) << 8) | m(0)
}

// Um sprite como splats num plano de frente para a câmera: como todos têm o mesmo Z, o Jacobiano é o
// mesmo para todos e a projeção sai direto (sem a conta do EWA por pixel). sx/sy esticam, branco acende.
function desenhaSprite(out: G2[], v: Vista, s: Sprite, X: number, Y: number, Z: number, p: number, alfa: number, sx = 1, sy = 1, branco = 0) {
  if (alfa < 0.02) return
  const fz = v.F / Z
  const meio = fz * p < 0.45
  const lista = meio ? s.meio : s.pix
  const pp = (meio ? 2 : 1) * p * fz // um pixel do sprite, em colunas
  // gaussianas estreitas e pouco filtro: cada célula pega o pixel mais perto do centro dela
  const sig = pp * 0.5
  const c00 = sig * sig * sx * sx + 0.12
  const c11 = sig * sig * sy * sy + 0.12 * ASP * ASP
  const u0 = v.W / 2 + fz * X, w0 = v.H / 2 - fz * Y
  const a = Math.min(1, alfa * 0.97)
  for (const q of lista) {
    out.push({ z: Z, u: u0 + q.dx * pp * sx, v: w0 - q.dy * pp * sy, c00, c01: 0, c11, cor: branco > 0 ? mistura(q.cor, BRANCO, branco) : q.cor, a, mat: SPRITE })
  }
}

const ZJ = 8 // plano do jogo
const facil = (x: number) => 1 - (1 - x) ** 3

// Medidas do Enxame para o tamanho da tela (em unidades do mundo, no plano ZJ)
type Med = { hx: number; hy: number; pe: number; linha: number; ew: number; eh: number; gx: number; gy: number; pn: number; nw: number; nh: number; ny: number; pr: number }
function medidas(v: Vista): Med {
  const hx = metadeX(v, ZJ), hy = metadeY(v, ZJ)
  const fz = v.F / ZJ
  const larg = Math.max(8, Math.min(16, v.cols / 10.5)) // largura de um bug, em colunas
  const pe = larg / fz / 24
  const linha = ASP / fz // uma linha de texto
  const ew = 24 * pe, eh = 22 * pe
  const pn = pe * 0.85
  const nw = SPR.nave.w * pn, nh = SPR.nave.h * pn
  const pr = Math.min(v.cols * 0.32, 46) / fz / SPR.rei.w

  return { hx, hy, pe, linha, ew, eh, gx: ew * 1.38, gy: eh + linha * 2.2, pn, nw, nh, ny: -hy + linha * 1.6 + nh / 2, pr }
}

function novoEnxame(): Enxame {
  return {
    t: 0,
    px: 0,
    ax: 0,
    pontos: 0,
    abates: 0,
    onda: 1,
    vidas: 3,
    poder: 1,
    invul: 0,
    recarga: 0.6,
    fim: false,
    inimigos: [],
    nc: 0,
    nl: 0,
    tiros: [],
    gotas: [],
    itens: [],
    chefe: null,
    brilhos: [],
    flash: 0,
    pausaOnda: 1.8,
    mergulho: 2.6,
    ox: 0,
    poeira: [],
  }
}

function novoInimigo(app: App, tipo: 0 | 1 | 2, col: number, lin: number, vida: number, atraso: number): Inimigo {
  return {
    tipo,
    col,
    lin,
    X: 0,
    Y: 99,
    vida,
    fase: acaso(app) * 6,
    modo: 'entra',
    t: -atraso,
    x0: 0,
    y0: 0,
    lado: acaso(app) < 0.5 ? -1 : 1,
    alvo: 0,
    solto: false,
    atirou: false,
    flash: 0,
  }
}

// Uma onda: formação de bugs (besouros embaixo, mariposas no meio, aranhas em cima); a cada 5, o chefe.
function novaOnda(app: App, s: Enxame, m: Med) {
  s.inimigos = []
  s.chefe = null
  if (s.onda % 5 === 0) {
    const vida = 40 + s.onda * 8
    s.chefe = { X: 0, Y: m.hy * 2, vida, max: vida, fase: 0, flash: 0, tiro: 2, escolta: 4, entra: 0, dano: 0, danoEm: 0 }

    return
  }
  s.nc = Math.max(3, Math.min(9, Math.floor((m.hx * 2 * 0.8) / m.gx)))
  const cabe = Math.max(1, Math.floor((m.hy * 2 * 0.58) / m.gy))
  s.nl = Math.max(1, Math.min(4, cabe, 1 + Math.ceil(s.onda / 2)))
  const extra = s.onda >= 7 ? 1 : 0
  for (let lin = 0; lin < s.nl; lin++) {
    const deBaixo = s.nl - 1 - lin
    const tipo = (deBaixo === 0 ? 0 : deBaixo === 1 ? 1 : 2) as 0 | 1 | 2
    for (let col = 0; col < s.nc; col++) s.inimigos.push(novoInimigo(app, tipo, col, lin, tipo + 1 + extra, (col + lin * s.nc) * 0.045))
  }
}

function lugar(s: Enxame, m: Med, i: Inimigo): [number, number] {
  return [(i.col - (s.nc - 1) / 2) * m.gx + s.ox, m.hy - m.linha * 2.2 - m.eh / 2 - i.lin * m.gy]
}

function soltaGota(app: App, s: Enxame, X: number, Y: number, vx: number) {
  s.gotas.push({ X, Y, vx, vy: -(2.8 + Math.min(2.2, s.onda * 0.12)), fase: acaso(app) * 6 })
}

function atingeNave(app: App, s: Enxame, m: Med, avisa: (d: JsonValue) => void) {
  if (s.invul > 0 || s.fim) return
  s.vidas -= 1
  s.poder = Math.max(1, s.poder - 1)
  s.invul = 2.2
  s.flash = 1
  s.gotas = []
  numero(app, s.px, m.ny + m.nh * 0.7, ZJ, '-1 vida', VERMELHO)
  estoura(app, s.brilhos, s.px, m.ny, ZJ - 0.3, BRASA, 22)
  if (s.vidas <= 0) {
    s.fim = true
    avisa({ tipo: 'fim', jogo: 'enxame', pontos: s.pontos, onda: s.onda, abates: s.abates })
  }
}

function derruba(app: App, s: Enxame, i: Inimigo, comPontos: boolean) {
  estoura(app, s.brilhos, i.X, i.Y, ZJ - 0.3, COR_BUG[i.tipo]!, 14)
  if (!comPontos) return
  s.pontos += PONTOS_BUG[i.tipo]!
  numero(app, i.X, i.Y, ZJ, `+${PONTOS_BUG[i.tipo]!}`, DOURADO)
  s.abates += 1
  const r = acaso(app)
  if (r < 0.045 && s.poder < 4) s.itens.push({ tipo: 'energia', X: i.X, Y: i.Y, fase: 0 })
  else if (r < 0.16) s.itens.push({ tipo: 'ideia', X: i.X, Y: i.Y, fase: 0 })
}

function passoEnxame(app: App, s: Enxame, avisa: (d: JsonValue) => void) {
  const v = app.vista
  const m = medidas(v)
  s.t += DT
  passoPoeira(app, s, v)

  // a nave segue o alvo (mouse ou setas)
  const lim = Math.max(0, m.hx - m.nw / 2)
  s.ax = Math.max(-lim, Math.min(lim, s.ax))
  s.px += (s.ax - s.px) * Math.min(1, DT * 12)
  s.invul = Math.max(0, s.invul - DT)
  s.flash = Math.max(0, s.flash - DT * 2.5)

  // entre uma onda e outra
  if (s.pausaOnda > 0) {
    s.pausaOnda -= DT
    if (s.pausaOnda <= 0) novaOnda(app, s, m)
  }

  // tiro automático: mais poder, mais tiros (para enquanto o número da onda está na tela, sem alvo)
  s.recarga -= DT
  if (s.recarga <= 0 && s.pausaOnda <= 0.5) {
    const y = m.ny + m.nh * 0.42
    const d = m.nw * 0.22
    if (s.poder === 1) s.tiros.push({ X: s.px, Y: y, vx: 0 })
    else if (s.poder === 2) s.tiros.push({ X: s.px - d, Y: y, vx: 0 }, { X: s.px + d, Y: y, vx: 0 })
    else s.tiros.push({ X: s.px, Y: y, vx: 0 }, { X: s.px - d, Y: y, vx: -1.4 }, { X: s.px + d, Y: y, vx: 1.4 })
    s.recarga = [0.28, 0.25, 0.24, 0.16][s.poder - 1]!
  }
  for (const t of s.tiros) {
    t.Y += 13 * DT
    t.X += t.vx * DT
  }

  // a formação balança de um lado para o outro
  s.ox = Math.sin(s.t * 0.55) * Math.max(0, m.hx - (s.nc * m.gx) / 2 - m.ew * 0.2) * 0.9

  // os bugs: entram, ficam na formação, mergulham e voltam por cima
  const vel = 2.6 + Math.min(2.4, s.onda * 0.18)
  for (const i of s.inimigos) {
    i.t += DT
    i.fase += DT
    i.flash = Math.max(0, i.flash - DT * 5)
    const [lx, ly] = lugar(s, m, i)
    if (i.modo === 'entra' || i.modo === 'volta') {
      if (i.t < 0) {
        i.Y = m.hy * 3
        continue
      }
      const e = facil(Math.min(1, i.t / 1.1))
      const sx = lx + (i.modo === 'entra' ? i.lado * m.gx * 2 : 0)
      const sy = m.hy + m.eh
      i.X = sx + (lx - sx) * e
      i.Y = sy + (ly - sy) * e
      if (i.t >= 1.1) {
        i.modo = 'forma'
        i.t = 0
      }
    } else if (i.modo === 'forma') {
      i.X = lx
      i.Y = ly + Math.sin(i.fase * 2 + i.col * 0.7) * m.linha * 0.35
    } else {
      // mergulho: um pulinho para cima e desce na direção de onde a nave estava, serpenteando
      const k = Math.min(1, i.t / 1.6)
      i.X = i.x0 + (i.alvo - i.x0) * k * 0.85 + Math.sin(i.t * 3) * 0.7 * i.lado * m.ew
      i.Y = i.y0 + Math.sin(Math.min(1, i.t / 0.5) * Math.PI) * m.eh * 0.5 - Math.max(0, i.t - 0.25) * vel
      if (!i.atirou && i.t > 0.7) {
        i.atirou = true
        soltaGota(app, s, i.X, i.Y - m.eh * 0.4, (s.px - i.X) * 0.12)
      }
      if (i.Y < -m.hy - m.eh) {
        i.modo = 'volta'
        i.t = 0
      }
    }
  }
  s.inimigos = s.inimigos.filter(i => !(i.solto && i.modo === 'volta'))

  // quem mergulha e quem atira
  const naForma = s.inimigos.filter(i => i.modo === 'forma')
  s.mergulho -= DT
  if (s.mergulho <= 0 && naForma.length > 0) {
    const i = naForma[Math.floor(acaso(app) * naForma.length)]!
    i.modo = 'mergulho'
    i.t = 0
    i.x0 = i.X
    i.y0 = i.Y
    i.alvo = s.px
    i.atirou = false
    s.mergulho = Math.max(0.9, 3.2 - s.onda * 0.25) * entre(app, 0.7, 1.3)
  }
  const taxa = Math.min(1.8, 0.35 + s.onda * 0.09)
  if (naForma.length > 0 && acaso(app) < taxa * DT) {
    const i = naForma[Math.floor(acaso(app) * naForma.length)]!
    soltaGota(app, s, i.X, i.Y - m.eh * 0.4, (s.px - i.X) * 0.06)
  }

  // o chefe: entra por cima, balança, solta erros em leque e chama escolta
  const c = s.chefe
  if (c) {
    c.fase += DT
    c.flash = Math.max(0, c.flash - DT * 4)
    // o dano no chefe é somado e aparece num número só, umas três vezes por segundo
    c.danoEm -= DT
    if (c.dano > 0 && c.danoEm <= 0) {
      numero(app, c.X + entre(app, -0.3, 0.3) * SPR.rei.w * m.pr, c.Y - SPR.rei.h * m.pr * 0.1, ZJ, `-${c.dano}`, BRANCO_Q)
      c.dano = 0
      c.danoEm = 0.32
    }
    const bw = SPR.rei.w * m.pr, bh = SPR.rei.h * m.pr
    const alvoY = m.hy - m.linha * 3.2 - bh / 2
    c.X = Math.sin(c.fase * 0.45) * Math.max(0, m.hx - bw / 2 - 0.2)
    if (c.entra < 1) {
      c.entra = Math.min(1, c.entra + DT * 0.5)
      c.Y = alvoY + (1 - facil(c.entra)) * (bh + m.hy)
    } else {
      c.Y = alvoY + Math.sin(c.fase * 0.9) * m.linha * 0.8
      c.tiro -= DT
      if (c.tiro <= 0) {
        for (let j = -2; j <= 2; j++) soltaGota(app, s, c.X + j * bw * 0.08, c.Y - bh * 0.35, j * 1.1)
        c.tiro = Math.max(0.8, 1.8 - s.onda * 0.04)
      }
      c.escolta -= DT
      if (c.escolta <= 0) {
        for (const lado of [-1, 1]) {
          const i = novoInimigo(app, 0, 0, 0, 1, 0)
          i.modo = 'mergulho'
          i.solto = true
          i.X = i.x0 = c.X + lado * bw * 0.4
          i.Y = i.y0 = c.Y
          i.alvo = s.px
          i.lado = lado
          s.inimigos.push(i)
        }
        c.escolta = 4.5
      }
    }
  }

  // tiros contra bugs e chefe
  const ficam: Tiro[] = []
  for (const t of s.tiros) {
    let acertou = false
    for (const i of s.inimigos) {
      if (i.Y > m.hy + m.eh * 0.3) continue
      if (Math.abs(t.X - i.X) < m.ew * 0.42 && Math.abs(t.Y - i.Y) < m.eh * 0.45) {
        acertou = true
        i.vida -= 1
        i.flash = 1
        if (i.vida <= 0) derruba(app, s, i, true)
        else numero(app, i.X + m.ew * 0.45, i.Y + m.eh * 0.3, ZJ, '-1', BRANCO_Q)
        break
      }
    }
    if (!acertou && c && c.entra >= 1) {
      const bw = SPR.rei.w * m.pr, bh = SPR.rei.h * m.pr
      if (Math.abs(t.X - c.X) < bw * 0.38 && Math.abs(t.Y - c.Y) < bh * 0.4) {
        acertou = true
        c.vida -= 1
        c.dano += 1
        c.flash = 1
        s.pontos += 2
        if (c.vida <= 0) {
          for (let j = 0; j < 5; j++) estoura(app, s.brilhos, c.X + entre(app, -1, 1) * bw * 0.3, c.Y + entre(app, -1, 1) * bh * 0.3, ZJ - 0.3, j % 2 ? DOURADO : 0x4fb3d9, 16)
          s.pontos += 300 + s.onda * 40
          numero(app, c.X, c.Y, ZJ, `+${300 + s.onda * 40}`, DOURADO)
          s.abates += 1
          for (let j = 0; j < 5; j++) s.itens.push({ tipo: j < 2 ? 'energia' : 'ideia', X: c.X + (j - 2) * m.ew * 0.7, Y: c.Y, fase: j })
          s.chefe = null
          app.aviso = { texto: 'o Rei Besouro caiu!', ate: app.t + 3 }
        }
      }
    }
    if (!acertou && t.Y < m.hy + 1) ficam.push(t)
  }
  s.tiros = ficam
  s.inimigos = s.inimigos.filter(i => i.vida > 0)

  // erros que caem, bugs que mergulham e itens contra a nave
  const nx = m.nw * 0.33, ny = m.nh * 0.36
  for (const g of s.gotas) {
    g.X += g.vx * DT
    g.Y += g.vy * DT
    g.fase += DT * 8
  }
  if (!s.fim && s.gotas.some(g => Math.abs(g.X - s.px) < nx && Math.abs(g.Y - m.ny) < ny)) atingeNave(app, s, m, avisa)
  s.gotas = s.gotas.filter(g => g.Y > -m.hy - 1)
  for (const i of s.inimigos) {
    if (i.modo !== 'mergulho' || s.invul > 0 || s.fim) continue
    if (Math.abs(i.X - s.px) < (m.nw + m.ew) * 0.3 && Math.abs(i.Y - m.ny) < (m.nh + m.eh) * 0.3) {
      i.vida = 0
      derruba(app, s, i, false)
      atingeNave(app, s, m, avisa)
    }
  }
  s.inimigos = s.inimigos.filter(i => i.vida > 0)
  for (const it of s.itens) {
    it.Y -= 1.6 * DT
    it.fase += DT * 4
    if (s.fim || Math.abs(it.X - s.px) > m.nw * 0.55 || Math.abs(it.Y - m.ny) > m.nh * 0.55) continue
    it.Y = -99
    if (it.tipo === 'ideia') {
      s.pontos += 25
      numero(app, s.px, m.ny + m.nh * 0.7, ZJ, '+25', DOURADO)
      estoura(app, s.brilhos, s.px, m.ny, ZJ - 0.3, DOURADO, 10)
    } else if (s.poder < 4) {
      s.poder += 1
      app.aviso = { texto: `poder ${s.poder}!`, ate: app.t + 1.5 }
      estoura(app, s.brilhos, s.px, m.ny, ZJ - 0.3, BRASA, 12)
    } else {
      s.pontos += 50
      numero(app, s.px, m.ny + m.nh * 0.7, ZJ, '+50', DOURADO)
    }
  }
  s.itens = s.itens.filter(it => it.Y > -m.hy - 1)
  s.brilhos = passoBrilhos(s.brilhos)

  // onda limpa: a próxima vem depois do letreiro
  if (!s.fim && !s.chefe && s.inimigos.length === 0 && s.pausaOnda <= 0) {
    s.onda += 1
    s.pausaOnda = 2
  }
}

// o céu do Enxame: poeira de estrelas que desce (a nave sobe), em várias profundidades
function passoPoeira(app: App, s: Enxame, v: Vista) {
  if (s.poeira.length === 0) {
    for (let j = 0; j < 80; j++) {
      const Z = entre(app, 11, 34)
      const r = acaso(app)
      s.poeira.push({
        X: entre(app, -1.1, 1.1) * metadeX(v, Z),
        Y: entre(app, -1.1, 1.1) * metadeY(v, Z),
        Z,
        s: entre(app, 0.03, 0.07) * (Z / 12),
        a: entre(app, 0.3, 0.9),
        cor: r < 0.6 ? ESTRELA_COR : r < 0.8 ? 0x9fc8ff : r < 0.93 ? BRANCO_Q : DOURADO,
      })
    }
  }
  for (const p of s.poeira) {
    p.Y -= 1.5 * DT
    const hy = metadeY(v, p.Z) * 1.1
    if (p.Y < -hy) {
      p.Y = hy
      p.X = entre(app, -1.1, 1.1) * metadeX(v, p.Z)
    }
  }
}

function cenaEnxame(out: G2[], v: Vista, app: App, s: Enxame) {
  const m = medidas(v)
  if (s.poeira.length === 0) passoPoeira(app, s, v)
  desenhaLua(out, v)
  // nuvens de poeira cósmica, bem fracas e grandes
  const neb: [number, number, number][] = [
    [0.72, 0.3, ROXO_NEB],
    [0.3, 0.62, AZUL_NEB],
    [0.85, 0.75, NEVOA],
  ]
  neb.forEach(([fx, fy, cor], j) => {
    const Z = 33
    const y = ((fy + s.t * 0.004 * (j + 1)) % 1.2) - 0.1
    projeta(out, v, mundoX(v, fx * v.cols, Z), mundoY(v, y * v.rows, Z), Z, cov(5.5, 3.2, 1, 0, 0, j), cor, 0.2, LUZ)
  })
  for (const p of s.poeira) projeta(out, v, p.X, p.Y, p.Z, cov(p.s, p.s * 1.8, p.s), p.cor, p.a * (0.7 + 0.3 * Math.sin(s.t * 2 + p.Z)), ESTRELA)

  for (const i of s.inimigos) {
    if (i.Y > m.hy * 2) continue
    const asas = i.tipo === 1 ? 1 - 0.18 * Math.abs(Math.sin(i.fase * 3)) : 1
    const pula = 1 + 0.05 * Math.sin(i.fase * 4)
    desenhaSprite(out, v, SPR_BUG[i.tipo]!, i.X, i.Y, ZJ, m.pe, 1, asas, pula, i.flash * 0.8)
  }
  const c = s.chefe
  if (c) desenhaSprite(out, v, SPR.rei, c.X, c.Y, ZJ + 0.05, m.pr, 1, 1 + 0.02 * Math.sin(c.fase * 3), 1, c.flash * 0.25)

  for (const g of s.gotas) {
    projeta(out, v, g.X, g.Y + m.pe * 4, ZJ - 0.12, cov(m.pe * 1.2, m.pe * 3, m.pe), BUG_ESC, 0.5, BUG)
    projeta(out, v, g.X, g.Y, ZJ - 0.1, iso(m.pe * 2.2), VERMELHO, 0.95, BUG)
    projeta(out, v, g.X, g.Y, ZJ - 0.11, iso(m.pe * 0.9), Math.sin(g.fase) > 0 ? BRANCO_Q : DOURADO, 0.9, BUG)
  }
  const k = CORES[app.cor] ?? CORES[0]!
  for (const t of s.tiros) {
    // o tiro é feito do número do poder da nave
    projeta(out, v, t.X, t.Y, ZJ - 0.15, cov(m.pe * 1.1, m.pe * 4.5, m.pe), k.b, 0.95, DIGITO + s.poder)
    projeta(out, v, t.X, t.Y - m.pe * 2, ZJ - 0.14, iso(m.pe * 3), k.a, 0.22, LUZ)
  }
  for (const it of s.itens) {
    const y = it.Y + Math.sin(it.fase) * m.pe * 2
    projeta(out, v, it.X, y, ZJ - 0.08, iso(m.pe * 6), it.tipo === 'ideia' ? DOURADO : BRASA, 0.18, LUZ)
    desenhaSprite(out, v, it.tipo === 'ideia' ? SPR.ideia : SPR.energia, it.X, y, ZJ - 0.1, m.pe * 0.9, 1)
    // em volta da energia gira o número do poder que ela dá
    if (it.tipo === 'energia') {
      for (let j = 0; j < 4; j++) {
        const ang = it.fase * 0.6 + (j * Math.PI) / 2
        projeta(out, v, it.X + Math.cos(ang) * m.pe * 15, y + Math.sin(ang) * m.pe * 13, ZJ - 0.12, iso(m.pe * 1.5), BRANCO_Q, 0.95, DIGITO + Math.min(4, s.poder + 1))
      }
    }
  }
  if (!s.fim) {
    const pisca = s.invul > 0 && Math.sin(s.t * 30) > 0 ? 0.3 : 1
    // a chama do motor, na cor da faísca escolhida
    for (let j = 0; j < 4; j++) {
      const tremor = (hash(j, Math.floor(s.t * 15)) - 0.5) * m.pn * 3
      projeta(out, v, s.px + tremor, m.ny - m.nh * 0.5 - j * m.pn * 2.5, ZJ - 0.02, iso(m.pn * (2.4 - j * 0.45)), j < 2 ? k.c : k.a, (0.9 - j * 0.15) * pisca, BIT)
    }
    desenhaSprite(out, v, SPR.nave, s.px, m.ny, ZJ - 0.05, m.pn, pisca)
  }
  desenhaBrilhos(out, v, s.brilhos, m.pe * 1.8)
  // entre as ondas, o número da onda em tamanho grande
  if (s.pausaOnda > 0 && !s.fim && v.rows >= 21) {
    const pl = v.rows >= 34 && v.cols >= 60 ? 2 : 1
    const alfa = Math.max(0, Math.min(1, (2 - s.pausaOnda) * 4, s.pausaOnda * 3))
    numeroGrande(out, s.onda, v.cols / 2, Math.floor(v.rows * 0.42) - 2.5 * pl - 1, pl * 2, pl, s.onda % 5 === 0 ? VERMELHO : k.b, alfa)
  }
}

// ---------- rasterização em células de texto ----------
type Quadro = { cols: number; rows: number; ch: string[]; cor: number[] }

function rasteriza(lista: G2[], v: Vista, rolagem: number, t: number, comChao = true): Quadro {
  const { cols, rows } = v
  const n = cols * rows
  const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n)
  const T = new Float32Array(n).fill(1)
  const PM = new Float32Array(n)
  const M = new Uint8Array(n)
  // de frente para trás (a lista vem de trás para a frente)
  for (let k = lista.length - 1; k >= 0; k--) {
    const s = lista[k]!
    const det = s.c00 * s.c11 - s.c01 * s.c01
    if (det <= 0) continue
    const A = s.c11 / det, Bq = -s.c01 / det, C = s.c00 / det
    const rx = 3 * Math.sqrt(s.c00), ry = 3 * Math.sqrt(s.c11)
    const x0 = Math.max(0, Math.floor(s.u - rx)), x1 = Math.min(cols - 1, Math.ceil(s.u + rx))
    const y0 = Math.max(0, Math.floor((s.v - ry) / ASP)), y1 = Math.min(rows - 1, Math.ceil((s.v + ry) / ASP))
    const cr = (s.cor >> 16) & 255, cg = (s.cor >> 8) & 255, cb = s.cor & 255
    for (let y = y0; y <= y1; y++) {
      const dy = (y + 0.5) * ASP - s.v
      for (let x = x0; x <= x1; x++) {
        const i = y * cols + x
        const tr = T[i]!
        if (tr < 0.01) continue
        const dx = x + 0.5 - s.u
        const pot = -0.5 * (A * dx * dx + 2 * Bq * dx * dy + C * dy * dy)
        if (pot > 0 || pot < -4.5) continue
        const al = Math.min(0.99, s.a * Math.exp(pot))
        if (al < 1 / 255) continue
        const w = tr * al
        R[i] = R[i]! + w * cr
        G[i] = G[i]! + w * cg
        B[i] = B[i]! + w * cb
        if (w > PM[i]!) {
          PM[i] = w
          M[i] = s.mat
        }
        T[i] = tr * (1 - al)
      }
    }
  }

  const ch: string[] = new Array(n)
  const cor: number[] = new Array(n)
  const horizonte = v.H / 2
  for (let y = 0; y < rows; y++) {
    const vp = (y + 0.5) * ASP
    // chão: a grama de fundo, mais fraca ao longe; acima, a névoa quente do horizonte
    const noChao = comChao && vp > horizonte + 0.6
    const Zg = noChao ? (v.F * -CHAO) / (vp - horizonte) : 0
    const chao = noChao && Zg < LONGE ? 0.34 * Math.pow(1 - Zg / LONGE, 1.8) : 0
    const nevoa = comChao ? 0.1 * Math.exp(-(((vp - horizonte) / (v.H * 0.06)) ** 2)) : 0
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x
      let tr = T[i]!
      let r = R[i]!, g = G[i]!, b = B[i]!
      let mat = M[i]!
      let pm = PM[i]!
      // pontilhado: o chão e a névoa não são uniformes, cada célula sorteia quanto pega
      const ch0 = chao > 0 ? chao * (0.35 + 1.2 * hash(x * 7 + 3, y * 13 + 1)) : 0
      const nv = nevoa > 0.01 ? nevoa * 1.7 * Math.max(0, hash(x + 11, y * 3 + 5) - 0.35) : 0
      if (ch0 > 0) {
        const w = tr * ch0
        r += w * ((OLIVA_ESC >> 16) & 255)
        g += w * ((OLIVA_ESC >> 8) & 255)
        b += w * (OLIVA_ESC & 255)
        if (w > pm) {
          pm = w
          mat = GRAMA
        }
        tr *= 1 - ch0
      }
      if (nv > 0.005) {
        const w = tr * nv
        r += w * ((NEVOA >> 16) & 255)
        g += w * ((NEVOA >> 8) & 255)
        b += w * (NEVOA & 255)
        if (w > pm) mat = LUZ
        tr *= 1 - nv
      }
      const cob = 1 - tr
      if (cob < 0.05) {
        ch[i] = ' '
        cor[i] = 0
        continue
      }
      const ar = r / cob, ag = g / cob, ab = b / cob
      const br = Math.max(ar, ag, ab, 1) / 255
      const l = Math.pow(cob, 0.7) * (0.35 + 0.65 * br)
      let c: string
      if (mat === GRAMA) {
        // a textura da grama anda com o mundo: sorteada pela posição no chão
        let h: number
        if (noChao) {
          const X = ((x + 0.5 - v.W / 2) * Zg) / v.F
          h = hash(Math.floor(X * 9 + Math.sin(t * 1.3 + Zg * 0.7) * 0.8), Math.floor((Zg + rolagem) * 5))
        } else h = hash(x, y)
        if (l < 0.06) c = ' '
        else {
          const faixa = GRAMA_N[Math.min(3, Math.floor(l * 4.2))]!
          c = faixa[Math.floor(h * faixa.length)]!
        }
      } else if (mat === BIT || mat >= DIGITO) {
        // pouca luz: pontinhos; o resto: o algarismo da gaussiana, ou 0 e 1 trocando algumas vezes por segundo
        if (l < 0.1) c = ' '
        else if (l < 0.24) c = '.'
        else if (l < 0.36) c = ':'
        else if (mat === BIT) c = hash(x * 5 + 1, y * 11 + Math.floor(t * 5 + hash(x, y))) < 0.5 ? '0' : '1'
        else c = String(mat - DIGITO)
      } else {
        const rampa = RAMPAS[mat] || RAMPAS[LUZ]!
        c = rampa[Math.min(rampa.length - 1, Math.floor(l * rampa.length))]!
      }
      ch[i] = c
      if (c === ' ') {
        cor[i] = 0
        continue
      }
      // o brilho fica por conta do caractere; a cor varia pouco (menos trechos de texto)
      // nos sprites a cor quase não muda: um contorno escuro continua escuro
      const k = mat === SPRITE ? Math.min(1.35, (0.68 + 0.4 * l) / br) : (0.68 + 0.4 * l) / br
      cor[i] = (Math.min(255, ar * k) << 16) | (Math.min(255, ag * k) << 8) | Math.min(255, ab * k)
    }
  }

  return { cols, rows, ch, cor }
}

// ---------- texto por cima: menu, placar e avisos ----------
function escreve(q: Quadro, x: number, y: number, s: string, cor: number) {
  if (y < 0 || y >= q.rows) return
  for (let j = 0; j < s.length; j++) {
    const xx = x + j
    if (xx < 0 || xx >= q.cols) continue
    q.ch[y * q.cols + xx] = s[j]!
    q.cor[y * q.cols + xx] = cor
  }
}
const centro = (q: Quadro, y: number, s: string, cor: number) => escreve(q, Math.floor((q.cols - s.length) / 2), y, s, cor)
const corta = (s: string, n: number) => (s.length <= n ? s : n <= 1 ? s.slice(0, Math.max(0, n)) : s.slice(0, n - 1) + '.')

function limpa(q: Quadro, x: number, y: number, w: number, h: number) {
  for (let yy = y; yy < y + h; yy++) escreve(q, x, yy, ' '.repeat(Math.max(0, w)), 0)
}

function caixa(q: Quadro, x: number, y: number, w: number, h: number, cor: number) {
  limpa(q, x, y, w, h)
  escreve(q, x, y, '+' + '-'.repeat(w - 2) + '+', cor)
  escreve(q, x, y + h - 1, '+' + '-'.repeat(w - 2) + '+', cor)
  for (let yy = y + 1; yy < y + h - 1; yy++) {
    escreve(q, x, yy, '|', cor)
    escreve(q, x + w - 1, yy, '|', cor)
  }
}

function botao(app: App, q: Quadro, x: number, y: number, rot: string, acao: string, cor = AMBAR) {
  const hov = app.hover === acao
  const s = `[ ${rot} ]`
  escreve(q, x, y, s, hov ? BRANCO_Q : cor)
  app.botoes.push({ x, y, w: s.length, h: 1, acao })

  return s.length
}

function situacao(app: App, surface: ClientSurface<Local>): string {
  const e = app.props.estado
  if (e === 'busy') {
    if (surface.isMotionReduced) return 'o sistema pediu menos movimento: o jogo fica parado'
    if (!surface.isWindowFocused) return 'pausado: a janela do Claude está fora de foco'

    return '* Claude trabalhando'
  }
  if (e === 'waiting') return 'o Claude precisa de você: responda no chat'

  return 'pausado: o jogo corre enquanto o Claude trabalha'
}

function desenhaMenu(app: App, q: Quadro, surface: ClientSurface<Local>) {
  const p = app.props
  const { cols, rows } = q
  const largo = cols >= 96
  let y = rows >= 30 ? 2 : 1
  centro(q, y, 'S P A R K   A R C A D E', DOURADO)
  y += 1
  if (rows >= 24) {
    centro(q, y, corta('minijogos de Gaussian splats enquanto o Claude trabalha', cols - 2), DIM)
    y += 1
  }
  y += 1

  let largura = cols - 4
  if (largo) {
    const cw = Math.min(30, Math.floor((cols - 10) / 4))
    const ch = rows >= 30 ? 7 : 6
    largura = cw * 4 + 6
    let x = Math.floor((cols - largura) / 2)
    JOGOS.forEach((j, i) => {
      const acao = 'jogar:' + j.id
      const hov = app.hover === acao
      caixa(q, x, y, cw, ch, hov ? DOURADO : BORDA)
      escreve(q, x + 2, y, ` ${i + 1} ${j.nome.toUpperCase()} `, hov ? BRANCO_Q : AMBAR)
      if (j.novo) escreve(q, x + cw - 8, y, ' NOVO ', VERDE)
      escreve(q, x + 2, y + 1, corta(j.linhas[0], cw - 4), TXT)
      escreve(q, x + 2, y + 2, corta(j.linhas[1], cw - 4), TXT)
      escreve(q, x + 2, y + ch - 3, corta(`recorde ${p.recordes[j.id]}`, cw - 4), DIM)
      const rot = '[ JOGAR ]'
      escreve(q, x + Math.floor((cw - rot.length) / 2), y + ch - 2, rot, hov ? BRANCO_Q : AMBAR)
      app.botoes.push({ x, y, w: cw, h: ch, acao })
      x += cw + 2
    })
    y += ch + 1
  } else {
    JOGOS.forEach((j, i) => {
      const acao = 'jogar:' + j.id
      const hov = app.hover === acao
      caixa(q, 2, y, cols - 4, 3, hov ? DOURADO : BORDA)
      escreve(q, 4, y, ` ${i + 1} ${j.nome.toUpperCase()} `, hov ? BRANCO_Q : AMBAR)
      if (j.novo) escreve(q, cols - 11, y, ' NOVO ', VERDE)
      escreve(q, 4, y + 1, corta(`${j.linhas[0]} ${j.linhas[1]} · recorde ${p.recordes[j.id]}`, cols - 8), TXT)
      app.botoes.push({ x: 2, y, w: cols - 4, h: 3, acao })
      y += 3
    })
    y += 1
  }

  // desafios do dia
  const dx = Math.floor((cols - largura) / 2)
  const dh = p.desafios.length + 3
  caixa(q, dx, y, largura, dh, BORDA)
  escreve(q, dx + 2, y, ' DESAFIOS DE HOJE ', AMBAR)
  p.desafios.forEach((d, i) => {
    const dir = d.feito ? `+${d.premio}` : `${d.progresso}/${d.meta}  +${d.premio}`
    const marca = d.feito ? '[x] ' : '[ ] '
    const espaco = largura - 4 - dir.length - 1
    escreve(q, dx + 2, y + 1 + i, marca + corta(d.texto, espaco - marca.length), d.feito ? VERDE : TXT)
    escreve(q, dx + largura - 2 - dir.length, y + 1 + i, dir, d.feito ? VERDE : DOURADO)
  })
  const todos = p.desafios.length > 0 && p.desafios.every(d => d.feito)
  escreve(
    q,
    dx + 2,
    y + dh - 2,
    corta(todos ? `todos cumpridos hoje: +${p.bonus} faíscas extras` : `cumpra todos: +${p.bonus} faíscas extras`, largura - 4),
    todos ? VERDE : DIM,
  )
  y += dh + 1

  // faíscas e cor da faísca
  limpa(q, 0, y, cols, 1)
  let x = dx
  const fa = `faíscas ${p.faiscas}`
  escreve(q, x, y, fa, DOURADO)
  x += fa.length + 4
  escreve(q, x, y, 'cor da faísca:', DIM)
  x += 15
  const k = CORES[app.cor] ?? CORES[0]!
  if (p.cores > 1) x += botao(app, q, x, y, '<', 'cor:-1', DIM) + 1
  escreve(q, x, y, k.nome, k.b)
  x += k.nome.length + 1
  if (p.cores > 1) x += botao(app, q, x, y, '>', 'cor:+1', DIM) + 1
  if (p.proxima > 0) escreve(q, x + 1, y, corta(`(nova cor com mais ${p.proxima})`, cols - x - 2), DIM)

  // linha de baixo
  limpa(q, 0, rows - 1, cols, 1)
  const st = situacao(app, surface)
  escreve(q, 1, rows - 1, corta(st, cols - 2), app.props.estado === 'busy' ? VERDE : DIM)
  const dica = '1 a 4 joga · C troca a cor'
  if (st.length + dica.length + 4 < cols) escreve(q, cols - dica.length - 1, rows - 1, dica, DIM)
}

function placar(app: App, q: Quadro, surface: ClientSurface<Local>, campos: [string, number][]) {
  const { cols, rows } = q
  limpa(q, 0, 0, cols, 1)
  let x = 1
  x += botao(app, q, x, 0, '< menu', 'menu', DIM) + 2
  for (const [s, cor] of campos) {
    if (x + s.length >= cols - 1) break
    escreve(q, x, 0, s, cor)
    x += s.length + 3
  }
  const st = situacao(app, surface)
  if (x + st.length + 2 < cols) escreve(q, cols - st.length - 1, 0, st, app.props.estado === 'busy' ? VERDE : DIM)
  limpa(q, 0, rows - 1, cols, 1)
  const j = JOGOS.find(g => g.id === app.tela)
  if (j) escreve(q, 1, rows - 1, corta(j.dica + ' · M volta ao menu', cols - 2), DIM)
}

function quadroCentral(app: App, q: Quadro, linhas: [string, number][], botoes: [string, string][]) {
  const largura = Math.min(q.cols - 2, Math.max(30, ...linhas.map(([s]) => s.length + 6)))
  const h = linhas.length + 2 + (botoes.length ? 2 : 0)
  const x = Math.floor((q.cols - largura) / 2)
  const y = Math.max(1, Math.floor((q.rows - h) / 2))
  caixa(q, x, y, largura, h, AMBAR)
  linhas.forEach(([s, cor], i) => {
    const t = corta(s, largura - 4)
    escreve(q, x + Math.floor((largura - t.length) / 2), y + 1 + i, t, cor)
  })
  if (botoes.length) {
    const total = botoes.reduce((n, [r]) => n + r.length + 4, 0) + (botoes.length - 1) * 2
    let bx = x + Math.floor((largura - total) / 2)
    for (const [rot, acao] of botoes) bx += botao(app, q, bx, y + h - 2, rot, acao) + 2
  }
}

function pausa(app: App, surface: ClientSurface<Local>): [string, string] | null {
  const e = app.props.estado
  if (e === 'waiting') return ['O Claude precisa de você', 'responda no chat: o jogo volta quando ele voltar a trabalhar']
  if (e === 'idle') return ['Pausado', 'o jogo corre enquanto o Claude trabalha: mande um pedido']
  if (surface.isMotionReduced) return ['Movimento reduzido', 'o sistema pediu menos animação, então o jogo fica parado']
  if (!surface.isWindowFocused) return ['Pausado', 'clique na janela do Claude para continuar']

  return null
}

// os números que sobem, em texto; no fim da vida vão apagando
function desenhaNumeros(app: App, q: Quadro) {
  const v = app.vista
  for (const n of app.numeros) {
    const x = Math.round(v.W / 2 + (v.F * n.X) / n.Z - n.s.length / 2) - 1
    const y = Math.floor((v.H / 2 - (v.F * n.Y) / n.Z) / ASP)
    if (y < 1 || y > q.rows - 2) continue
    escreve(q, x, y, ` ${n.s} `, mistura(n.cor, 0x0b0907, n.vida < 0.4 ? 0.75 * (1 - n.vida / 0.4) : 0))
  }
}

function desenhaJogo(app: App, q: Quadro, surface: ClientSurface<Local>) {
  desenhaNumeros(app, q)
  const p = app.props
  const k = CORES[app.cor] ?? CORES[0]!
  let fim: [string, number][] | null = null
  if (app.tela === 'enxame' && app.e) {
    const s = app.e
    placar(app, q, surface, [
      ['ENXAME', k.b],
      [`${s.pontos} pts`, DOURADO],
      [`onda ${s.onda}`, TXT],
      [`vidas ${'o'.repeat(Math.max(0, s.vidas))}${'-'.repeat(Math.max(0, 3 - s.vidas))}`, VERMELHO],
      [`poder ${s.poder}/4`, AMBAR],
      [`recorde ${Math.max(p.recordes.enxame, s.pontos)}`, DIM],
    ])
    const c = s.chefe
    if (c && c.entra >= 1) {
      // a vida do chefe em bits: 1 aceso, 0 apagado
      const n = Math.max(8, Math.min(40, q.cols - 38))
      const cheio = Math.max(0, Math.min(n, Math.ceil((n * c.vida) / c.max)))
      const barra = `REI BESOURO [${'1'.repeat(cheio)}${'0'.repeat(n - cheio)}] ${c.vida}/${c.max}`
      const bx = Math.floor((q.cols - barra.length) / 2)
      escreve(q, bx, 1, barra, VERMELHO)
      escreve(q, bx + 13 + cheio, 1, '0'.repeat(n - cheio), BORDA)
    }
    if (s.pausaOnda > 0 && !s.fim) {
      const chefe = s.onda % 5 === 0
      const y = Math.floor(q.rows * 0.42)
      centro(q, y, chefe ? '-=  O REI BESOURO CHEGOU  =-' : `-=  O N D A   ${s.onda}  =-`, DOURADO)
      centro(
        q,
        y + 2,
        corta(chefe ? 'ele solta erros em leque e chama escolta: desvie e atire' : s.onda === 1 ? 'mova a nave com o mouse ou as setas: o tiro é automático' : 'o enxame voltou, mais rápido', q.cols - 2),
        DIM,
      )
    }
    if (s.fim) {
      fim = [
        ['A NAVE CAIU', TXT],
        [`${s.pontos} pontos · onda ${s.onda} · ${s.abates} bugs derrubados`, DOURADO],
        [s.pontos > p.recordes.enxame && s.pontos > 0 ? 'novo recorde!' : `recorde ${p.recordes.enxame}`, s.pontos > p.recordes.enxame ? VERDE : DIM],
      ]
    }
  } else if (app.tela === 'faisca' && app.f) {
    const s = app.f
    const melhor = Math.max(p.recordes.faisca, s.pontos)
    placar(app, q, surface, [
      ['FAÍSCA', k.b],
      [`${s.pontos} pts`, DOURADO],
      [`x${s.combo}`, AMBAR],
      [`vidas ${'o'.repeat(Math.max(0, s.vidas))}${'-'.repeat(Math.max(0, 3 - s.vidas))}`, VERMELHO],
      [`recorde ${melhor}`, DIM],
    ])
    if (s.fim) {
      fim = [
        ['FIM DE JOGO', TXT],
        [`${s.pontos} pontos · ${s.ideias} ideias · combo máximo x${s.comboMax}`, DOURADO],
        [s.pontos > p.recordes.faisca && s.pontos > 0 ? 'novo recorde!' : `recorde ${p.recordes.faisca}`, s.pontos > p.recordes.faisca ? VERDE : DIM],
      ]
    }
  } else if (app.tela === 'bugs' && app.b) {
    const s = app.b
    placar(app, q, surface, [
      ['CAÇA-BUGS', k.b],
      [`tempo ${Math.max(0, Math.ceil(s.duracao - s.t))}s`, TXT],
      [`${s.pontos} pts`, DOURADO],
      [`x${s.combo}`, AMBAR],
      [`bugs ${s.bugs}`, VERMELHO],
      [`recorde ${Math.max(p.recordes.bugs, s.pontos)}`, DIM],
    ])
    if (s.fim) {
      fim = [
        ['ACABOU O TEMPO', TXT],
        [`${s.pontos} pontos · ${s.bugs} bugs esmagados${s.errosIdeia ? ` · ${s.errosIdeia} ideias clicadas` : ''}`, DOURADO],
        [s.pontos > p.recordes.bugs && s.pontos > 0 ? 'novo recorde!' : `recorde ${p.recordes.bugs}`, s.pontos > p.recordes.bugs ? VERDE : DIM],
      ]
    }
  } else if (app.tela === 'constelacao' && app.c) {
    const s = app.c
    placar(app, q, surface, [
      ['CONSTELAÇÃO', k.b],
      [`sequência ${s.seq.length}`, DOURADO],
      [s.fase === 'mostra' ? 'olhe a ordem...' : s.fase === 'vez' ? `sua vez: ${s.pos}/${s.seq.length}` : s.fase === 'acertou' ? 'certo!' : 'errou', TXT],
      [`recorde ${Math.max(p.recordes.constelacao, s.nivel)}`, DIM],
    ])
    // números das estrelas, para jogar pelo teclado
    POSICOES.forEach(([fx, fy], i) => {
      escreve(q, Math.round(fx * q.cols) + 3, Math.round(fy * q.rows) + 1, String(i + 1), s.fase === 'vez' ? DIM : BORDA)
    })
    if (s.fim) {
      fim = [
        ['A CONSTELAÇÃO APAGOU', TXT],
        [`sequência de ${s.nivel} estrelas · ${s.acertos} acertos`, DOURADO],
        [s.nivel > p.recordes.constelacao && s.nivel > 0 ? 'novo recorde!' : `recorde ${p.recordes.constelacao}`, s.nivel > p.recordes.constelacao ? VERDE : DIM],
      ]
    }
  }
  if (app.aviso && app.t < app.aviso.ate) centro(q, 2, ` ${app.aviso.texto} `, DOURADO)
  if (fim) {
    quadroCentral(app, q, fim, [
      ['JOGAR DE NOVO', 'denovo'],
      ['MENU', 'menu'],
    ])
    return
  }
  const pa = pausa(app, surface)
  if (pa) quadroCentral(app, q, [[pa[0], TXT], [pa[1], AMBAR]], [['MENU', 'menu']])
}

// ---------- do quadro para a árvore de Text ----------
const hex2 = (n: number) => n.toString(16).padStart(2, '0')

// Cada trecho de texto de uma cor só é um nó da árvore. Células vizinhas de cor parecida (cada canal a
// até `tol` da cor do trecho) entram no mesmo trecho; quando a árvore passa do teto (100 mil caracteres
// serializados), a tolerância sobe. Começa perto da que serviu no quadro anterior.
const TOLERANCIAS = [8, 20, 36, 56, 84, 120, 170]
let tolAntes = 0

function arvore(q: Quadro, surface: ClientSurface<Local>) {
  const { Box, Text } = surface.elements
  for (let n = Math.max(0, tolAntes - 1); n < TOLERANCIAS.length; n++) {
    const tol = TOLERANCIAS[n]!
    const linhas: ReturnType<typeof Text>[] = []
    for (let y = 0; y < q.rows; y++) {
      const trechos: { cor: number; s: string }[] = []
      let atual: { cor: number; s: string } | null = null
      for (let x = 0; x < q.cols; x++) {
        const i = y * q.cols + x
        const c = q.ch[i]!
        if (c === ' ') {
          if (atual) atual.s += c
          else trechos.push((atual = { cor: -1, s: c }))
          continue
        }
        const v = q.cor[i]!
        if (atual) {
          const a = atual.cor
          if (
            a === -1 ||
            (Math.abs(((a >> 16) & 255) - ((v >> 16) & 255)) <= tol &&
              Math.abs(((a >> 8) & 255) - ((v >> 8) & 255)) <= tol &&
              Math.abs((a & 255) - (v & 255)) <= tol)
          ) {
            if (a === -1) atual.cor = v
            atual.s += c
            continue
          }
        }
        trechos.push((atual = { cor: v, s: c }))
      }
      linhas.push(
        Text({
          wrap: 'clip',
          children: trechos.map(t => (t.cor >= 0 ? Text({ color: '#' + hex2((t.cor >> 16) & 255) + hex2((t.cor >> 8) & 255) + hex2(t.cor & 255), children: [t.s] }) : t.s)),
        }),
      )
    }
    const arv = Box({ flexDirection: 'column', children: linhas })
    // o teto é contado na árvore serializada: mede de verdade, com folga
    if (n === TOLERANCIAS.length - 1 || JSON.stringify(arv).length < 88000) {
      tolAntes = n

      return arv
    }
  }

  return Box({ children: [] })
}

// ---------- o app ----------
function lerProps(v: unknown): Props {
  const o = (v ?? {}) as Partial<Props>
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.floor(x) : 0)
  const r = (o.recordes ?? {}) as Partial<Props['recordes']>
  const estado = o.estado === 'busy' || o.estado === 'waiting' ? o.estado : 'idle'

  return {
    estado,
    recordes: { enxame: n(r.enxame), faisca: n(r.faisca), bugs: n(r.bugs), constelacao: n(r.constelacao) },
    faiscas: n(o.faiscas),
    cor: Math.min(n(o.cor), CORES.length - 1),
    cores: Math.max(1, Math.min(CORES.length, n(o.cores))),
    proxima: n(o.proxima),
    bonus: n(o.bonus),
    desafios: Array.isArray(o.desafios)
      ? o.desafios.slice(0, 4).map(d => ({
          texto: String(d?.texto ?? ''),
          progresso: n(d?.progresso),
          meta: n(d?.meta),
          feito: d?.feito === true,
          premio: n(d?.premio),
        }))
      : [],
  }
}

function novoApp(p: Props, semente: number): App {
  const app: App = {
    tela: 'menu',
    props: p,
    t: 0,
    semente: semente >>> 0 || 1,
    mundo: { tufos: [], estrelas: [], brasas: [], rolagem: 0 },
    numeros: [],
    e: null,
    f: null,
    b: null,
    c: null,
    vista: vistaDe(80, 24),
    botoes: [],
    hover: null,
    aviso: null,
    feitos: null,
    cor: p.cor,
    enviado: false,
  }
  app.mundo = novoMundo(app)

  return app
}

function comeca(app: App, jogo: JogoId) {
  app.tela = jogo
  app.aviso = null
  app.numeros = []
  app.e = jogo === 'enxame' ? novoEnxame() : null
  app.f = jogo === 'faisca' ? novaFaisca() : null
  app.b = jogo === 'bugs' ? novosBugs() : null
  app.c = jogo === 'constelacao' ? novaConst(app) : null
}

const acabou = (app: App) => (app.tela === 'enxame' ? !!app.e?.fim : app.tela === 'faisca' ? !!app.f?.fim : app.tela === 'bugs' ? !!app.b?.fim : app.tela === 'constelacao' ? !!app.c?.fim : false)

function trocaCor(app: App, d: number, post: (x: JsonValue) => void) {
  const n = Math.max(1, app.props.cores)
  app.cor = (((app.cor + d) % n) + n) % n
  post({ tipo: 'cor', cor: app.cor })
}

function acao(app: App, a: string, post: (x: JsonValue) => void) {
  if (a.startsWith('jogar:')) comeca(app, a.slice(6) as JogoId)
  else if (a === 'menu') {
    app.tela = 'menu'
    app.e = null
    app.f = app.b = app.c = null
  } else if (a === 'denovo' && app.tela !== 'menu') comeca(app, app.tela)
  else if (a === 'cor:-1') trocaCor(app, -1, post)
  else if (a === 'cor:+1') trocaCor(app, 1, post)
}

const botaoEm = (app: App, x: number, y: number) =>
  app.botoes.find(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) ?? null

const iniciados = new WeakSet<object>()

const Jogo: ClientModule<Props, Local> = (props, surface: ClientSurface<Local>) => {
  const p = lerProps(props)
  const local = surface.state ?? { app: novoApp(p, Date.now()), n: 0 }
  const app = local.app
  if (app.props.cor !== p.cor) app.cor = p.cor
  app.props = p
  app.cor = Math.min(app.cor, Math.max(0, p.cores - 1))

  // um desafio cumprido desde a última vez: avisa por cima do jogo
  const feitos = p.desafios.filter(d => d.feito).length
  if (app.feitos !== null && feitos > app.feitos) {
    const ganho = p.desafios.filter(d => d.feito).reduce((n, d) => n + d.premio, 0)
    app.aviso = { texto: `desafio cumprido! ${feitos}/${p.desafios.length} hoje (+${ganho} faíscas no dia)`, ate: app.t + 4 }
  }
  app.feitos = feitos

  if (!iniciados.has(surface)) {
    iniciados.add(surface)
    const atual = () => (surface.state ?? local).app
    const redesenha = () => {
      const s = surface.state ?? local
      surface.setState({ app: s.app, n: s.n + 1 })
    }
    const post = (d: JsonValue) => surface.post(d)
    surface.every(DT_MS, () => {
      const a = atual()
      // corre só com o Claude trabalhando, a janela em foco e sem pedido de menos movimento
      const corre = a.props.estado === 'busy' && surface.isWindowFocused && !surface.isMotionReduced
      if (!corre || acabou(a)) return
      a.t += DT
      if (a.tela === 'enxame' && a.e) passoEnxame(a, a.e, post)
      else if (a.tela === 'faisca' && a.f) passoFaisca(a, a.f, post)
      else if (a.tela === 'bugs' && a.b) passoBugs(a, a.b, post)
      else if (a.tela === 'constelacao' && a.c) passoConst(a, a.c, post)
      else passoMundo(a, 1.2)
      passoNumeros(a)
      redesenha()
    })
    surface.onPointer(e => {
      const a = atual()
      const cx = e.fine?.x ?? e.x + 0.5
      const cy = e.fine?.y ?? e.y + 0.5
      const b = botaoEm(a, Math.floor(cx), Math.floor(cy))
      const hover = b?.acao ?? null
      let muda = hover !== a.hover
      a.hover = hover
      const v = a.vista
      if (a.tela === 'enxame' && a.e && !a.e.fim) a.e.ax = mundoX(v, cx, ZJ)
      if (a.tela === 'faisca' && a.f && !a.f.fim) {
        a.f.ax = Math.max(-XR(v), Math.min(XR(v), mundoX(v, cx, PZ)))
        a.f.ay = Math.max(YMIN, Math.min(YR(v), mundoY(v, cy, PZ)))
      }
      if (a.tela === 'bugs' && a.b) {
        a.b.mx = e.type === 'leave' ? -1 : cx
        a.b.my = cy
      }
      if (e.type === 'down') {
        if (b) acao(a, b.acao, post)
        else if (a.tela === 'bugs' && a.b && !a.b.fim && a.props.estado === 'busy') cliqueBugs(a, a.b, cx, cy)
        else if (a.tela === 'constelacao' && a.c && !a.c.fim && a.props.estado === 'busy') cliqueConst(a, a.c, cx, cy)
        else if (acabou(a)) acao(a, 'denovo', post)
        muda = true
      }
      if (muda) redesenha()
    })
    surface.onKey(e => {
      const a = atual()
      const k = e.key.toLowerCase()
      const d = 0.4
      const v = a.vista
      if (a.tela === 'menu') {
        if (/^[1-4]$/.test(k)) acao(a, 'jogar:' + JOGOS[Number(k) - 1]!.id, post)
        else if (k === 'c' || k === 'right') trocaCor(a, 1, post)
        else if (k === 'left') trocaCor(a, -1, post)
        else return
      } else if (k === 'm' || k === 'backspace') acao(a, 'menu', post)
      else if ((k === ' ' || k === 'space' || k === 'return') && acabou(a)) acao(a, 'denovo', post)
      else if (a.tela === 'enxame' && a.e) {
        const passo = medidas(v).ew * 0.9
        if (k === 'left' || k === 'a') a.e.ax -= passo
        else if (k === 'right' || k === 'd') a.e.ax += passo
        else return
      } else if (a.tela === 'faisca' && a.f) {
        if (k === 'left' || k === 'a') a.f.ax = Math.max(-XR(v), a.f.ax - d)
        else if (k === 'right' || k === 'd') a.f.ax = Math.min(XR(v), a.f.ax + d)
        else if (k === 'up' || k === 'w') a.f.ay = Math.min(YR(v), a.f.ay + d)
        else if (k === 'down' || k === 's') a.f.ay = Math.max(YMIN, a.f.ay - d)
        else return
      } else if (a.tela === 'constelacao' && a.c && /^[1-7]$/.test(k)) {
        if (a.props.estado === 'busy') escolheEstrela(a, a.c, Number(k) - 1)
      } else return
      redesenha()
    })
    surface.setState(local)
  }

  // desenha
  const cols = Math.max(30, Math.min(220, surface.columns || 80))
  const rows = Math.max(14, Math.min(80, surface.rows || 24))
  if (app.vista.cols !== cols || app.vista.rows !== rows) app.vista = vistaDe(cols, rows)
  const v = app.vista
  const out: G2[] = []
  if (app.tela === 'enxame' && app.e) cenaEnxame(out, v, app, app.e)
  else desenhaMundo(out, v, app)
  if (app.tela === 'faisca' && app.f) cenaFaisca(out, v, app, app.f)
  else if (app.tela === 'bugs' && app.b) cenaBugs(out, v, app, app.b)
  else if (app.tela === 'constelacao' && app.c) cenaConst(out, v, app, app.c)
  else if (app.tela === 'menu') {
    // a faísca do logo, nos dois lados do título
    const y = rows >= 30 ? 2 : 1
    for (const lado of [-1, 1]) {
      const Z = 4
      const cx = cols / 2 + lado * 21
      modelo(out, v, MODELOS_FAISCA[app.cor] ?? MODELOS_FAISCA[0]!, mundoX(v, cx, Z), mundoY(v, y + 0.5, Z), Z, app.t * 1.2 * lado, 0.32, 1)
    }
  }
  out.sort((a, b) => b.z - a.z) // de trás para a frente
  const q = rasteriza(out, v, app.mundo.rolagem, app.t, app.tela !== 'enxame')
  // flash vermelho quando bate num bug ou clica numa ideia
  const flash = app.tela === 'enxame' ? app.e?.flash ?? 0 : app.tela === 'faisca' ? app.f?.flash ?? 0 : app.tela === 'bugs' ? app.b?.flash ?? 0 : 0
  if (flash > 0) {
    for (let i = 0; i < q.cor.length; i++) {
      const c = q.cor[i]!
      const r = Math.min(255, ((c >> 16) & 255) + 120 * flash)
      q.cor[i] = (r << 16) | (c & 0xffff)
    }
  }
  app.botoes = []
  if (app.tela === 'menu') desenhaMenu(app, q, surface)
  else desenhaJogo(app, q, surface)

  return arvore(q, surface)
}

export default Jogo
