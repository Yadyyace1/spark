# Spark: troca o ícone do app do Claude no Windows (barra de tarefas e atalho na Área de Trabalho).
# Uso: powershell -ExecutionPolicy Bypass -File icone.ps1 <id | original | caminho de um .ico>
# Sem reiniciar nada. A última linha da saída é JSON: {"ok":true,"id":"...","janelas":1,"fixados":0,"atalho":"..."}
#
# Quem chama: o comando /icone e a opção "Ícone do Claude" do boost-temas, e o assistente do Spark.
param([Parameter(Mandatory = $true)][string]$Icone)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
$utf8 = New-Object Text.UTF8Encoding $false

function Responder($dados) { ConvertTo-Json -Compress -InputObject $dados; if ($dados.ok) { exit 0 } else { exit 1 } }

# O ícone original, montado a partir das imagens do próprio app (só para o atalho fixado, ao voltar).
function Salvar-Original($destino) {
  $pacote = Get-AppxPackage -Name Claude -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $pacote) { return }
  $imagens = @(16, 24, 32, 48, 256 | ForEach-Object {
      $p = Join-Path $pacote.InstallLocation "assets\Square44x44Logo.targetsize-${_}_altform-unplated.png"
      if (Test-Path -LiteralPath $p) { , @($_, [IO.File]::ReadAllBytes($p)) }
    })
  if (-not $imagens.Count) { return }
  $ms = New-Object IO.MemoryStream
  $w = New-Object IO.BinaryWriter $ms
  $w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$imagens.Count)
  $pos = 6 + 16 * $imagens.Count
  foreach ($i in $imagens) {
    $lado = [byte]($i[0] % 256)
    $w.Write($lado); $w.Write($lado); $w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]32)
    $w.Write([uint32]$i[1].Length); $w.Write([uint32]$pos)
    $pos += $i[1].Length
  }
  foreach ($i in $imagens) { $w.Write([byte[]]$i[1]) }
  [IO.File]::WriteAllBytes($destino, $ms.ToArray())
}

