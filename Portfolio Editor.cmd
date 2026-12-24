@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\vite (
  echo Open this folder in a terminal and run npm ci first.
  pause
  exit /b 1
)
call npm run editor
if errorlevel 1 pause
