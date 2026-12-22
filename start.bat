@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
if not exist node_modules call npm install
start "" http://localhost:8080
node server\server.js
pause
exit /b
:nonode
echo Node.js is required. Opening https://nodejs.org ...
start "" https://nodejs.org
pause
