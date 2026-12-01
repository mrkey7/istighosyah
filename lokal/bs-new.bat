@echo off
::SETLOCAL 
::ENABLEDELAYEDEXPANSION


pushd "%~dp0.."

set "p[1]=--no-online"
set "p[2]=--no-notify"
set "p[3]=--no-ui"
set "p[4]=--no-ghost-mode"

browser-sync start -s -f "%cd%\app" %p[2]% %p[3]% %p[4]%
::browser-sync start --server --files "css/*.css"



::ENDLOCAL