@echo off
title LinkedIn Spy

echo.
echo ========================================================
echo            LinkedIn Spy
echo ========================================================
echo.
echo Starting server...
echo.

cd /d "%~dp0"

:: Kill any existing process on port 3000
for /f "tokens=5" %%a in ('netstat -aon ^| find ":3000" ^| find "LISTENING"') do taskkill /f /pid %%a >nul 2>&1

:: Start the server
start /b node server.js

:: Wait for server to start
timeout /t 3 /nobreak >nul

:: Open browser
echo Opening browser...
start http://localhost:3000

echo.
echo LinkedIn Spy is running at http://localhost:3000
echo.
echo Close this window to stop the server.
echo.

:: Keep window open
node server.js
