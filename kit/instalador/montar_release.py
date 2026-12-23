# /// script
# requires-python = ">=3.10"
# ///
"""Monta os zips de uma versão do Spark.

Cada zip tem uma pasta só, "Spark Instalador vX.Y.Z", com o conteúdo da raiz do repositório (LEIA-ME.md,
os instaladores e a pasta kit). Os arquivos saem do último commit (git ls-files), com a permissão de execução
gravada (sem ela o Mac não abre o .command).

Uso (na raiz do repositório):
  uv run kit/instalador/montar_release.py 0.15.0 [saida.zip]     zip completo, para a página de Releases
  uv run kit/instalador/montar_release.py 0.15.0 --site <pasta>  Spark-Windows.zip, Spark-Mac.zip e versao.json,
                                                                  para o botão Baixar do site
"""
import hashlib
import json
import subprocess
import sys
import zipfile
from datetime import date
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
SO_MAC = "Spark para Mac.command"
SO_WIN = "Spark para Windows.exe"


def arquivos() -> list[tuple[str, int]]:
    """Caminho e permissão de cada arquivo versionado (100755 = executável)."""
    linhas = subprocess.run(
        ["git", "-c", "core.quotepath=false", "ls-files", "-s", "-z"],
        cwd=RAIZ, capture_output=True, check=True,
    ).stdout.decode("utf-8").split("\0")
    lista = []
    for linha in linhas:
        if not linha:
            continue
        info_git, caminho = linha.split("\t", 1)
        if caminho.startswith(".claude-plugin/"):
            continue  # o catálogo da raiz só serve para a instalação pelo GitHub
        lista.append((caminho, 0o755 if info_git.startswith("100755") else 0o644))
    return lista


def montar(saida: Path, pasta: str, tirar: set[str]) -> int:
    n = 0
    with zipfile.ZipFile(saida, "w", zipfile.ZIP_DEFLATED) as z:
        for caminho, modo in arquivos():
            if caminho in tirar:
                continue
            # Conteúdo exatamente como está no commit (fim de linha do Mac no .command).
            dados = subprocess.run(["git", "show", f"HEAD:{caminho}"], cwd=RAIZ, capture_output=True, check=True).stdout
            info = zipfile.ZipInfo(f"{pasta}/{caminho}")
            info.create_system = 3  # Unix: o Mac respeita as permissões
            info.external_attr = (0o100000 | modo) << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, dados)
            n += 1
    print(f"{saida} ({saida.stat().st_size / 1048576:.1f} MB, {n} arquivos, pasta '{pasta}')")
    return n


def main() -> None:
    args = sys.argv[1:]
    if not args:
        sys.exit("Uso: uv run kit/instalador/montar_release.py <versão> [saida.zip | --site <pasta>]")
    versao = args[0].lstrip("v")
    pasta = f"Spark Instalador v{versao}"
    if len(args) > 2 and args[1] == "--site":
        destino = Path(args[2])
        destino.mkdir(parents=True, exist_ok=True)
        win, mac = destino / "Spark-Windows.zip", destino / "Spark-Mac.zip"
        montar(win, pasta, {SO_MAC})
        montar(mac, pasta, {SO_WIN})
        mb = lambda p: round(p.stat().st_size / 1048576, 1)
        # O mac.sh do site confere a impressão digital do zip antes de abrir.
        sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
        (destino / "versao.json").write_text(json.dumps(
            {"versao": versao, "data": date.today().isoformat(), "windows_mb": mb(win), "mac_mb": mb(mac),
             "windows_sha256": sha(win), "mac_sha256": sha(mac)}) + "\n")
        return
    saida = Path(args[1]) if len(args) > 1 else RAIZ.parent / f"Spark-Instalador-v{versao}.zip"
    montar(saida, pasta, set())


if __name__ == "__main__":
    main()
