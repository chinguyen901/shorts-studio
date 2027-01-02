@echo off
title Shorts Studio Worker

rem Move to Shorts Studio directory
cd /d "%~dp0"

rem Configure Neon PostgreSQL connection
if exist "%~dp0worker.env.bat" call "%~dp0worker.env.bat"
if not defined DATABASE_URL (
    echo DATABASE_URL is missing: create worker.env.bat next to this file with  set "DATABASE_URL=..."
    pause
    exit /b 1
)

rem Start worker
echo ========================================
echo       SHORTS STUDIO WORKER
echo ========================================
echo.
echo Connecting to Neon Database...

:run
where py >nul 2>nul
if %errorlevel%==0 (
    py -3 dashboard\worker.py %*
) else (
    python dashboard\worker.py %*
)
rem exit code 75: dashboard code changed, start again with the new code
if %errorlevel%==75 goto run
pause
