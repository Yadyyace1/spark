# /// script
# dependencies = ["pillow", "resvg-py"]
# ///
"""Ícones do Claude que o Spark oferece (Aparência do assistente, aba Visual do painel, /icone).

Tudo é vetor: cada ícone é uma função que devolve o miolo de um SVG de 1024, e o .ico sai com um
desenho próprio para os tamanhos pequenos (a barra de tarefas usa a entrada de 48 e reduz), com menos
detalhe e o símbolo maior.

uv run gerar_icones.py            grava ../<id>.ico, ../icones.json e as listas que o boost-temas, o painel e o assistente usam
                                  (as opções de "icone" no plugin.json são conferidas: ícone novo entra lá à mão)
uv run gerar_icones.py --folha X  também grava uma folha de conferência (PNG) na pasta X
"""
import io
import json
import math
import struct
import sys
from pathlib import Path

import resvg_py
from PIL import Image

AQUI = Path(__file__).resolve().parent
ICONES = AQUI.parent
PLUGINS = ICONES.parents[1]
SIMB = json.loads((AQUI / "simbolo.json").read_text(encoding="utf-8"))
V = 1024
RX = 238
TAMANHOS = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256]
CX, CY = SIMB["centro"]


def simbolo(cx, cy, escala, attrs):
    """O símbolo do Claude centrado em (cx, cy). escala 1,656 = o tamanho do ícone original."""
    return f'<path d="{SIMB["caminho"]}" transform="translate({cx:.1f} {cy:.1f}) scale({escala:.4f}) translate({-CX:.2f} {-CY:.2f})" {attrs}/>'


def faisca(cx, cy, r, attrs=""):
    """A estrela de quatro pontas do logo do Spark."""
    k = r * 0.14
    return (f'<path d="M{cx} {cy - r}Q{cx + k:.1f} {cy - k:.1f} {cx + r} {cy}Q{cx + k:.1f} {cy + k:.1f} {cx} {cy + r}'
            f'Q{cx - k:.1f} {cy + k:.1f} {cx - r} {cy}Q{cx - k:.1f} {cy - k:.1f} {cx} {cy - r}Z" {attrs}/>')


def grad(i, *cores, x2=0, y2=1):
    n = len(cores) - 1
    paradas = "".join(f'<stop offset="{(c[0] if isinstance(c, tuple) else k / n):.3g}" stop-color="{c[1] if isinstance(c, tuple) else c}"/>'
                      for k, c in enumerate(cores))
    return f'<linearGradient id="{i}" x1="0" y1="0" x2="{x2}" y2="{y2}">{paradas}</linearGradient>'


FUNDO = f'<rect width="{V}" height="{V}" fill="url(#f)"/>'


def spark(p):
    defs = grad("f", "#332C22", "#141311") + grad("s", "#FFD77E", "#E0952A")
    if p:
        return defs, FUNDO + simbolo(474, 552, 1.56, 'fill="url(#s)"') + faisca(826, 206, 178, 'fill="#FFE3A0"')
    return defs, FUNDO + simbolo(482, 548, 1.46, 'fill="url(#s)"') + faisca(820, 214, 128, 'fill="#FFE3A0"')


def ambar(p):
    defs = grad("f", "#FFCB66", (0.55, "#E79A2B"), "#C06F16")
    return defs, FUNDO + simbolo(512, 512, 1.78 if p else 1.66, 'fill="#2B1B0B"')


def synthwave(p):
    defs = grad("f", "#150A2B", (0.62, "#4B1566"), "#A02A86") + grad("s", "#FFE066", (0.5, "#FF8A5B"), "#FF3FB4")
    # o sol retrô com fendas embaixo, e o símbolo recortado nele
    cy, r, chao = (470, 400, 850) if p else (446, 352, 790)
    fendas = [(690, 34), (772, 44)] if p else [(610, 14), (658, 20), (710, 27)]
    masc = "".join(f'<rect x="0" y="{y}" width="{V}" height="{h}" fill="#000"/>' for y, h in fendas)
    defs += f'<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="{V}" height="{V}"><rect width="{V}" height="{chao}" fill="#fff"/>{masc}</mask>'
    sol = f'<g mask="url(#m)"><circle cx="512" cy="{cy}" r="{r}" fill="url(#s)"/></g>' + simbolo(512, cy - (6 if p else 14), 1.46 if p else 1.16, 'fill="#2B0E47"')
    grade = f'<rect y="{chao}" width="{V}" height="{V - chao}" fill="#150A2B"/><rect y="{chao - 5}" width="{V}" height="{16 if p else 9}" fill="#FF5AC8"/>'
    if not p:
        linhas = "".join(f'<path d="M{512 + k * 62} {chao}L{512 + k * 236} {V}"/>' for k in range(-8, 9))
        linhas += "".join(f'<path d="M0 {y}H{V}"/>' for y in (826, 872, 936))
        grade += f'<g stroke="#C24BFF" stroke-width="6" opacity=".75">{linhas}</g>'
    return defs, FUNDO + sol + grade


