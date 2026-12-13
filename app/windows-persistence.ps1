param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('Enable', 'Disable', 'Ensure', 'Run')]
  [string] $Mode,
  [ValidateSet('Chrome', 'Edge')]
  [string] $Browser,
  [string] $NodePath,
  [string] $PacBase64
)

$ErrorActionPreference = 'Stop'
$relayHome = Join-Path $env:LOCALAPPDATA 'RobloxWebRelay'
$runtime = Join-Path $relayHome 'Background'
$stateFile = Join-Path $relayHome 'background.json'
$installedScript = Join-Path $runtime 'windows-persistence.ps1'
$powershell = Join-Path $PSHOME 'powershell.exe'
$startupArgs = '-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $installedScript + '" -Mode Run'
$policies = @{ Chrome = 'Software\Policies\Google\Chrome'; Edge = 'Software\Policies\Microsoft\Edge' }
$pacUrl = 'http://127.0.0.1:1081/roblox.pac'

function Read-State {
  if (Test-Path -LiteralPath $stateFile) {
    $state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json
    if ($state.id -notmatch '^[a-f0-9]{32}$' -or -not $policies.ContainsKey([string] $state.browser) -or -not $state.policy) {
      throw 'The background relay configuration is invalid.'
    }
    return $state
  }
}

function Test-RelayReady($Id) {
  try {
    $request = [Net.HttpWebRequest]::Create($pacUrl)
    $request.Proxy = $null
    $request.Timeout = 1000
    $response = $request.GetResponse()
    try { return $response.Headers['X-Roblox-Relay-Instance'] -ceq $Id }
    finally { $response.Dispose() }
  } catch [Net.WebException] {
    return $false
  }
}

function Start-Relay($State) {
  if (Test-RelayReady $State.id) { return }
  if (-not (Test-Path -LiteralPath $State.node -PathType Leaf)) { throw 'Node.js moved or was removed. Disable the background relay and run Setup again.' }
  Start-Process -FilePath $powershell -ArgumentList $startupArgs -WindowStyle Hidden
  for ($attempt = 0; $attempt -lt 24; $attempt++) {
    Start-Sleep -Milliseconds 250
    if (Test-RelayReady $State.id) { return }
  }
  throw 'The background relay could not start. Close any other relay using port 1081 and run Setup again.'
}

function Update-StartupShortcut([bool] $Enable) {
  $folder = [Environment]::GetFolderPath('Startup', 'DoNotVerify')
  $path = Join-Path $folder 'Roblox Web Relay.lnk'
  if (-not $Enable -and -not (Test-Path -LiteralPath $path)) { return }
  $shell = New-Object -ComObject WScript.Shell
  $shortcut = $shell.CreateShortcut($path)
  if (Test-Path -LiteralPath $path) {
    if ($shortcut.Arguments -cne $startupArgs -or $shortcut.TargetPath -ine $powershell) {
      if ($Enable) { throw 'A different Roblox Web Relay shortcut already exists in the Startup folder.' }
      return
    }
    if (-not $Enable) { Remove-Item -LiteralPath $path }
  } elseif ($Enable) {
    New-Item -ItemType Directory -Path $folder -Force | Out-Null
    $shortcut.TargetPath = $powershell
    $shortcut.Arguments = $startupArgs
    $shortcut.Description = 'Start Roblox Web Relay when you sign in'
    $shortcut.WindowStyle = 7
    $shortcut.Save()
  }
}

function Assert-ProxyAvailable($Subkey, $OwnedPolicy) {
  $names = @('ProxySettings', 'ProxyMode', 'ProxyServerMode', 'ProxyServer', 'ProxyPacUrl', 'ProxyBypassList')
  foreach ($root in @('HKCU', 'HKLM')) {
    foreach ($suffix in @('', '\Recommended')) {
      $path = "${root}:\$Subkey$suffix"
      if (-not (Test-Path -LiteralPath $path)) { continue }
      $key = Get-Item -LiteralPath $path
      foreach ($name in $names) {
        if ($key.GetValueNames() -notcontains $name) { continue }
        if ($root -eq 'HKCU' -and -not $suffix -and $name -eq 'ProxySettings' -and
            $OwnedPolicy -and $key.GetValue($name) -ceq $OwnedPolicy) { continue }
        throw 'This browser already has a proxy policy. Choose a different browser or check with the device administrator.'
      }
    }
  }
}

function Set-ProxyPolicy($Subkey, $Policy) {
  $key = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey($Subkey)
  try { $key.SetValue('ProxySettings', $Policy, 'String') }
  finally { $key.Dispose() }
}

function Disable-Relay($State) {
  if (-not $State) {
    Update-StartupShortcut $false
    return
  }
  $path = 'HKCU:\' + $policies[$State.browser]
  if ((Test-Path -LiteralPath $path) -and (Get-Item -LiteralPath $path).GetValue('ProxySettings') -ceq $State.policy) {
    Remove-ItemProperty -LiteralPath $path -Name 'ProxySettings'
  }
  Remove-Item -LiteralPath $stateFile
  Update-StartupShortcut $false
  for ($attempt = 0; $attempt -lt 8 -and (Test-RelayReady $State.id); $attempt++) {
    Start-Sleep -Milliseconds 250
  }
}

try {
  if ($Mode -eq 'Run') {
    $state = Read-State
    if (-not $state) { exit 0 }
    & $state.node (Join-Path $runtime 'bridge.mjs') '--background' $state.id
    exit $LASTEXITCODE
  }
  if (-not (Test-Path -LiteralPath $relayHome)) { exit 0 }
  $lock = [IO.File]::Open((Join-Path $relayHome 'background.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
  try {
    $state = Read-State
    if ($Mode -eq 'Disable') {
      Disable-Relay $state
      exit 0
    }
    if ($Mode -eq 'Ensure') {
      if (-not $state) { throw 'The background relay has not been enabled.' }
      Start-Relay $state
      exit 0
    }
    if ($state -and $state.browser -ne $Browser) { throw 'Disable the background relay for the other browser first.' }
    $subkey = $policies[$Browser]
    Assert-ProxyAvailable $subkey $state.policy
    if ($state) {
      Update-StartupShortcut $true
      Start-Relay $state
    } else {
      $policy = @{ ProxyMode = 'pac_script'; ProxyPacUrl = 'data:application/x-ns-proxy-autoconfig;base64,' + $PacBase64; ProxyPacMandatory = $false } | ConvertTo-Json -Compress
      $state = @{ id = [Guid]::NewGuid().ToString('N'); browser = $Browser; node = $NodePath; policy = $policy }
      New-Item -ItemType Directory -Path (Join-Path $runtime 'node_modules') -Force | Out-Null
      foreach ($file in @('bridge.mjs', 'hosts.mjs', 'relay-config.mjs', 'windows-persistence.ps1')) {
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot $file) -Destination $runtime -Force
      }
      Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'node_modules\ws') -Destination (Join-Path $runtime 'node_modules') -Recurse -Force
      $temporary = Join-Path $relayHome ('background-' + $state.id + '.tmp')
      [IO.File]::WriteAllText($temporary, ($state | ConvertTo-Json -Compress))
      [IO.File]::Move($temporary, $stateFile)
      try {
        Start-Relay $state
        Update-StartupShortcut $true
      } catch {
        Disable-Relay $state
        throw
      }
    }
    try {
      Assert-ProxyAvailable $subkey $state.policy
      Set-ProxyPolicy $subkey $state.policy
    } catch {
      Disable-Relay $state
      throw
    }
  } finally { $lock.Dispose() }
} catch {
  Write-Host $_.Exception.Message -ForegroundColor Red
  exit 1
}
