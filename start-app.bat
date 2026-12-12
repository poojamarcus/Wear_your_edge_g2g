@echo off
REM Starts Wear_Your_Edge_g2g: the styling server (backend) and the website (frontend).
REM Double-click this file, then open http://localhost:3000 in your browser.
cd /d "%~dp0"

if not exist "frontend\node_modules" (
  echo Installing website packages for the first time - this takes a few minutes...
  pushd frontend & call npm install & popd
)

if exist "backend\.venv\Scripts\python.exe" (
  if not exist "backend\.env" copy "backend\.env.example" "backend\.env" >nul
  start "Wear_Your_Edge - styling server" cmd /k "cd /d %~dp0backend && .venv\Scripts\python -m uvicorn app.main:app --port 8000"
) else (
  echo Backend virtual environment not found - AI features will be unavailable. See README.md.
)

start "Wear_Your_Edge - website" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo Starting... In about 30 seconds open:  http://localhost:3000
echo If sign-in is not set up yet, open:     http://localhost:3000/setup
echo Close the two new windows to stop the app.
timeout /t 25 >nul
start "" http://localhost:3000/setup
