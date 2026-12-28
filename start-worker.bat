@echo off
rem Shorts Studio worker: runs the jobs of the web dashboard (Vercel + Neon) on this PC.
rem Needs DATABASE_URL (see README, "Web dashboard").
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (py -3 dashboard\worker.py %*) else (python dashboard\worker.py %*)
pause
