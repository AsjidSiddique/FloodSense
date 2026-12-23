@echo off
REM FloodSense one-click start (Windows). Run from this folder.
cd /d "%~dp0"
if not exist backend\.env copy backend\.env.example backend\.env >nul
if not exist frontend\.env.local copy frontend\.env.example frontend\.env.local >nul
if not exist backend\.venv (
  echo Creating Python environment...
  python -m venv backend\.venv
)
call backend\.venv\Scripts\activate
echo Installing backend packages (first time takes a few minutes)...
pip install -r backend\requirements.txt
if not exist frontend\node_modules (
  echo Installing frontend packages...
  pushd frontend & call npm install & popd
)
start "FloodSense API" cmd /k "cd /d %~dp0backend && ..\backend\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000"
start "FloodSense Web" cmd /k "cd /d %~dp0frontend && npm run dev"
timeout /t 8 >nul
start http://localhost:3000
