# Instala o Spark no Windows por um comando, sem o aviso "O Windows protegeu o computador".
#
# Uso (PowerShell):  irm https://raw.githubusercontent.com/Yadyyace1/spark/main/kit/instalador/instalar-windows.ps1 | iex
#
# O que faz: baixa a versão mais nova da página de Releases do GitHub, descompacta em
# Downloads\Spark Instalador vX.Y.Z e abre o "Spark para Windows.exe". Nada é instalado sem uma
# confirmação: quem pergunta e instala é o próprio Spark, como no download pelo navegador.
# O aviso do SmartScreen só aparece em arquivos baixados pelo navegador; baixando por aqui ele não aparece.

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$ProgressPreference = "SilentlyContinue"   # deixa o download bem mais rápido no PowerShell 5.1

Write-Host ""
Write-Host "  Spark: baixando a versao mais nova..." -ForegroundColor Yellow

$release = Invoke-RestMethod "https://api.github.com/repos/Yadyyace1/spark/releases/latest" -Headers @{ "User-Agent" = "spark-instalador" }
$zip = $release.assets | Where-Object { $_.name -like "Spark-Instalador-v*.zip" } | Select-Object -First 1
if (-not $zip) { throw "Nao achei o zip do Spark na versao $($release.tag_name)." }

$downloads = Join-Path $env:USERPROFILE "Downloads"
$arquivo = Join-Path $env:TEMP $zip.name
Invoke-WebRequest $zip.browser_download_url -OutFile $arquivo -UseBasicParsing

# O GitHub publica a impressao digital (SHA-256) de cada arquivo da versao: se o download nao bater, nada e aberto.
if ($zip.digest -like "sha256:*") {
  $sha = [Security.Cryptography.SHA256]::Create()
  $fluxo = [IO.File]::OpenRead($arquivo)
  try { $obtido = [BitConverter]::ToString($sha.ComputeHash($fluxo)).Replace("-", "") } finally { $fluxo.Dispose() }
  if ($obtido -ne $zip.digest.Substring(7)) {
    Remove-Item $arquivo -Force
    throw "O download do Spark veio diferente do publicado. Rode o comando de novo."
  }
}

# O zip tem uma pasta "Spark Instalador vX.Y.Z". Se ela já existir, é trocada pela nova.
$pasta = Join-Path $downloads ($zip.name -replace "^Spark-Instalador-v", "Spark Instalador v" -replace "\.zip$", "")
if (Test-Path $pasta) { Remove-Item $pasta -Recurse -Force }
Expand-Archive $arquivo -DestinationPath $downloads -Force
Remove-Item $arquivo -Force

$exe = Join-Path $pasta "Spark para Windows.exe"
if (-not (Test-Path $exe)) { throw "O download veio incompleto: nao achei $exe" }
Write-Host "  Pronto: $pasta" -ForegroundColor Green
Write-Host "  Abrindo o instalador..." -ForegroundColor Yellow
Start-Process $exe -WorkingDirectory $pasta
