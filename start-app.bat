@echo off
REM ================================================================
REM  Wear_Your_Edge_g2g - one-click start
REM  Starts the styling server (backend) and the website (frontend).
REM  Close the two windows it opens to stop the app.
REM ================================================================
cd /d "%~dp0"
title Wear_Your_Edge_g2g - starting

REM ---- settings files -------------------------------------------
if not exist "backend\.env" copy "backend\.env.example" "backend\.env" >nul
if not exist "frontend\.env.local" copy "frontend\.env.local.example" "frontend\.env.local" >nul

REM ---- ask for the Gemini key once, if it is missing --------------
findstr /r /c:"^GEMINI_API_KEY=..*" "backend\.env" >nul
if not errorlevel 1 goto haskey
echo.
echo  The AI stylist needs a free Google Gemini API key.
echo  Get one at: https://aistudio.google.com/apikey  (Create API key, then copy it)
echo.
set "GKEY="
set /p GKEY= Paste your Gemini key here and press Enter (or just press Enter to skip):
if "%GKEY%"=="" (
  echo  Skipped - the app will run, but AI features stay off until you add a key.
  goto haskey
)
powershell -NoProfile -Command "$k=$env:GKEY.Trim(); (Get-Content 'backend\.env') -replace '^GEMINI_API_KEY=.*', ('GEMINI_API_KEY=' + $k) | Set-Content -Encoding ascii 'backend\.env'"
echo  Saved your key in backend\.env
:haskey

REM ---- first-time installs ----------------------------------------
if not exist "frontend\node_modules" (
  echo Installing website packages for the first time - this takes a few minutes...
  pushd frontend & call npm install & popd
)
if not exist "backend\.venv\Scripts\python.exe" (
  echo Setting up the styling server for the first time...
  pushd backend
  python -m venv .venv 2>nul || "%LOCALAPPDATA%\Programs\Python\Python311\python.exe" -m venv .venv
  .venv\Scripts\python -m pip install -q -r requirements.txt
  popd
)

REM ---- start both servers -----------------------------------------
start "Wear_Your_Edge - STYLING SERVER (keep open)" cmd /k "cd /d %~dp0backend && .venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000"
start "Wear_Your_Edge - WEBSITE (keep open)" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo  Starting... your browser will open in about 30 seconds.
echo  Website:      http://localhost:3000
echo  Setup check:  http://localhost:3000/setup
echo.
timeout /t 30 >nul
start "" http://localhost:3000/setup