def floresta(p):
    defs = grad("f", "#2F7A4E", "#0D2E1D") + grad("s", "#D6F5A0", "#7CCB74")
    # o símbolo é a copa de uma árvore no alto do morro
    if p:
        return defs, (FUNDO + simbolo(520, 430, 1.62, 'fill="url(#s)"') + '<path d="M470 600H546L572 980H444Z" fill="#C98F55"/>'
                      + '<path d="M-20 1040V900C220 800 790 800 1044 900V1040Z" fill="#08170F"/>')
    pinho = lambda x, y, h: f'<path d="M{x} {y - h}L{x + h * .3:.0f} {y}H{x - h * .3:.0f}Z"/>'
    mata = '<g fill="#14462C">' + "".join(pinho(x, 880, h) for x, h in ((60, 230), (168, 300), (286, 200), (742, 210), (858, 310), (974, 240))) + "</g>"
    return defs, (FUNDO + mata + simbolo(524, 420, 1.46, 'fill="url(#s)"')
                  + '<path d="M498 560C500 552 518 552 520 560C522 700 536 790 584 880H434C482 790 496 700 498 560Z" fill="#B97F48"/>'
                  + '<path d="M-20 1040V880C220 790 790 790 1044 880V1040Z" fill="#08170F"/>')


def oceano(p):
    defs = grad("f", "#0E3A66", (0.6, "#2B8FD6"), "#7FD0F2") + grad("s", "#FFFFFF", "#FFE9B8")
    onda = lambda y, a, cor, f=0: (f'<path d="M-20 {y}C{120 + f} {y - a} {236 + f} {y - a} {342 + f} {y}S{580 + f} {y + a} {690 + f} {y}S{920 + f} {y - a} 1060 {y}V1040H-20Z" fill="{cor}"/>')
    if p:
        return defs, FUNDO + simbolo(512, 458, 1.74, 'fill="url(#s)"') + onda(716, 74, "#12588F") + onda(858, 66, "#0A2F55", -120)
    return defs, (FUNDO + simbolo(512, 462, 1.56, 'fill="url(#s)"')
                  + onda(672, 62, "#1F78B8", 40) + onda(766, 58, "#12588F", -110) + onda(868, 50, "#0A2F55", 20))


def caderno(p):
    defs = grad("f", "#FBF4E4", "#EBDDC0")
    if p:
        return defs, FUNDO + '<rect x="128" width="34" height="1024" fill="#D9695C"/>' + simbolo(560, 512, 1.70, 'fill="#2A5590"')
    linhas = "".join(f'<rect y="{y}" width="{V}" height="7" fill="#A9C3DC" opacity=".8"/>' for y in range(168, 1000, 98))
    dobra = ('<path d="M786 1024L1024 786V1024Z" fill="#D8C6A2"/><path d="M786 1024L1024 786L838 800Q790 806 790 850Z" fill="#FFFAEF"/>')
    return defs, FUNDO + linhas + '<rect x="142" width="11" height="1024" fill="#D9695C"/>' + simbolo(548, 486, 1.48, 'fill="#2A5590"') + dobra


def grafite(p):
    defs = grad("f", "#3A3B3F", "#161618") + grad("s", "#FFFFFF", "#B9BCC4")
    return defs, FUNDO + simbolo(512, 512, 1.78 if p else 1.64, 'fill="url(#s)"')


def royal(p):
    defs = grad("f", "#3F63EE", "#2340B4")
    e, t = (1.60, 44) if p else (1.54, 30)
    # traço de cartum: contorno preto grosso e uma sombra chapada embaixo
    sombra = "" if p else simbolo(512, 536, e, f'fill="#000" stroke="#000" stroke-width="{t}" stroke-linejoin="round"')
    return defs, FUNDO + sombra + simbolo(512, 508, e, f'fill="#000" stroke="#000" stroke-width="{t}" stroke-linejoin="round"') + simbolo(512, 508, e, 'fill="#FFD9B8"')


