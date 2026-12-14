@echo off
setlocal DisableDelayedExpansion
set "relay_dir=%~dp0"
if exist "%relay_dir%app\windows-bootstrap.ps1" goto relay_files_ok
echo Khong tim thay thu muc "app" ben canh tep nay.
echo Dang chay tu: "%relay_dir%"
if not "%relay_dir:\Temp\=%"=="%relay_dir%" (
  echo Ban dang mo tep ngay trong file ZIP. Windows chi giai nen rieng tep nay vao thu muc Temp.
)
echo.
echo Cach sua: chuot phai file ZIP, chon "Extract All..." ^(Giai nen tat ca^),
echo mo thu muc vua giai nen, roi nhap dup "Setup Roblox Relay.cmd" trong do.
echo Thu muc do phai co ca thu muc "app" ben canh tep nay.
pause
exit /b 1
:relay_files_ok
set "relay_mode=setup"
set "relay_browser=auto"
if /i "%~1"=="join" set "relay_mode=join"
if /i "%~1"=="edge" set "relay_browser=edge"
if /i "%~2"=="edge" set "relay_browser=edge"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\windows-bootstrap.ps1" %relay_mode% %relay_browser%
set "relay_exit=%errorlevel%"
if not "%relay_exit%"=="0" pause
exit /b %relay_exit%
