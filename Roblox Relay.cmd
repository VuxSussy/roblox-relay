@echo off
setlocal DisableDelayedExpansion
set "relay_dir=%~dp0"
if exist "%relay_dir%app\gui.ps1" goto relay_files_ok
echo Khong tim thay thu muc "app" ben canh tep nay.
echo Dang chay tu: "%relay_dir%"
if not "%relay_dir:\Temp\=%"=="%relay_dir%" (
  echo Ban dang mo tep ngay trong file ZIP. Windows chi giai nen rieng tep nay vao thu muc Temp.
)
echo.
echo Cach sua: chuot phai file ZIP, chon "Extract All..." ^(Giai nen tat ca^),
echo mo thu muc vua giai nen, roi nhap dup "Roblox Relay.cmd" trong do.
echo Thu muc do phai co ca thu muc "app" ben canh tep nay.
pause
exit /b 1
:relay_files_ok
start "" powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -WindowStyle Hidden -File "%relay_dir%app\gui.ps1"
exit /b 0
