@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Install Node.js 24 or later and try again.
 pause
 exit /b 1
)
if not exist .env copy /y .env.example .env >nul
node node-server.mjs
pause
