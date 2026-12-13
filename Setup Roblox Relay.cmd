@echo off
setlocal DisableDelayedExpansion
set "relay_mode=setup"
set "relay_browser=auto"
if /i "%~1"=="join" set "relay_mode=join"
if /i "%~1"=="edge" set "relay_browser=edge"
if /i "%~2"=="edge" set "relay_browser=edge"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\windows-bootstrap.ps1" %relay_mode% %relay_browser%
set "relay_exit=%errorlevel%"
if not "%relay_exit%"=="0" pause
exit /b %relay_exit%
