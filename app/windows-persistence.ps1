param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('Enable', 'Disable', 'Ensure', 'Run', 'SessionOn', 'SessionOff')]
  [string] $Mode,
  # Ignored; kept for callers that still pass it. The setting applies to every browser.
  [string] $Browser,
  [string] $NodePath
)

# "Always on" mode: a background relay starts at sign-in, and the Windows proxy
# setting (Internet Settings > AutoConfigURL, writable without admin rights)
# points at its PAC file, so only roblox.com and rbxcdn.com go through the relay.
# Session mode (SessionOn/SessionOff) sets the same proxy setting only while the
# app runs the relay, so every browser that follows the Windows setting uses it.
# Browser policy keys under HKCU\Software\Policies need an elevated admin, so
# they are not used.
$ErrorActionPreference = 'Stop'
$relayHome = Join-Path $env:LOCALAPPDATA 'RobloxWebRelay'
$runtime = Join-Path $relayHome 'Background'
$stateFile = Join-Path $relayHome 'background.json'
$installedScript = Join-Path $runtime 'windows-persistence.ps1'
$powershell = Join-Path $PSHOME 'powershell.exe'
$startupArgs = '-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $installedScript + '" -Mode Run'
$pacUrl = 'http://127.0.0.1:1081/roblox.pac'
$internetSettings = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings'
$policyKeys = @('Software\Policies\Google\Chrome', 'Software\Policies\Microsoft\Edge')

function Read-State {
  if (Test-Path -LiteralPath $stateFile) {
    $state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json
    if ($state.id -notmatch '^[a-f0-9]{32}$' -or -not $state.node) {
      throw 'The background relay configuration is invalid. Delete ' + $stateFile + ' and run Setup again.'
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
  # ShellExecute does not pass this process's stdout/stderr pipes to the relay.
  # Inherited pipes would stay open as long as the relay runs, and whoever reads
  # them (the app, or Node) would wait forever for the output to end.
  $info = New-Object Diagnostics.ProcessStartInfo($powershell, $startupArgs)
  $info.UseShellExecute = $true
  $info.WindowStyle = 'Hidden'
  [void] [Diagnostics.Process]::Start($info)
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

# Tell WinINet, and browsers that follow the Windows proxy setting, to reload it.
function Send-ProxyChanged {
  if (-not ('RobloxRelay.WinInet' -as [type])) {
    Add-Type -Namespace RobloxRelay -Name WinInet -MemberDefinition '[DllImport("wininet.dll", SetLastError = true)] public static extern bool InternetSetOption(IntPtr handle, int option, IntPtr buffer, int length);'
  }
  [void] [RobloxRelay.WinInet]::InternetSetOption([IntPtr]::Zero, 39, [IntPtr]::Zero, 0) # INTERNET_OPTION_SETTINGS_CHANGED
  [void] [RobloxRelay.WinInet]::InternetSetOption([IntPtr]::Zero, 37, [IntPtr]::Zero, 0) # INTERNET_OPTION_REFRESH
}

function Assert-ProxyAvailable {
  $settings = Get-ItemProperty -LiteralPath $internetSettings -ErrorAction SilentlyContinue
  if ($settings.AutoConfigURL -and $settings.AutoConfigURL -ne $pacUrl) {
    throw 'Windows already uses a proxy setup script (' + $settings.AutoConfigURL + '). Turn it off in Settings > Network & internet > Proxy, then try again.'
  }
  if ($settings.ProxyEnable -eq 1) {
    throw 'Windows already uses a manual proxy server. Turn it off in Settings > Network & internet > Proxy, then try again.'
  }
  # A browser proxy policy would override the Windows setting.
  foreach ($root in @('HKCU', 'HKLM')) {
    foreach ($subkey in $policyKeys) {
      foreach ($suffix in @('', '\Recommended')) {
        $path = $root + ':\' + $subkey + $suffix
        if (-not (Test-Path -LiteralPath $path)) { continue }
        $names = (Get-Item -LiteralPath $path).GetValueNames()
        if (@('ProxySettings', 'ProxyMode', 'ProxyServerMode', 'ProxyServer', 'ProxyPacUrl') | Where-Object { $names -contains $_ }) {
          throw 'A browser on this PC has a proxy policy set by an administrator, which would override the Windows proxy setting.'
        }
      }
    }
  }
}

function Set-SystemProxy([bool] $Enable) {
  $current = (Get-ItemProperty -LiteralPath $internetSettings -ErrorAction SilentlyContinue).AutoConfigURL
  if ($Enable) {
    Set-ItemProperty -LiteralPath $internetSettings -Name AutoConfigURL -Value $pacUrl
  } elseif ($current -eq $pacUrl) {
    Remove-ItemProperty -LiteralPath $internetSettings -Name AutoConfigURL
  } else {
    return
  }
  Send-ProxyChanged
}

function Disable-Relay($State) {
  Set-SystemProxy $false
  Update-StartupShortcut $false
  if (-not $State) { return }
  Remove-Item -LiteralPath $stateFile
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
    if ($Mode -eq 'SessionOn') {
      Assert-ProxyAvailable
      Set-SystemProxy $true
      exit 0
    }
    if ($Mode -eq 'SessionOff') {
      # The always-on relay keeps using the setting.
      if (-not $state) { Set-SystemProxy $false }
      exit 0
    }
    if ($Mode -eq 'Disable') {
      Disable-Relay $state
      exit 0
    }
    if ($Mode -eq 'Ensure') {
      if (-not $state) { throw 'The background relay has not been enabled.' }
      Start-Relay $state
      exit 0
    }
    Assert-ProxyAvailable
    if ($state) {
      Update-StartupShortcut $true
      Start-Relay $state
    } else {
      if (-not $NodePath) { throw 'NodePath is required.' }
      $state = @{ id = [Guid]::NewGuid().ToString('N'); browser = $Browser; node = $NodePath }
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
      Set-SystemProxy $true
    } catch {
      Disable-Relay $state
      throw
    }
  } finally { $lock.Dispose() }
} catch {
  Write-Host $_.Exception.Message -ForegroundColor Red
  exit 1
}
