@echo off
title Kirana Website
cd /d "%~dp0"
where node >nul 2>nul || set "PATH=%PATH%;%ProgramFiles%\nodejs"
where node >nul 2>nul || (
  echo Node.js nahi mila. Abhi lagaya ja raha hai...
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
)
where node >nul 2>nul || (
  echo.
  echo Node.js https://nodejs.org se lagayein, phir yeh file dobara chalayein.
  start https://nodejs.org
  pause
  exit /b 1
)
if not exist node_modules (
  echo Pehli baar saaman download ho raha hai, 1-2 minute lagenge...
  call npm ci --omit=dev || (echo Internet dekhein aur dobara chalayein. & pause & exit /b 1)
)
start "" cmd /c "timeout /t 6 >nul & start http://localhost:3000"
echo Website chal rahi hai. Band karne ke liye yeh khidki band karein.
node server/index.js
pause
