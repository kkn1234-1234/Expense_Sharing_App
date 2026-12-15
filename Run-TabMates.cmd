@echo off
cd /d "%~dp0"
set "PSHOST=pwsh"
where pwsh >nul 2>&1
if errorlevel 1 set "PSHOST=powershell"
if exist "C:\Program Files\Java\jdk-21" set "JAVA_HOME=C:\Program Files\Java\jdk-21"
if not exist "node_modules\.bin\vite.cmd" (
  call npm.cmd ci
  if errorlevel 1 goto failed
)
if not exist "target\ledger-1.jar" (
  call mvn.cmd package
  if errorlevel 1 goto failed
)
%PSHOST% -NoProfile -File ".\start.ps1" -SkipBuild
if not errorlevel 1 exit /b 0
:failed
echo See README.md and .local logs for details.
pause
