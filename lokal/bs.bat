@echo off

set "BukadiPC=y"
set "_port=3000"

::set "_ip=192.168.100.4"
if not defined _ip call :_getip
::echo [%_ip%]&pause 

cd /d "%~dp0.."

start "" npm --prefix "%~dp0browsersync" run dev -- --host %_ip% ^
--no-open --no-notify --no-ui --no-ghost-mode
if defined BukadiPC (
	timeout /t 1 /nobreak >nul
	start "" chrome --incognito http://localhost:%_port%
)
exit /b


:_getip
for /f "tokens=3 delims=: " %%i  in ('
netsh interface ip show config name^="Wi-Fi" ^| find.exe /i "IP Address:"
') do set "_ip=%%i"
exit /b
