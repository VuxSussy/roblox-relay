param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('setup', 'open', 'join', 'node')]
  [string] $Mode,
  # 'default' or the full path of a browser's .exe.
  [string] $Browser = 'default'
)

$ErrorActionPreference = 'Stop'
$relayHome = Join-Path $env:LOCALAPPDATA 'RobloxWebRelay'
$runtime = Join-Path $relayHome 'Node'
$portableNode = Join-Path $runtime 'node.exe'
$npmPath = 'node_modules\npm\bin\npm-cli.js'

try {
  $node = $null
  $installed = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($installed -and (Test-Path (Join-Path (Split-Path $installed.Source) $npmPath))) {
    $compatible = & $installed.Source -p "process.arch === 'x64' && (Number(process.versions.node.split('.')[0]) > 22 || (process.versions.node.startsWith('22.') && Number(process.versions.node.split('.')[1]) >= 19))"
    if ($LASTEXITCODE -eq 0 -and $compatible -eq 'true') { $node = $installed.Source }
  }

  if (-not $node -and (Test-Path $portableNode) -and (Test-Path (Join-Path $runtime $npmPath))) {
    $node = $portableNode
  }

  if (-not $node) {
    if (-not [Environment]::Is64BitOperatingSystem) { throw 'Roblox Relay requires 64-bit Windows.' }
    New-Item -ItemType Directory -Path $relayHome -Force | Out-Null
    $stage = Join-Path $relayHome ('node-download-' + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $stage | Out-Null

    try {
      Write-Host 'Downloading Node.js LTS from nodejs.org...'
      [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
      $release = 'https://nodejs.org/dist/latest-v24.x'
      # Wrangler ships a Windows x64 runtime. Windows on Arm runs it via x64 emulation.
      $manifest = (Invoke-WebRequest -UseBasicParsing -Uri "$release/SHASUMS256.txt" -TimeoutSec 30).Content
      $entry = [regex]::Match($manifest, '(?m)^([0-9a-f]{64})\s+(node-(v24\.\d+\.\d+)-win-x64)\.zip\r?$')
      if (-not $entry.Success) { throw 'The Node.js download manifest did not contain the Windows x64 archive.' }
      $name = $entry.Groups[2].Value
      $zip = Join-Path $stage "$name.zip"
      $ProgressPreference = 'SilentlyContinue'
      $version = $entry.Groups[3].Value
      Invoke-WebRequest -UseBasicParsing -Uri "https://nodejs.org/dist/$version/$name.zip" -OutFile $zip -TimeoutSec 180
      if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $entry.Groups[1].Value) {
        throw 'The downloaded Node.js archive failed its SHA-256 check.'
      }
      Expand-Archive -LiteralPath $zip -DestinationPath $stage
      $unpacked = Join-Path $stage $name
      if (-not (Test-Path (Join-Path $unpacked 'node.exe')) -or -not (Test-Path (Join-Path $unpacked $npmPath))) {
        throw 'The Node.js archive did not contain Node and npm.'
      }
      if (-not (Test-Path $runtime)) { Move-Item -LiteralPath $unpacked -Destination $runtime }
      if (-not (Test-Path $portableNode) -or -not (Test-Path (Join-Path $runtime $npmPath))) {
        throw "The local Node.js directory is incomplete. Remove $runtime and run Setup again."
      }
      $node = $portableNode
    } finally {
      Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue
    }
  }

  if ($Mode -eq 'node') {
    # Used by gui.ps1: report the Node.js path as UTF-8 (the path may contain non-ASCII characters).
    [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
    [Console]::Out.WriteLine('@@relay ' + (@{ type = 'node'; path = $node } | ConvertTo-Json -Compress))
    exit 0
  }
  $env:Path = (Split-Path $node) + ';' + $env:Path
  $env:ROBLOX_RELAY_WINDOWS_SESSION = [Diagnostics.Process]::GetCurrentProcess().SessionId.ToString()
  & $node (Join-Path $PSScriptRoot 'relay-app.mjs') $Mode ('--browser=' + $Browser)
  exit $LASTEXITCODE
} catch {
  Write-Host $_.Exception.Message -ForegroundColor Red
  exit 1
}
