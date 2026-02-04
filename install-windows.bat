@echo off
title LinkedIn Spy - Installation

echo.
echo ========================================================
echo.
echo            LinkedIn Spy - Installation
echo.
echo ========================================================
echo.

:: Check for Node.js
echo Checking for Node.js...
node -v >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo ERROR: Node.js is not installed!
    echo.
    echo Please install Node.js first:
    echo   1. Go to: https://nodejs.org
    echo   2. Download the LTS version
    echo   3. Install it
    echo   4. Run this script again
    echo.
    echo Opening nodejs.org...
    start https://nodejs.org
    pause
    exit /b 1
)

for /f "tokens=*" %%i in ('node -v') do set NODE_VERSION=%%i
echo Node.js found: %NODE_VERSION%
echo.

:: Install dependencies
echo Installing dependencies (this may take a minute)...
call npm install --silent

if %errorlevel% equ 0 (
    echo.
    echo ========================================================
    echo.
    echo   LinkedIn Spy is ready!
    echo.
    echo   To start: Double-click 'LinkedInSpy.bat'
    echo.
    echo ========================================================
    echo.
) else (
    echo.
    echo Installation failed. Please check for errors above.
    echo.
)

pause
