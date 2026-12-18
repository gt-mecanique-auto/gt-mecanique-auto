@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js est necessaire pour lancer l'apercu local.
  echo Installez Node.js depuis https://nodejs.org puis relancez ce fichier.
  pause
  exit /b 1
)

start "GT Mecanique Auto - apercu local" cmd /k node "tools\serveur-local.js"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:8765"
endlocal