try {
  $casa = if ($env:SPARK_HOME) { $env:SPARK_HOME } else { Join-Path $env:USERPROFILE '.spark' }
  $pasta = Join-Path $casa 'icone'
  $exe = Join-Path $pasta 'Claude.exe'
  $escolha = Join-Path $pasta 'escolha.txt'
  $resultado = Join-Path $pasta 'resultado.txt'
  $voltar = $Icone -eq 'original'
  if ($voltar -and -not (Test-Path -LiteralPath $exe)) { Responder @{ ok = $true; id = 'original'; janelas = 0; fixados = 0 } }
  New-Item -ItemType Directory -Force $pasta | Out-Null

  # 1. O .ico: um do Spark (pelo id) ou um arquivo da pessoa.
  if ($voltar) {
    [IO.File]::WriteAllText($escolha, "original`n", $utf8)
  } else {
    if ($Icone -match '^[a-z0-9-]+$') { $id = $Icone; $origem = Join-Path $PSScriptRoot "$id.ico" }
    elseif ($Icone -match '\.ico$') { $id = 'meu'; $origem = $Icone }
    else { Responder @{ ok = $false; erro = 'Use o nome de um ícone do Spark ou o caminho de um arquivo .ico.' } }
    if (-not (Test-Path -LiteralPath $origem -PathType Leaf)) { Responder @{ ok = $false; erro = "Não achei o ícone: $Icone" } }
    $bytes = [IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $origem).ProviderPath)
    if ($bytes.Length -lt 22 -or [BitConverter]::ToUInt32($bytes, 0) -ne 0x00010000) { Responder @{ ok = $false; erro = 'Esse arquivo não é um ícone do Windows (.ico).' } }
    # O nome leva um pedaço do hash: com nome novo, o Windows não usa o ícone velho que guardou em cache.
    $hash = -join ([Security.Cryptography.SHA256]::Create().ComputeHash($bytes)[0..3] | ForEach-Object { $_.ToString('x2') })
    $ico = Join-Path $pasta "$id-$hash.ico"
    if (-not (Test-Path -LiteralPath $ico)) { [IO.File]::WriteAllBytes($ico, $bytes) }
  }

  $original = Join-Path $pasta 'original.ico'
  if (-not (Test-Path -LiteralPath $original)) { try { Salvar-Original $original } catch { } }

  Get-ChildItem -LiteralPath $pasta -Filter 'velho-*.exe' | Remove-Item -Force -ErrorAction SilentlyContinue

  # 2. O lançador, compilado aqui mesmo (só na primeira vez ou quando o código muda).
  $fonte = Join-Path $PSScriptRoot 'LancadorClaude.cs'
  $marca = Join-Path $pasta 'Claude.exe.fonte'
  $versao = (Get-FileHash -LiteralPath $fonte -Algorithm SHA256).Hash
  if (-not (Test-Path -LiteralPath $exe) -or -not (Test-Path -LiteralPath $marca) -or [IO.File]::ReadAllText($marca) -ne $versao) {
    $csc = @('Framework64', 'Framework') | ForEach-Object { "$env:SystemRoot\Microsoft.NET\$_\v4.0.30319\csc.exe" } | Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $csc) { Responder @{ ok = $false; erro = 'Falta o .NET Framework 4 neste Windows.' } }
    # Um lançador aberto não pode ser sobrescrito, mas pode mudar de nome.
    if (Test-Path -LiteralPath $exe) { Rename-Item -LiteralPath $exe -NewName "velho-$([DateTime]::Now.Ticks).exe" }
    $saida = & $csc /nologo /codepage:65001 /target:winexe /platform:anycpu /optimize "/win32icon:$(Join-Path $PSScriptRoot 'spark.ico')" /r:System.Management.dll "/out:$exe" $fonte
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $exe)) { Responder @{ ok = $false; erro = "Não consegui montar o lançador: $($saida -join ' ')" } }
    [IO.File]::WriteAllText($marca, $versao, $utf8)
  }
  if (-not $voltar) { [IO.File]::WriteAllText($escolha, "$id`n$ico`n", $utf8) }

  # 3. Aplica. Dentro do app do Claude (MSIX), o AppData que um programa enxerga é uma cópia só do app; pelo WMI
  # o lançador nasce fora dele e alcança a barra de tarefas de verdade. Sem WMI, roda daqui mesmo.
  Remove-Item -LiteralPath $resultado -Force -ErrorAction SilentlyContinue
  $modo = if ($voltar) { '--voltar' } else { '--aplicar' }
  $criado = $null
  try { $criado = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = "`"$exe`" $modo"; CurrentDirectory = $pasta } } catch { }
  if (-not $criado -or $criado.ReturnValue -ne 0) { Start-Process -FilePath $exe -ArgumentList $modo -WorkingDirectory $pasta }
  $limite = [DateTime]::Now.AddSeconds(20)
  while (-not (Test-Path -LiteralPath $resultado) -and [DateTime]::Now -lt $limite) { Start-Sleep -Milliseconds 100 }
  if (-not (Test-Path -LiteralPath $resultado)) { Responder @{ ok = $false; erro = 'O lançador não respondeu. Algum antivírus pode ter barrado.' } }
  Start-Sleep -Milliseconds 50
  $partes = [IO.File]::ReadAllText($resultado, $utf8).Split('|')
  if ($partes[0] -ne 'ok') { Responder @{ ok = $false; erro = $partes[1] } }
  $r = [ordered]@{ ok = $true; id = $(if ($voltar) { 'original' } else { $id }) }
  foreach ($p in $partes[1..($partes.Length - 1)]) { $k, $v = $p.Split('=', 2); $r[$k] = if ($v -match '^\d+$') { [int]$v } else { $v } }
  # Arruma: só o ícone em uso fica na pasta.
  if (-not $voltar) { Get-ChildItem -LiteralPath $pasta -Filter '*.ico' | Where-Object { $_.FullName -ne $ico -and $_.Name -ne 'original.ico' } | Remove-Item -Force -ErrorAction SilentlyContinue }
  Responder $r
} catch {
  Responder @{ ok = $false; erro = $_.Exception.Message }
}