def aurora(p):
    defs = grad("f", "#050B1C", "#0B2A3A")
    for i, c, o in (("a", "#35F0AE", 1), ("b", "#9A6BFF", .9), ("c", "#37C9E8", .9)):
        defs += f'<linearGradient id="{i}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="{c}" stop-opacity="{o}"/><stop offset=".35" stop-color="{c}" stop-opacity="{o * .45:.2f}"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></linearGradient>'
    # cortinas de luz: a beira de baixo é uma onda acesa, e a luz some subindo
    luz = ('<path d="M-20 430C150 330 300 560 520 430S880 300 1044 420V-60H-20Z" fill="url(#b)"/>'
           '<path d="M-20 560C120 690 320 500 500 610S840 720 1044 540V120H-20Z" fill="url(#c)" opacity=".8"/>'
           '<path d="M-20 730C200 600 330 800 560 690S900 620 1044 740V260H-20Z" fill="url(#a)"/>')
    monte = '<path d="M-20 1040V836L150 742L300 846L470 730L640 852L800 756L1044 874V1040Z" fill="#030912"/>'
    return defs, FUNDO + luz + monte + simbolo(512, 490 if p else 470, 1.70 if p else 1.46, 'fill="#FFFFFF"')


def noite(p):
    defs = grad("f", "#0A0E2A", "#2C2F80") + grad("s", "#FFFFFF", "#C9CCFF")
    if p:
        return defs, FUNDO + faisca(856, 168, 118, 'fill="#FFE9A8"') + simbolo(490, 540, 1.62, 'fill="url(#s)"')
    ceu = "".join(faisca(x, y, r, f'fill="{c}"') for x, y, r, c in
                  ((850, 178, 88, "#FFE9A8"), (172, 196, 52, "#C9CCFF"), (900, 812, 56, "#C9CCFF"), (150, 856, 36, "#FFE9A8"), (604, 104, 28, "#C9CCFF")))
    ceu += "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#C9CCFF" opacity=".8"/>' for x, y, r in
                   ((330, 112, 8), (92, 470, 9), (940, 480, 9), (700, 930, 8), (404, 936, 10), (240, 330, 6), (806, 336, 7)))
    return defs, FUNDO + ceu + simbolo(512, 520, 1.40, 'fill="url(#s)"')


