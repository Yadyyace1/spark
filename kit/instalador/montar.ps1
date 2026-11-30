# Monta o Spark para Windows.
#
# Sempre: compila o "Spark para Windows.exe" (com o ícone da faísca) na raiz do repositório, ao lado da pasta "kit",
# e atualiza o catálogo da raiz (.claude-plugin/marketplace.json), que aponta para os plugins dentro de "kit".
# Com -Pacote: monta também a pasta de entrega (Spark para Windows.exe + kit + LEIA-ME + pacotes offline do Git, Node.js e uv).
#
# Uso (PowerShell, na raiz do repositório):
#   powershell -ExecutionPolicy Bypass -File kit\instalador\montar.ps1
#   powershell -ExecutionPolicy Bypass -File kit\instalador\montar.ps1 -Pacote [-Saida "D:\HD\Spark - Instalador"]
param([switch]$Pacote, [string]$Saida)

$ErrorActionPreference = "Stop"
$kit = Split-Path $PSScriptRoot -Parent          # ...\kit
$raiz = Split-Path $kit -Parent                  # raiz do repositório
if (-not $Saida) { $Saida = Join-Path (Split-Path $raiz -Parent) "Spark - Instalador" }

# 1. Spark para Windows.exe na raiz
$csc = Join-Path $env:WINDIR "Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) { throw "Não achei o compilador C# do Windows em $csc" }
$exe = Join-Path $raiz "Spark para Windows.exe"
$icone = Join-Path $PSScriptRoot "icone.ico"
$png = Join-Path $PSScriptRoot "icone.png"
$argsCsc = @("/nologo", "/target:winexe", "/optimize+", "/out:$exe", "/r:System.Windows.Forms.dll", "/r:System.Drawing.dll")
if (Test-Path $icone) { $argsCsc += "/win32icon:$icone", "/resource:$icone,Spark.icone.ico" }
if (Test-Path $png) { $argsCsc += "/resource:$png,Spark.icone.png" }
$argsCsc += (Join-Path $PSScriptRoot "Instalador.cs")
& $csc @argsCsc
if ($LASTEXITCODE -ne 0) { throw "A compilação falhou." }
Write-Host "Spark para Windows.exe: $exe"

# 2. Catálogo da raiz: o mesmo de kit\.claude-plugin, com os caminhos apontando para dentro de "kit".
#    É ele que faz funcionar o "claude plugin marketplace add Yadyyace1/spark".
& node (Join-Path $PSScriptRoot "sincronizar-catalogo.mjs")
if ($LASTEXITCODE -ne 0) { throw "Não consegui atualizar o catálogo da raiz." }

if (-not $Pacote) { return }

# 3. Pasta de entrega: Spark para Windows.exe + kit (sem .git, node_modules e fontes do instalador) + LEIA-ME + pacotes.
New-Item -ItemType Directory -Force -Path $Saida | Out-Null
Copy-Item $exe $Saida -Force
robocopy $kit (Join-Path $Saida "kit") /MIR /XD .git node_modules instalador .cache-traducao /XF *.log /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "A cópia do kit falhou (robocopy $LASTEXITCODE)." }
Copy-Item (Join-Path $PSScriptRoot "LEIA-ME.txt") $Saida -Force
# Instaladores do Git, Node.js e uv (baixar-pacotes.ps1), se existirem: o Spark para Windows.exe usa estes antes do winget.
$pacotes = Join-Path $PSScriptRoot "pacotes"
if (Test-Path $pacotes) { robocopy $pacotes (Join-Path $Saida "pacotes") /MIR /NFL /NDL /NJH /NJS /NP | Out-Null }

Write-Host "Pacote pronto: $Saida"
Get-ChildItem $Saida | Select-Object Name, Length
