# Roblox Relay: Windows app (WinForms). Runs windows-bootstrap.ps1 to find or
# download Node.js, then relay-app.mjs --gui, and shows its progress.
# Saved as UTF-8 with BOM so Windows PowerShell 5.1 reads the Vietnamese text.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
[Windows.Forms.Application]::EnableVisualStyles()

$appDir = $PSScriptRoot
$relayHome = Join-Path $env:LOCALAPPDATA 'RobloxWebRelay'
$relayJson = Join-Path $relayHome 'relay.json'
$backgroundJson = Join-Path $relayHome 'background.json'
$powershell = Join-Path $PSHOME 'powershell.exe'
$utf8 = New-Object Text.UTF8Encoding $false

$script:proc = $null
$script:outTask = $null
$script:errTask = $null
$script:childKind = $null
$script:node = $null
$script:action = $null
$script:joinInfo = $null
$script:activeStep = $null
$script:errorText = $null
$script:doneText = $null
$script:stopping = $false
$script:exitSeen = $null
$script:stopDeadline = $null

$font = New-Object Drawing.Font('Segoe UI', 9.5)
$bold = New-Object Drawing.Font('Segoe UI', 9.5, [Drawing.FontStyle]::Bold)
$symbol = New-Object Drawing.Font('Segoe UI Symbol', 13)
$gray = [Drawing.Color]::FromArgb(96, 96, 96)
$blue = [Drawing.Color]::FromArgb(0, 102, 204)
$green = [Drawing.Color]::FromArgb(16, 124, 16)
$orange = [Drawing.Color]::FromArgb(196, 89, 17)
$red = [Drawing.Color]::FromArgb(196, 43, 28)

function New-Control($type, $x, $y, $w, $h, $text) {
  $c = New-Object "Windows.Forms.$type"
  $c.Location = New-Object Drawing.Point($x, $y)
  $c.Size = New-Object Drawing.Size($w, $h)
  if ($null -ne $text) { $c.Text = $text }
  $c.Font = $font
  return $c
}

# ---------- main window ----------
$form = New-Object Windows.Forms.Form
$form.Text = 'Roblox Relay'
$form.AutoScaleDimensions = New-Object Drawing.SizeF(96, 96)
$form.AutoScaleMode = 'Dpi'
$form.ClientSize = New-Object Drawing.Size(720, 650)
$form.FormBorderStyle = 'FixedSingle'
$form.MaximizeBox = $false
$form.StartPosition = 'CenterScreen'
$form.Font = $font
$form.BackColor = [Drawing.Color]::White

$title = New-Control Label 20 14 680 34 'Roblox Relay'
$title.Font = New-Object Drawing.Font('Segoe UI', 16, [Drawing.FontStyle]::Bold)
$status = New-Control Label 22 50 680 40 ''
$status.ForeColor = $gray

# Every browser registered with Windows (Settings > Apps > Default apps lists the same ones).
function Get-CommandExe($command) {
  if ($command -match '^\s*"([^"]+)"') { $exe = $Matches[1] } else { $exe = ($command -split '\s+')[0] }
  if ($exe -and $exe -match '\.exe$' -and (Test-Path -LiteralPath $exe -PathType Leaf)) { return $exe }
  return $null
}

function Get-Browsers {
  $found = @{}
  $list = New-Object Collections.ArrayList
  foreach ($root in @('HKCU:\SOFTWARE\Clients\StartMenuInternet', 'HKLM:\SOFTWARE\Clients\StartMenuInternet', 'HKLM:\SOFTWARE\WOW6432Node\Clients\StartMenuInternet')) {
    if (-not (Test-Path -LiteralPath $root)) { continue }
    foreach ($key in Get-ChildItem -LiteralPath $root -ErrorAction SilentlyContinue) {
      try {
        $name = (Get-ItemProperty -LiteralPath $key.PSPath -ErrorAction Stop).'(default)'
        $exe = Get-CommandExe (Get-ItemProperty -LiteralPath (Join-Path $key.PSPath 'shell\open\command') -ErrorAction Stop).'(default)'
      } catch { continue }
      if (-not $exe -or $exe -match '\\iexplore\.exe$' -or $found[$exe.ToLowerInvariant()]) { continue }
      $found[$exe.ToLowerInvariant()] = $true
      if (-not $name) { $name = $key.PSChildName }
      [void] $list.Add([pscustomobject] @{ Name = [string] $name; Path = $exe })
    }
  }
  return @($list | Sort-Object Name)
}

