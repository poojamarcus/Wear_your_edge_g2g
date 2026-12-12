@echo off
REM Starts ONLY the styling server (AI backend). Keep this window open while using the app.
cd /d "%~dp0backend"
title Wear_Your_Edge - STYLING SERVER (keep open)
if not exist ".env" copy ".env.example" ".env" >nul

findstr /r /c:"^GEMINI_API_KEY=..*" ".env" >nul
if not errorlevel 1 goto haskey
echo.
echo  The AI stylist needs a free Google Gemini API key.
echo  1. Open https://aistudio.google.com/apikey
echo  2. Click "Create API key" and copy it
echo.
set "GKEY="
set /p GKEY= Paste the key here (right-click to paste) and press Enter, or just Enter to skip:
if "%GKEY%"=="" goto haskey
powershell -NoProfile -Command "$k=$env:GKEY.Trim(); (Get-Content '.env') -replace '^GEMINI_API_KEY=.*', ('GEMINI_API_KEY=' + $k) | Set-Content -Encoding ascii '.env'"
echo  Key saved.
:haskey

if not exist ".venv\Scripts\python.exe" (
  echo Setting up the styling server for the first time...
  python -m venv .venv 2>nul || "%LOCALAPPDATA%\Programs\Python\Python311\python.exe" -m venv .venv
  .venv\Scripts\python -m pip install -q -r requirements.txt
)

echo.
echo  Styling server starting at http://127.0.0.1:8000  - leave this window open.
echo  When you see "Application startup complete", refresh the website.
echo.
.venv\Scripts\python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
pause
