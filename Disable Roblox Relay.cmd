@echo off
setlocal DisableDelayedExpansion
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\windows-persistence.ps1" -Mode Disable
set "relay_exit=%errorlevel%"
if "%relay_exit%"=="0" echo Background relay disabled. Reopen your browser to refresh its proxy settings.
pause
exit /b %relay_exit%