function Get-DefaultBrowserExe {
  try {
    $progId = (Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\Shell\Associations\UrlAssociations\https\UserChoice' -ErrorAction Stop).ProgId
    if ($progId) { return Get-CommandExe (Get-ItemProperty -LiteralPath ('Registry::HKEY_CLASSES_ROOT\' + $progId + '\shell\open\command') -ErrorAction Stop).'(default)' }
  } catch {}
  return $null
}

$browserLabel = New-Control Label 22 98 90 24 'Trình duyệt:'
$browserBox = New-Control ComboBox 115 95 330 24 $null
$browserBox.DropDownStyle = 'DropDownList'
$script:browsers = @([pscustomobject] @{ Name = 'Trình duyệt mặc định của Windows'; Path = 'default' })
[void] $browserBox.Items.Add($script:browsers[0].Name)
$browserBox.SelectedIndex = 0
$defaultExe = Get-DefaultBrowserExe
foreach ($b in Get-Browsers) {
  $label = $b.Name
  if ($defaultExe -and $b.Path -ieq $defaultExe) { $label += ' (mặc định)' }
  $script:browsers += $b
  $index = $browserBox.Items.Add($label)
  if ($defaultExe -and $b.Path -ieq $defaultExe) { $browserBox.SelectedIndex = $index }
}
$englishBox = New-Control CheckBox 460 96 240 26 'Roblox tiếng Anh (bản quốc tế)'
$englishBox.Checked = $true
$tip = New-Object Windows.Forms.ToolTip
$tip.SetToolTip($browserBox, 'Trình duyệt app sẽ mở. Relay dùng cài đặt proxy của Windows, nên trình duyệt nào theo cài đặt này (mặc định của hầu hết trình duyệt) cũng vào được Roblox; trình duyệt có tiện ích VPN/proxy hoặc proxy riêng thì không.')
$tip.SetToolTip($englishBox, 'Với Chrome, Edge, Cốc Cốc, Brave, Vivaldi: đặt tiếng Anh lên đầu danh sách ngôn ngữ khi app mở trình duyệt (trình duyệt cần đang tắt) để Roblox không chuyển sang roblox.com/vi. Tiếng Việt vẫn được giữ ở sau.')

$btnOpen = New-Control Button 20 135 190 42 'Mở Roblox'
$btnOpen.Font = $bold
$btnOpen.BackColor = $blue
$btnOpen.ForeColor = [Drawing.Color]::White
$btnOpen.FlatStyle = 'Flat'
$btnSetup = New-Control Button 220 135 160 42 'Đổi chế độ chạy'
$btnJoin = New-Control Button 390 135 160 42 'Dùng Worker có sẵn...'
$btnDisable = New-Control Button 560 135 140 42 'Tắt Luôn bật'

$stepsBox = New-Object Windows.Forms.Panel
$stepsBox.Location = New-Object Drawing.Point(20, 192)
$stepsBox.Size = New-Object Drawing.Size(680, 364)
$stepsBox.BorderStyle = 'FixedSingle'

$stepDefs = @(
  @('node', 'Chuẩn bị Node.js'),
  @('deps', 'Cài các gói cần dùng'),
  @('wrangler', 'Tải công cụ Cloudflare'),
  @('cloudflare', 'Đăng nhập Cloudflare'),
  @('deploy', 'Worker trên Cloudflare'),
  @('mode', 'Chế độ chạy'),
  @('browser', 'Mở Roblox')
)
$steps = @{}
$y = 4
foreach ($def in $stepDefs) {
  $icon = New-Control Label 8 ($y + 6) 30 30 '○'
  $icon.Font = $symbol
  $icon.ForeColor = $gray
  $name = New-Control Label 42 ($y + 4) 620 20 $def[1]
  $name.Font = $bold
  $detail = New-Control Label 42 ($y + 24) 628 26 ''
  $detail.ForeColor = $gray
  $detail.AutoEllipsis = $true
  $stepsBox.Controls.AddRange(@($icon, $name, $detail))
  $steps[$def[0]] = @{ icon = $icon; detail = $detail; state = 'pending' }
  $y += 51
}

# Three lines: the status, plus notes about browsers that skip the relay.
$message = New-Control Label 22 558 680 52 ''
$message.Font = New-Object Drawing.Font('Segoe UI', 10, [Drawing.FontStyle]::Bold)
$btnLog = New-Control Button 20 612 130 30 'Xem chi tiết'
$btnStop = New-Control Button 160 612 130 30 'Dừng'
$btnStop.Visible = $false
$log = New-Control TextBox 20 652 680 200 $null
$log.Multiline = $true
$log.ReadOnly = $true
$log.ScrollBars = 'Vertical'
$log.Font = New-Object Drawing.Font('Consolas', 9)
$log.Visible = $false

$form.Controls.AddRange(@($title, $status, $browserLabel, $browserBox, $englishBox, $btnOpen, $btnSetup, $btnJoin, $btnDisable,
  $stepsBox, $message, $btnLog, $btnStop, $log))

$timer = New-Object Windows.Forms.Timer
$timer.Interval = 100

# ---------- helpers ----------
function Write-Log($text) {
  if ($log.TextLength -gt 200000) { $log.Text = $log.Text.Substring(100000) }
  $log.AppendText($text + [Environment]::NewLine)
}

function Set-Message($text, $color) {
  $message.Text = $text
  $message.ForeColor = $color
}

function Set-Step($id, $state, $detail, $note) {
  $s = $steps[$id]
  if (-not $s) { return }
  $look = @{
    pending = @('○', $gray); active = @('▶', $blue); wait = @('!', $orange); running = @('●', $green)
    done = @('✓', $green); skip = @('–', $gray); error = @('✗', $red)
  }[$state]
  if (-not $look) { return }
  $s.state = $state
  $s.icon.Text = $look[0]
  $s.icon.ForeColor = $look[1]
  if ($null -ne $detail) { $s.detail.Text = $detail }
  if ($state -in @('active', 'wait', 'running')) { $script:activeStep = $id }
  $text = $detail
  if ($note) { $text = $detail + ' ' + $note }
  # A note warns about something the user may need to fix, so it shows in orange.
  if ($state -eq 'wait' -or ($note -and $state -in @('running', 'done'))) { Set-Message $text $orange }
  elseif ($state -eq 'running') { Set-Message $text $green }
  elseif ($state -eq 'active') { Set-Message $text $blue }
}

function Read-Json($path) {
  try { if (Test-Path -LiteralPath $path) { return Get-Content -LiteralPath $path -Raw -Encoding UTF8 | ConvertFrom-Json } } catch {}
  return $null
}

function Update-Status {
  $config = Read-Json $relayJson
  $background = Read-Json $backgroundJson
  if ($config -and $config.worker) {
    $text = 'Đã cài đặt · Worker: ' + ([Uri] $config.worker).Host
    $btnOpen.Text = 'Mở Roblox'
  } else {
    $text = 'Chưa cài đặt. Bấm "Cài đặt và mở Roblox" để cài lần đầu (khoảng 5 phút, cần tài khoản Cloudflare).'
    $btnOpen.Text = 'Cài đặt và mở Roblox'
  }
  if ($background) { $text += ' · Chế độ: Luôn bật' }
  elseif ($config) { $text += ' · Chế độ: Theo phiên' }
  $status.Text = $text
  $btnSetup.Enabled = $null -ne $config -and -not $script:proc
  $btnDisable.Enabled = $null -ne $background -and -not $script:proc
}

function Set-Busy([bool] $busy) {
  $btnOpen.Enabled = -not $busy
  $btnJoin.Enabled = -not $busy
  $browserBox.Enabled = -not $busy
  $englishBox.Enabled = -not $busy
  $btnStop.Visible = $busy
  if (-not $busy) { Update-Status } else { $btnSetup.Enabled = $false; $btnDisable.Enabled = $false }
}

function ConvertTo-AsciiJson($value) {
  # The child's stdin uses the console code page, so send only ASCII.
  $json = ConvertTo-Json $value -Compress -Depth 4
  return [regex]::Replace($json, '[^\x00-\x7F]', { param($m) '\u{0:x4}' -f [int][char] $m.Value })
}

function Send-Answer($answer) {
  if (-not $script:proc -or $script:proc.HasExited) { return }
  $script:proc.StandardInput.WriteLine((ConvertTo-AsciiJson $answer))
  $script:proc.StandardInput.Flush()
}

function Start-Child($file, $arguments, $kind) {
  $info = New-Object Diagnostics.ProcessStartInfo
  $info.FileName = $file
  $info.Arguments = $arguments
  $info.UseShellExecute = $false
  $info.CreateNoWindow = $true
  $info.RedirectStandardOutput = $true
  $info.RedirectStandardError = $true
  $info.RedirectStandardInput = $true
  $info.StandardOutputEncoding = $utf8
  $info.StandardErrorEncoding = $utf8
  $info.WorkingDirectory = $appDir
  $info.EnvironmentVariables['NO_COLOR'] = '1'
  $info.EnvironmentVariables['FORCE_COLOR'] = '0'
  $info.EnvironmentVariables['ROBLOX_RELAY_WINDOWS_SESSION'] = [Diagnostics.Process]::GetCurrentProcess().SessionId.ToString()
  if ($script:node) {
    $info.EnvironmentVariables['Path'] = (Split-Path $script:node) + ';' + $info.EnvironmentVariables['Path']
  }
  Write-Log ('> ' + [IO.Path]::GetFileName($file) + ' ' + $arguments)
  $script:childKind = $kind
  $script:proc = [Diagnostics.Process]::Start($info)
  $script:outTask = $script:proc.StandardOutput.ReadLineAsync()
  $script:errTask = $script:proc.StandardError.ReadLineAsync()
  $timer.Start()
}

function Kill-Child {
  if ($script:proc -and -not $script:proc.HasExited) {
    $taskkill = Join-Path $env:SystemRoot 'System32\taskkill.exe'
    Start-Process -FilePath $taskkill -ArgumentList @('/PID', $script:proc.Id, '/T', '/F') -WindowStyle Hidden -Wait
  }
}

# The relay is asked to stop first, so it can remove the Windows proxy setting
# it added; it is killed only if it has not ended after 6 seconds.
function Stop-Child([bool] $wait = $false) {
  if (-not $script:proc -or $script:proc.HasExited) { return }
  $script:stopping = $true
  if ($script:childKind -eq 'relay') {
    Send-Answer @{ stop = $true }
    if (-not $wait) { $script:stopDeadline = (Get-Date).AddSeconds(6); return }
    if ($script:proc.WaitForExit(6000)) { return }
  }
  Kill-Child
}

# ---------- dialogs ----------
function New-Dialog($text, $w, $h) {
  $d = New-Object Windows.Forms.Form
  $d.Text = $text
  $d.AutoScaleDimensions = New-Object Drawing.SizeF(96, 96)
  $d.AutoScaleMode = 'Dpi'
  $d.ClientSize = New-Object Drawing.Size($w, $h)
  $d.FormBorderStyle = 'FixedDialog'
  $d.MaximizeBox = $false
  $d.MinimizeBox = $false
  $d.StartPosition = 'CenterParent'
  $d.Font = $font
  $d.BackColor = [Drawing.Color]::White
  return $d
}

function Add-DialogButtons($d, $y, $okText) {
  $ok = New-Control Button ($d.ClientSize.Width - 230) $y 110 32 $okText
  $cancel = New-Control Button ($d.ClientSize.Width - 115) $y 100 32 'Hủy'
  $ok.DialogResult = 'OK'
  $cancel.DialogResult = 'Cancel'
  $d.AcceptButton = $ok
  $d.CancelButton = $cancel
  $d.Controls.AddRange(@($ok, $cancel))
  return $ok
}

function Show-ModeDialog($active, $default) {
  $d = New-Dialog 'Chọn chế độ chạy' 560 330
  $head = New-Control Label 20 16 520 24 'Bạn muốn relay chạy thế nào?'
  $head.Font = $bold
  $r1 = New-Control RadioButton 20 50 520 24 'Theo phiên (khuyên dùng)'
  $r1.Font = $bold
  $d1 = New-Control Label 40 76 500 44 'Relay chỉ chạy khi bạn bấm "Mở Roblox" trong app này. Giữ app mở trong khi chơi; bấm Dừng hoặc đóng app là relay dừng và cài đặt proxy được gỡ.'
  $d1.ForeColor = $gray
  $r2 = New-Control RadioButton 20 128 520 24 'Luôn bật'
  $r2.Font = $bold
  $d2 = New-Control Label 40 154 500 62 'Relay tự chạy khi đăng nhập Windows; bạn mở Roblox trong trình duyệt như bình thường, không cần mở app. Chỉ roblox.com và rbxcdn.com đi qua relay, các trang khác vẫn kết nối trực tiếp.'
  $d2.ForeColor = $gray
  $note = New-Control Label 20 222 520 40 ''
  $note.ForeColor = $orange
  if ($active) { $note.Text = 'Chế độ Luôn bật đang được dùng. Chọn Theo phiên để tắt nó.' }
  if ($default -eq '2') { $r2.Checked = $true } else { $r1.Checked = $true }
  $d.Controls.AddRange(@($head, $r1, $d1, $r2, $d2, $note))
  [void] (Add-DialogButtons $d 282 'Tiếp tục')
  if ($d.ShowDialog($form) -ne 'OK') { return $null }
  if ($r2.Checked) { return '2' } else { return '1' }
}

function Show-AccountDialog($options) {
  $d = New-Dialog 'Chọn tài khoản Cloudflare' 460 300
  $head = New-Control Label 20 16 420 24 'Triển khai Worker vào tài khoản nào?'
  $head.Font = $bold
  $list = New-Control ListBox 20 48 420 190 $null
  foreach ($o in $options) { [void] $list.Items.Add([string] $o) }
  $list.SelectedIndex = 0
  $d.Controls.AddRange(@($head, $list))
  [void] (Add-DialogButtons $d 252 'Chọn')
  if ($d.ShowDialog($form) -ne 'OK') { return $null }
  return $list.SelectedIndex
}

function Show-JoinDialog {
  $d = New-Dialog 'Dùng Worker có sẵn' 560 300
  $intro = New-Control Label 20 14 520 40 'Nhập địa chỉ Worker và khóa relay mà người đã cài Worker gửi cho bạn.'
  $l1 = New-Control Label 20 60 520 20 'URL Worker (dạng https://....workers.dev)'
  $url = New-Control TextBox 20 82 520 26 $null
  $l2 = New-Control Label 20 118 520 20 'Khóa relay (64 ký tự)'
  $key = New-Control TextBox 20 140 520 26 $null
  $key.UseSystemPasswordChar = $true
  $warn = New-Control Label 20 176 520 54 ''
  $warn.ForeColor = $orange
  if (Test-Path -LiteralPath $relayJson) {
    $warn.Text = 'Máy này đã có Worker. Cấu hình cũ sẽ được đổi tên thành relay.json.bak-... để dùng Worker mới.'
  }
  $d.Controls.AddRange(@($intro, $l1, $url, $l2, $key, $warn))
  $ok = Add-DialogButtons $d 252 'Kết nối'
  $ok.DialogResult = 'None'
  $ok.Add_Click({
    $u = $url.Text.Trim()
    $k = $key.Text.Trim().ToLowerInvariant()
    if ($u -notmatch '^https://[A-Za-z0-9.-]+\.workers\.dev/?$') { $warn.ForeColor = $red; $warn.Text = 'URL Worker phải có dạng https://tên.tài-khoản.workers.dev'; return }
    if ($k -notmatch '^[0-9a-f]{64}$') { $warn.ForeColor = $red; $warn.Text = 'Khóa relay phải gồm đúng 64 ký tự 0-9 và a-f.'; return }
    $script:joinInfo = @{ worker = $u.TrimEnd('/'); key = $k }
    $d.DialogResult = 'OK'
  })
  $script:joinInfo = $null
  return ($d.ShowDialog($form) -eq 'OK')
}

# ---------- child output ----------
function Handle-Ask($ev) {
  switch ($ev.kind) {
    'join' { Send-Answer @{ value = $script:joinInfo } }
    'mode' {
      $choice = Show-ModeDialog $ev.active $ev.default
      if ($null -eq $choice) { Send-Answer @{ cancel = $true } } else { Send-Answer @{ value = $choice } }
    }
    'account' {
      $index = Show-AccountDialog $ev.options
      if ($null -eq $index) { Send-Answer @{ cancel = $true } } else { Send-Answer @{ value = $index } }
    }
    default { Send-Answer @{ cancel = $true } }
  }
}

function Handle-Line([string] $line) {
  $line = $line -replace '\x1b\[[0-9;?]*[A-Za-z]', ''
  if (-not $line.StartsWith('@@relay ')) {
    if ($line.Trim()) { Write-Log $line }
    return
  }
  $ev = $line.Substring(8) | ConvertFrom-Json
  switch ($ev.type) {
    'node' { $script:node = $ev.path; Write-Log ('Node.js: ' + $ev.path) }
    'step' {
      Set-Step $ev.id $ev.state $ev.detail $ev.note
      if ($ev.detail) { Write-Log ('[' + $ev.id + '] ' + $ev.detail) }
      if ($ev.note) { Write-Log ('[' + $ev.id + '] ' + $ev.note) }
    }
    'info' { Write-Log $ev.text; Set-Message $ev.text $gray }
    'ask' { Handle-Ask $ev }
    'error' { $script:errorText = $ev.text; Write-Log ('LỖI: ' + $ev.text) }
    'done' { $script:doneText = $ev.text }
  }
}

function Fail($text) {
  if ($script:activeStep) { Set-Step $script:activeStep 'error' $null }
  Set-Message ($text + ' Bấm "Xem chi tiết" để xem nhật ký.') $red
  Set-Busy $false
}

function On-ChildExit($kind, $code) {
  $script:proc = $null
  $script:stopDeadline = $null
  if ($script:stopping) {
    $script:stopping = $false
    if ($script:activeStep -and $steps[$script:activeStep].state -ne 'done') { Set-Step $script:activeStep 'skip' 'Đã dừng.' }
    if ($script:doneText) { Set-Message $script:doneText $green } else { Set-Message 'Đã dừng.' $gray }
    Set-Busy $false
    return
  }
  switch ($kind) {
    'bootstrap' {
      if ($code -eq 0 -and $script:node) {
        Set-Step 'node' 'done' ('Đã sẵn sàng: ' + $script:node)
        Start-Relay
      } else {
        Fail 'Không chuẩn bị được Node.js. Kiểm tra kết nối mạng rồi thử lại.'
      }
    }
    'relay' {
      if ($code -eq 0) {
        Set-Message $(if ($script:doneText) { $script:doneText } else { 'Xong.' }) $green
        Set-Busy $false
      } else {
        Fail $(if ($script:errorText) { $script:errorText } else { "Có lỗi (mã thoát $code)." })
      }
    }
    'disable' {
      if ($code -eq 0) {
        Set-Message 'Đã tắt chế độ Luôn bật và gỡ cài đặt proxy của Windows.' $green
        Set-Busy $false
      } else {
        Fail 'Không tắt được chế độ Luôn bật.'
      }
    }
  }
}

function On-Tick {
  $timer.Stop()
  try {
    foreach ($name in @('outTask', 'errTask')) {
      while (($task = Get-Variable -Scope Script -Name $name -ValueOnly) -and $task.IsCompleted) {
        $line = $task.Result
        if ($null -eq $line) { Set-Variable -Scope Script -Name $name -Value $null; break }
        $stream = if ($name -eq 'outTask') { $script:proc.StandardOutput } else { $script:proc.StandardError }
        Set-Variable -Scope Script -Name $name -Value $stream.ReadLineAsync()
        Handle-Line $line
      }
    }
    if ($script:stopDeadline -and $script:proc -and -not $script:proc.HasExited -and (Get-Date) -gt $script:stopDeadline) {
      $script:stopDeadline = $null
      Kill-Child
    }
    if ($script:proc) {
      $ended = -not $script:outTask -and -not $script:errTask
      if (-not $ended -and $script:proc.HasExited) {
        # A grandchild may hold the output pipes open; give remaining lines 2 s.
        if (-not $script:exitSeen) { $script:exitSeen = Get-Date }
        $ended = ((Get-Date) - $script:exitSeen).TotalSeconds -gt 2
      }
      if ($ended) {
        $script:proc.WaitForExit()
        $script:outTask = $null
        $script:errTask = $null
        $script:exitSeen = $null
        On-ChildExit $script:childKind $script:proc.ExitCode
      }
    }
  } catch {
    Write-Log ('Lỗi giao diện: ' + $_.Exception.Message)
    Stop-Child $true
  } finally {
    if ($script:proc) { $timer.Start() }
  }
}

# ---------- actions ----------
function Start-Relay {
  $script:errorText = $null
  $script:doneText = $null
  $relay = Join-Path $appDir 'relay-app.mjs'
  $browser = $script:browsers[[Math]::Max(0, $browserBox.SelectedIndex)]
  $name = ($browser.Name -replace '"', '') -replace '\\$', ''
  $arguments = '"' + $relay + '" ' + $script:action + ' "--browser=' + $browser.Path + '" "--browser-name=' + $name + '" --gui'
  if (-not $englishBox.Checked) { $arguments += ' --keep-language' }
  Start-Child $script:node $arguments 'relay'
}

function Start-Action($action) {
  if ($action -eq 'join') {
    if (-not (Show-JoinDialog)) { return }
    if (Test-Path -LiteralPath $relayJson) {
      Rename-Item -LiteralPath $relayJson -NewName ('relay.json.bak-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
    }
  }
  $script:action = $action
  foreach ($def in $stepDefs) { Set-Step $def[0] 'pending' '' }
  Set-Busy $true
  Set-Step 'node' 'active' 'Đang kiểm tra Node.js. Lần đầu sẽ tải khoảng 30 MB từ nodejs.org...'
  $bootstrap = Join-Path $appDir 'windows-bootstrap.ps1'
  Start-Child $powershell ('-NoProfile -ExecutionPolicy Bypass -File "' + $bootstrap + '" node') 'bootstrap'
}

function Invoke-Safely([scriptblock] $block) {
  try { & $block } catch {
    Write-Log ('Lỗi: ' + $_.Exception.Message)
    Fail $_.Exception.Message
  }
}

$timer.Add_Tick({ On-Tick })
$btnOpen.Add_Click({ Invoke-Safely { Start-Action 'open' } })
$btnSetup.Add_Click({ Invoke-Safely { Start-Action 'setup' } })
$btnJoin.Add_Click({ Invoke-Safely { Start-Action 'join' } })
$btnDisable.Add_Click({
  Invoke-Safely {
    foreach ($def in $stepDefs) { Set-Step $def[0] 'pending' '' }
    Set-Busy $true
    Set-Message 'Đang tắt chế độ Luôn bật...' $blue
    Start-Child $powershell ('-NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $appDir 'windows-persistence.ps1') + '" -Mode Disable') 'disable'
  }
})
$btnStop.Add_Click({ Invoke-Safely { Stop-Child } })
$btnLog.Add_Click({
  $log.Visible = -not $log.Visible
  $form.ClientSize = New-Object Drawing.Size(720, $(if ($log.Visible) { 865 } else { 650 }))
  $btnLog.Text = if ($log.Visible) { 'Ẩn chi tiết' } else { 'Xem chi tiết' }
})
$form.Add_FormClosing({
  param($sender, $e)
  if ($script:proc -and -not $script:proc.HasExited) {
    $answer = [Windows.Forms.MessageBox]::Show($form, 'Relay đang chạy. Đóng app sẽ dừng relay và gỡ cài đặt proxy. Vẫn đóng?', 'Roblox Relay', 'YesNo', 'Warning')
    if ($answer -ne 'Yes') { $e.Cancel = $true; return }
    Stop-Child $true
  }
})

Update-Status
Set-Message 'Chọn một việc ở trên để bắt đầu.' $gray
[void] $form.ShowDialog()
