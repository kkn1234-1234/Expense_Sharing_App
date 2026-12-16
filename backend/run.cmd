@echo off
setlocal
cd /d "%~dp0"
if exist "C:\Program Files\Java\jdk-21\bin\javac.exe" set "JAVA_HOME=C:\Program Files\Java\jdk-21"
powershell.exe -NoProfile -File "%~dp0run.ps1" %*
exit /b %errorlevel%
