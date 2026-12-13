@echo off
setlocal DisableDelayedExpansion
if not exist "%~dp0app\windows-bootstrap.ps1" (
  echo Extract all files from the ZIP, then run this file again.
  pause
  exit /b 1
)
set "relay_browser=auto"
if /i "%~1"=="edge" set "relay_browser=edge"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\windows-bootstrap.ps1" open %relay_browser%
set "relay_exit=%errorlevel%"
if not "%relay_exit%"=="0" pause
exit /b %relay_exit%
