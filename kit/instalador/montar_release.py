# /// script
# requires-python = ">=3.10"
# ///
"""Monta o zip de uma versão do Spark para a página de Releases do GitHub.

O zip tem uma pasta só, "Spark Instalador vX.Y.Z", com o mesmo conteúdo da raiz do repositório:
LEIA-ME.md, "Spark para Windows.exe", "Spark para Mac.command" e a pasta kit. Os arquivos saem do
último commit (git ls-files), com a permissão de execução gravada (sem ela o Mac não abre o .command).

Uso (na raiz do repositório): uv run kit/instalador/montar_release.py 0.15.0 [saida.zip]
"""
import subprocess
import sys
import zipfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit("Uso: uv run kit/instalador/montar_release.py <versão> [saida.zip]")
    versao = sys.argv[1].lstrip("v")
    pasta = f"Spark Instalador v{versao}"
    saida = Path(sys.argv[2]) if len(sys.argv) > 2 else RAIZ.parent / f"Spark-Instalador-v{versao}.zip"

    # Modo e caminho de cada arquivo versionado (100755 = executável).
    linhas = subprocess.run(
        ["git", "-c", "core.quotepath=false", "ls-files", "-s", "-z"],
        cwd=RAIZ, capture_output=True, check=True,
    ).stdout.decode("utf-8").split("\0")
    n = 0
    with zipfile.ZipFile(saida, "w", zipfile.ZIP_DEFLATED) as z:
        for linha in linhas:
            if not linha:
                continue
            info_git, caminho = linha.split("\t", 1)
            if caminho.startswith(".claude-plugin/"):
                continue  # o catálogo da raiz só serve para a instalação pelo GitHub
            modo = 0o755 if info_git.startswith("100755") else 0o644
            # Conteúdo exatamente como está no commit (fim de linha do Mac no .command).
            dados = subprocess.run(["git", "show", f"HEAD:{caminho}"], cwd=RAIZ, capture_output=True, check=True).stdout
            info = zipfile.ZipInfo(f"{pasta}/{caminho}")
            info.create_system = 3  # Unix: o Mac respeita as permissões
            info.external_attr = (0o100000 | modo) << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(info, dados)
            n += 1
    print(f"{saida} ({saida.stat().st_size / 1048576:.1f} MB, {n} arquivos, pasta '{pasta}')")


if __name__ == "__main__":
    main()
