@echo off
title Shorts Studio Worker

rem Move to Shorts Studio directory
cd /d "%~dp0"

rem Configure Neon PostgreSQL connection
set "DATABASE_URL=postgresql://neondb_owner:npg_impu4VT6UzyY@ep-rough-dust-bl8nrlli-pooler.c-17.us-east-1.aws.neon.tech/neondb?channel_binding=require&sslmode=require"

rem Start worker
echo ========================================
echo       SHORTS STUDIO WORKER
echo ========================================
echo.
echo Connecting to Neon Database...

where py >nul 2>nul
if %errorlevel%==0 (
    py -3 dashboard\worker.py %*
) else (
    python dashboard\worker.py %*
)

pause
