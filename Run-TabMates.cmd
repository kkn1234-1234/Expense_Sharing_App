@echo off
setlocal
cd /d "%~dp0"
call ".\backend\run.cmd" -WithFrontend
if errorlevel 1 pause