def pixel(p):
    """Pixel art: o símbolo numa grade de 32 x 32, com três tons e sombra, sem suavizar."""
    n, lado = 32, 32
    alto = render_svg(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {V} {V}">{simbolo(512, 496, 1.70, "fill=" + chr(34) + "#fff" + chr(34))}</svg>', 256).getchannel("A").resize((n, n), Image.BOX)
    cheio = {(x, y) for y in range(n) for x in range(n) if alto.getpixel((x, y)) > 118}
    cor = lambda x, y: "#FFC9A3" if (x, y - 1) not in cheio else "#C05A36" if (x, y + 1) not in cheio else "#EE8A60"
    q = lambda x, y, c: f'<rect x="{x * lado}" y="{y * lado}" width="{lado + .5}" height="{lado + .5}" fill="{c}"/>'
    s = f'<rect width="{V}" height="{V}" fill="#2F2760"/>'
    s += "".join(q(x, y, "#3B3278") for y in range(n) for x in range(n) if (x + y) % 2 == 0 and y > 21)
    s += "".join(q(x, y + 1, "#171232") for x, y in sorted(cheio) if (x, y + 1) not in cheio)
    return "", f'<g shape-rendering="crispEdges">{s}{"".join(q(x, y, cor(x, y)) for x, y in sorted(cheio))}</g>'


def rubro_negro(p):
    k = 6 if p else 8
    h = V / k
    s = "".join(f'<rect y="{i * h:.1f}" width="{V}" height="{h + 1:.1f}" fill="{"#C8201C" if i % 2 == 0 else "#111111"}"/>' for i in range(k))
    return "", s + simbolo(512, 512, 1.76 if p else 1.62, 'fill="#FFFFFF"')


def brasil(p):
    defs = grad("f", "#12A150", "#007A3A") + grad("s", "#FFE34D", "#F7C600")
    los = '<path d="M512 {a}L{b} 512L512 {c}L{d} 512Z" fill="url(#s)" stroke="url(#s)" stroke-width="40" stroke-linejoin="round"/>'
    los = los.format(a=96, c=928, b=964, d=60) if p else los.format(a=142, c=882, b=930, d=94)
    return defs, FUNDO + los + f'<circle cx="512" cy="512" r="{282 if p else 250}" fill="#12307E"/>' + simbolo(512, 512, 1.12 if p else 0.94, 'fill="#FFFFFF"')


def neon(p):
    defs = grad("f", "#1B1426", "#08060C")
    e = 1.60 if p else 1.48
    # a máscara tira o miolo: sobra só o contorno de fora do símbolo inteiro
    defs += f'<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="{V}" height="{V}"><rect width="{V}" height="{V}" fill="#fff"/>{simbolo(512, 512, e, "fill=" + chr(34) + "#000" + chr(34))}</mask>'
    tubo = lambda larg, cor, op=1: simbolo(512, 512, e, f'fill="{cor}" stroke="{cor}" stroke-width="{larg}" stroke-linejoin="round" opacity="{op}"')
    if p:
        return defs, FUNDO + simbolo(512, 512, e, 'fill="#FF6A3D" opacity=".16"') + f'<g mask="url(#m)">{tubo(52, "#FF9A70")}</g>'
    brilho = tubo(70, "#FF5A2D", .07) + tubo(52, "#FF5A2D", .10) + tubo(36, "#FF5A2D", .16)
    return defs, FUNDO + brilho + simbolo(512, 512, e, 'fill="#1A0F16"') + f'<g mask="url(#m)">{tubo(24, "#FF7A4A")}{tubo(10, "#FFE9DD")}</g>'


def original(p):
    """Só para a galeria do assistente: o ícone de fábrica, desenhado por cima. Não vira .ico."""
    return "", f'<rect width="{V}" height="{V}" fill="#D97757"/>' + simbolo(512, 512, 1.64, 'fill="#FFFFFF"')


# id, nome, descrição, função. Os dez primeiros têm o id do tema que combina com eles.
LISTA = [
    ("spark", "Spark", "O símbolo em âmbar com a faísca do Spark.", spark),
    ("ambar", "Âmbar", "Âmbar quente com o símbolo em madeira escura.", ambar),
    ("synthwave", "Synthwave", "O símbolo no pôr do sol dos anos 80.", synthwave),
    ("floresta", "Floresta", "O símbolo é a copa da árvore.", floresta),
    ("oceano", "Oceano", "O sol entrando no mar.", oceano),
    ("caderno", "Caderno", "Tinta azul numa folha pautada.", caderno),
    ("grafite", "Grafite", "Cinza e branco, bem discreto.", grafite),
    ("royal", "Azul Royal", "Pêssego com contorno de cartum.", royal),
    ("aurora", "Aurora", "Luzes do norte atrás das montanhas.", aurora),
    ("noite", "Noite estrelada", "O símbolo como a maior estrela do céu.", noite),
    ("pixel", "Pixel", "Pixel art, como num jogo antigo.", pixel),
    ("neon", "Neon", "Letreiro aceso no escuro.", neon),
    ("rubro-negro", "Rubro-negro", "Listras vermelhas e pretas.", rubro_negro),
    ("brasil", "Brasil", "Verde, amarelo, azul e branco.", brasil),
]


def montar(ident, f, pequeno):
    defs, corpo = f(pequeno)
    pref = f"{ident}-"  # ids próprios, para vários ícones na mesma página
    for i in ("f", "s", "m", "a", "b", "c"):
        defs = defs.replace(f'id="{i}"', f'id="{pref}{i}"')
        corpo = corpo.replace(f"url(#{i})", f"url(#{pref}{i})")
    canto = (f'<clipPath id="{pref}k"><path d="M192 0H832V32H896V64H960V128H992V192H1024V832H992V896H960V960H896V992H832V1024H192V992H128V960H64V896H32V832H0V192H32V128H64V64H128V32H192Z"/></clipPath>'
             if ident == "pixel" else f'<clipPath id="{pref}k"><rect width="{V}" height="{V}" rx="{RX}"/></clipPath>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {V} {V}"><defs>{canto}{defs}</defs><g clip-path="url(#{pref}k)">{corpo}</g></svg>'


def render_svg(texto, s):
    return Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_string=texto, width=s, height=s)))).convert("RGBA")


def render(ident, f, s):
    if ident == "pixel":  # em 1024 cada pixel da arte é um bloco exato; dali reduz sem deixar emendas
        return render_svg(montar(ident, f, True), 1024).resize((s, s), Image.NEAREST if s % 32 == 0 else Image.LANCZOS)
    return render_svg(montar(ident, f, s <= 48), s)


