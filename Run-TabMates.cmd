@echo off
setlocal
cd /d "%~dp0"
set "PSHOST=pwsh"
where pwsh >nul 2>&1
if errorlevel 1 set "PSHOST=powershell"
if exist "C:\Program Files\Java\jdk-21" set "JAVA_HOME=C:\Program Files\Java\jdk-21"
%PSHOST% -NoProfile -File ".\backend\run.ps1" -WithFrontend
if errorlevel 1 pause
