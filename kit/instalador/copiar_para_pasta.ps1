# Copia a versão que está no GitHub (o último commit) para uma pasta do computador, pronta para usar,
# junto com o PATCH-NOTES.md. A versão anterior nessa pasta vai para a Lixeira.
#   powershell -File kit/instalador/copiar_para_pasta.ps1 -Destino "C:\caminho\da\pasta"
param([Parameter(Mandatory = $true)][string]$Destino)
$ErrorActionPreference = "Stop"
$repo = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$versao = (Select-String -Path (Join-Path $repo "kit\CHANGELOG.md") -Pattern '^## (\d+\.\d+\.\d+)' | Select-Object -First 1).Matches[0].Groups[1].Value
New-Item -ItemType Directory -Force $Destino | Out-Null
Add-Type -AssemblyName Microsoft.VisualBasic
Get-ChildItem $Destino -Directory | Where-Object { $_.Name -like "Spark v*" -or $_.Name -eq "spark-main" } | ForEach-Object {
  [Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($_.FullName, 'OnlyErrorDialogs', 'SendToRecycleBin')
}
$zip = Join-Path $env:TEMP "spark-v$versao.zip"
git -C $repo archive --format=zip --prefix="Spark v$versao/" -o $zip HEAD
Expand-Archive $zip -DestinationPath $Destino -Force
Remove-Item $zip
Copy-Item (Join-Path $repo "kit\PATCH-NOTES.md") (Join-Path $Destino "PATCH-NOTES.md") -Force
Write-Host "Spark v$versao copiado para $Destino"