def ico(imagens):
    blobs = []
    for im in imagens:
        b = io.BytesIO()
        im.save(b, "PNG", optimize=True)
        blobs.append(b.getvalue())
    off, dirs = 6 + 16 * len(imagens), b""
    for im, blob in zip(imagens, blobs):
        w = im.width % 256
        dirs += struct.pack("<BBBBHHII", w, w, 0, 0, 1, 32, len(blob), off)
        off += len(blob)
    return struct.pack("<HHH", 0, 1, len(imagens)) + dirs + b"".join(blobs)


def folha_de_conferencia(pasta):
    pasta.mkdir(parents=True, exist_ok=True)
    col, lado, esp = 5, 300, 36
    linhas = math.ceil(len(LISTA) / col)
    im = Image.new("RGBA", (col * (lado + esp) + esp, linhas * (lado + esp) + esp), "#1b1b1f")
    for k, (i, _, _, f) in enumerate(LISTA):
        im.alpha_composite(render(i, f, 1024).resize((lado, lado), Image.LANCZOS), (esp + (k % col) * (lado + esp), esp + (k // col) * (lado + esp)))
    im.save(pasta / "grandes.png")
    # como aparecem na barra de tarefas (48 reduzido para 36) e em 16, 24, 32, ampliados 4x
    tam = [16, 24, 32, 36]
    im = Image.new("RGBA", (len(LISTA) * 160 + 16, sum(t * 4 + 16 for t in tam) + 16), "#202024")
    for k, (i, _, _, f) in enumerate(LISTA):
        y = 16
        for t in tam:
            p = render(i, f, 48).resize((36, 36), Image.LANCZOS) if t == 36 else render(i, f, t)
            im.alpha_composite(p.resize((t * 4, t * 4), Image.NEAREST), (16 + k * 160, y))
            y += t * 4 + 16
    im.save(pasta / "pequenos.png")


def main():
    if "--folha" in sys.argv:
        folha_de_conferencia(Path(sys.argv[sys.argv.index("--folha") + 1]))
        if "--so-folha" in sys.argv:
            return
    dados = PLUGINS / "boost-onboarding" / "dados"
    (dados / "icones").mkdir(exist_ok=True)
    total = 0
    for i, _, _, f in LISTA:
        b = ico([render(i, f, s) for s in TAMANHOS])
        (ICONES / f"{i}.ico").write_bytes(b)
        total += len(b)
        (dados / "icones" / f"{i}.svg").write_text(montar(i, f, False), encoding="utf-8")
    (dados / "icones" / "original.svg").write_text(montar("original", original, False), encoding="utf-8")
    opcoes = json.loads((ICONES.parent / ".claude-plugin" / "plugin.json").read_text(encoding="utf-8"))["userConfig"]["icone"]["options"]
    assert opcoes == ["original", *(i for i, *_ in LISTA), "meu"], "acerte as opções de icone no plugin.json do boost-temas"
    lista = [dict(id=i, nome=n, descricao=d) for i, n, d, _ in LISTA]
    texto = json.dumps({"icones": lista}, ensure_ascii=False, indent=2) + "\n"
    (ICONES / "icones.json").write_text(texto, encoding="utf-8")
    (dados / "icones.json").write_text(texto, encoding="utf-8")
    nomes = "".join(f"  ['{i}', '{n}'],\n" for i, n, *_ in LISTA)
    (ICONES.parent / "hooks" / "icones.ts").write_text(
        "// Gerado por icones/fonte/gerar_icones.py: não editar à mão.\nexport const ICONES: [id: string, nome: string][] = [\n" + nomes + "]\n", encoding="utf-8")
    # o painel desenha o ícone pequeno: a versão simples basta e é leve
    ts = "// Gerado por boost-temas/icones/fonte/gerar_icones.py: não editar à mão.\nexport const ICONES: [id: string, nome: string, svg: string][] = [\n"
    ts += "".join(f"  [{json.dumps(i)}, {json.dumps(n, ensure_ascii=False)}, {json.dumps(montar(i, f, True), ensure_ascii=False)}],\n" for i, n, _, f in LISTA) + "]\n"
    (PLUGINS / "boost-painel" / "hooks" / "icones.ts").write_text(ts, encoding="utf-8")
    print(f"{len(LISTA)} icones, {total // 1024} KB de .ico, painel {len(ts) // 1024} KB")


if __name__ == "__main__":
    main()
