@echo off
title OpenFCAD Electrical - Avvio Desktop
cd /d "%~dp0"
if not exist "node_modules" (
  echo Installazione dipendenze OpenFCAD Electrical...
  call npm install
)
call npm run desktop
