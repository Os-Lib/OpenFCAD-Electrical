@echo off
title OpenFCAD Electrical - Pubblicazione su GitHub + Installer (.exe / .dmg)
cd /d "%~dp0"
echo ============================================================================
echo   OPENFCAD ELECTRICAL - PUBBLICAZIONE SU GITHUB E INSTALLER (.EXE / .DMG)
echo ============================================================================
echo.
set /p REPO_URL="Incolla l'URL del tuo repository GitHub vuoto (es. https://github.com/TuoUsername/OpenFCAD-Electrical.git): "
if "%REPO_URL%"=="" (
  echo [ERRORE] Nessun URL inserito.
  pause
  exit /b 1
)
set "GIT_NAME=OpenFCAD"
set "GIT_EMAIL=openfcad@users.noreply.github.com"
set /p GIT_NAME="Nome autore commit [Invio = OpenFCAD]: "
set /p GIT_EMAIL="Email commit noreply [Invio = openfcad@users.noreply.github.com]: "
if not exist ".git" (
  git init
  git branch -M main
)
git config user.name "%GIT_NAME%"
git config user.email "%GIT_EMAIL%"
git add .
git commit -m "Release OpenFCAD Electrical v2026.1.0 - IEC/NFPA CAD + Windows/macOS Installers"
git remote remove origin >nul 2>&1
git remote add origin "%REPO_URL%"
git push -u origin main
git tag -f v2026.1.0
git push -f origin v2026.1.0
echo COMPLETATO! Controlla Actions e Releases su GitHub.
pause
