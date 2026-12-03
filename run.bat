@echo off
setlocal
cd /d "%~dp0"
title Software Department Performance Management System
echo.
echo  Starting Software Department Performance Management System...
echo  Opening http://localhost:5000
echo  Keep this window open while using the app.
echo.
netstat -ano | findstr /R /C:":5000 .*LISTENING" >nul
if %errorlevel%==0 (
  echo  The app is already running. Opening the existing session...
  start "Software OS" http://localhost:5000
  exit /b 0
)
start "Software OS" http://localhost:5000
node local-server.js
pause
